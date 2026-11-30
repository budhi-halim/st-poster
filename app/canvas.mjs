// The canvas camera is independent of the selected poster and its margin.
// Call getView() before changing pages and setView() when restoring a page.
export const MIN_ZOOM = .1;
export const MAX_ZOOM = 3;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export function clampZoom(value) {
  return clamp(Number.isFinite(Number(value)) ? Number(value) : 1, MIN_ZOOM, MAX_ZOOM);
}

export function fittedZoom({ width, height, viewportWidth, viewportHeight, horizontalPadding = 48, verticalPadding = 48, mode = 'fit' }) {
  const horizontal = Math.max(1, viewportWidth - horizontalPadding) / width;
  const vertical = Math.max(1, viewportHeight - verticalPadding) / height;
  return clampZoom(mode === 'width' ? horizontal : Math.min(horizontal, vertical));
}

// Keep a chosen point on the paper underneath the same viewport coordinate.
// The start may change when a previously centered paper becomes scrollable.
export function anchoredOffset({ fraction, contentStart, contentSize, viewportPoint, maxScroll }) {
  return clamp(contentStart + fraction * contentSize - viewportPoint, 0, Math.max(0, maxScroll));
}

export function swipeDirection({ dx, dy, duration, viewportWidth, pinched = false, canSwipe = true }) {
  const threshold = Math.min(80, Math.max(44, viewportWidth * .12));
  if (!canSwipe || pinched || duration > 1200 || duration < 0 || Math.abs(dx) < threshold || Math.abs(dx) < Math.abs(dy) * 1.5) return 0;
  return dx < 0 ? 1 : -1;
}

/**
 * stage: a scrollable viewport; paper: its fixed-aspect-ratio child.
 * Its .poster-stage-inner parent must center paper with min-width/height:100%
 * and width:max-content. Padding is measured, including responsive changes.
 *
 * setZoom(number | 'fit' | 'width', {clientX,clientY}?) uses an absolute scale.
 * zoomBy(delta) adds to the current scale (.1 is ten percentage points).
 * onNavigate(-1 | 1) is fired only after an intentional horizontal touch swipe.
 */
export function createCanvasController({ stage, paper, width, height, onChange = () => {}, onNavigate = () => {} }) {
  if (!stage || !paper || !(width > 0) || !(height > 0)) throw new TypeError('A canvas viewport, paper and positive dimensions are required.');
  const inner = paper.parentElement;
  const owner = stage.ownerDocument;
  const win = owner.defaultView;
  const disposers = [];
  const pointers = new Map();
  let mode = 'fit';
  let scale = 1;
  let lastView = { mode, scale, centerX: .5, centerY: .5 };
  let frame = 0;
  let resizeFrame = 0;
  let destroyed = false;
  let dragging = false;
  let hover = false;
  let spaceHeld = false;
  let gesture = null;
  let pinch = null;
  let safariGesture = null;
  let lastTap = null;
  let lastTouchAt = -Infinity;
  let suppressClickUntil = 0;
  let lastWidth = stage.clientWidth;
  let lastHeight = stage.clientHeight;

  const listen = (target, type, handler, options) => {
    target.addEventListener(type, handler, options);
    disposers.push(() => target.removeEventListener(type, handler, options));
  };
  const now = () => win.performance.now();
  const isControl = target => target?.closest?.('button,a,input,select,textarea,[contenteditable="true"]');
  const viewport = () => {
    const r = stage.getBoundingClientRect();
    return { left: r.left + stage.clientLeft, top: r.top + stage.clientTop, width: stage.clientWidth, height: stage.clientHeight };
  };
  const midpoint = (a, b) => ({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 });
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const fitScale = nextMode => {
    const s = win.getComputedStyle(inner);
    return fittedZoom({ width, height, viewportWidth: stage.clientWidth, viewportHeight: stage.clientHeight,
      horizontalPadding: (parseFloat(s.paddingLeft) || 0) + (parseFloat(s.paddingRight) || 0) + 2,
      verticalPadding: (parseFloat(s.paddingTop) || 0) + (parseFloat(s.paddingBottom) || 0) + 2, mode: nextMode });
  };
  const horizontallyFits = () => stage.scrollWidth <= stage.clientWidth + 2;
  const canPan = () => stage.scrollWidth > stage.clientWidth + 2 || stage.scrollHeight > stage.clientHeight + 2;

  function getView() {
    const r = paper.getBoundingClientRect();
    const v = viewport();
    return {
      mode, scale,
      centerX: r.width ? clamp((v.left + v.width / 2 - r.left) / r.width, 0, 1) : .5,
      centerY: r.height ? clamp((v.top + v.height / 2 - r.top) / r.height, 0, 1) : .5,
      canZoomIn: scale < MAX_ZOOM - .001,
      canZoomOut: scale > MIN_ZOOM + .001,
    };
  }

  function updateInteraction() {
    // Native vertical scrolling remains available at fit/width. A zoomed paper
    // uses both axes for panning, so a one-finger drag cannot change pages.
    stage.style.touchAction = horizontallyFits() ? 'pan-y' : 'none';
    stage.classList.toggle('can-pan', canPan());
    stage.classList.toggle('is-panning', dragging);
    stage.classList.toggle('space-pan', spaceHeld);
    stage.dataset.zoomMode = mode;
  }

  function emit() {
    frame = 0;
    if (destroyed) return;
    lastView = getView();
    updateInteraction();
    onChange({ ...lastView });
  }

  function scheduleEmit() {
    if (!frame && !destroyed) frame = win.requestAnimationFrame(emit);
  }

  function centerAnchor() {
    const v = viewport();
    return { clientX: v.left + v.width / 2, clientY: v.top + v.height / 2 };
  }

  function paperPoint(anchor) {
    const r = paper.getBoundingClientRect();
    return {
      x: r.width ? (anchor.clientX - r.left) / r.width : .5,
      y: r.height ? (anchor.clientY - r.top) / r.height : .5,
    };
  }

  function place(nextScale, point, anchor) {
    scale = clampZoom(nextScale);
    paper.style.width = `${width * scale}px`;
    paper.style.height = `${height * scale}px`;
    const v = viewport();
    const r = paper.getBoundingClientRect();
    const contentX = r.left - v.left + stage.scrollLeft;
    const contentY = r.top - v.top + stage.scrollTop;
    // Resizing can add/remove scrollbar gutters. Resolve implicit centre
    // anchors from the new client rectangle; only pointer/pinch anchors stay
    // at an absolute screen coordinate throughout the resize.
    const anchorX = anchor ? anchor.clientX - v.left : v.width / 2;
    const anchorY = anchor ? anchor.clientY - v.top : v.height / 2;
    stage.scrollLeft = anchoredOffset({ fraction: point.x, contentStart: contentX, contentSize: r.width,
      viewportPoint: anchorX, maxScroll: stage.scrollWidth - stage.clientWidth });
    stage.scrollTop = anchoredOffset({ fraction: point.y, contentStart: contentY, contentSize: r.height,
      viewportPoint: anchorY, maxScroll: stage.scrollHeight - stage.clientHeight });
    lastView = getView();
    updateInteraction();
    scheduleEmit();
  }

  function setZoom(value, anchor) {
    if (destroyed) return;
    if (value === 'fit') {
      mode = 'fit';
      place(fitScale(mode), { x: .5, y: .5 });
    } else if (value === 'width') {
      const view = getView();
      mode = 'width';
      place(fitScale(mode), { x: .5, y: view.centerY });
    } else {
      const target = anchor && Number.isFinite(anchor.clientX) && Number.isFinite(anchor.clientY) ? anchor : undefined;
      const point = paperPoint(target || centerAnchor());
      mode = 'manual';
      place(value, point, target);
    }
  }

  function setView(saved) {
    if (destroyed) return;
    mode = saved?.mode === 'width' ? 'width' : saved?.mode === 'manual' ? 'manual' : 'fit';
    const restoredScale = mode === 'manual' ? clampZoom(saved?.scale) : fitScale(mode);
    const x = Number.isFinite(saved?.centerX) ? clamp(saved.centerX, 0, 1) : .5;
    const y = Number.isFinite(saved?.centerY) ? clamp(saved.centerY, 0, 1) : .5;
    place(restoredScale, mode === 'fit' ? { x: .5, y: .5 } : { x, y });
  }

  function stopGesture() {
    pointers.clear();
    gesture = null;
    pinch = null;
    safariGesture = null;
    dragging = false;
    updateInteraction();
  }

  function onWheel(event) {
    if (!event.ctrlKey && !event.metaKey) return;
    if (isControl(event.target)) return;
    event.preventDefault();
    if (safariGesture) return;
    const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.clientHeight : 1;
    const delta = clamp(event.deltaY * units, -240, 240);
    setZoom(scale * Math.exp(-delta * .0025), { clientX: event.clientX, clientY: event.clientY });
  }

  function beginPinch() {
    const [a, b] = [...pointers.values()];
    const anchor = midpoint(a, b);
    pinch = { distance: Math.max(1, distance(a, b)), scale, point: paperPoint(anchor) };
    if (gesture) gesture.pinched = true;
    lastTap = null;
    dragging = true;
    updateInteraction();
  }

  function onPointerDown(event) {
    if (isControl(event.target) || (event.pointerType === 'mouse' && event.button !== 0 && event.button !== 1)) return;
    if (event.pointerType === 'mouse' && now() - lastTouchAt < 500) return;
    if (event.pointerType === 'touch') lastTouchAt = now();
    const pointer = { x: event.clientX, y: event.clientY, type: event.pointerType, id: event.pointerId };
    pointers.set(event.pointerId, pointer);
    if (pointers.size === 1) {
      gesture = { x: pointer.x, y: pointer.y, time: now(), scrollLeft: stage.scrollLeft, scrollTop: stage.scrollTop,
        canSwipe: pointer.type === 'touch' && horizontallyFits(), pan: pointer.type !== 'touch' || !horizontallyFits(),
        pinched: false, moved: false, lastX: pointer.x, lastY: pointer.y };
      if (pointer.type === 'mouse') {
        event.preventDefault();
        stage.focus({ preventScroll: true });
      }
    } else if (pointers.size === 2) beginPinch();
    else if (gesture) gesture.pinched = true;
    if (event.pointerType !== 'touch') {
      try { stage.setPointerCapture(event.pointerId); } catch { /* The pointer may already have been cancelled. */ }
    }
  }

  function onPointerMove(event) {
    const pointer = pointers.get(event.pointerId);
    if (!pointer || !gesture) return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (pointers.size >= 2 && pinch) {
      const [a, b] = [...pointers.values()];
      event.preventDefault();
      mode = 'manual';
      place(pinch.scale * distance(a, b) / pinch.distance, pinch.point, midpoint(a, b));
      return;
    }
    const dx = pointer.x - gesture.x;
    const dy = pointer.y - gesture.y;
    if (Math.hypot(dx, dy) > 8) { gesture.moved = true; lastTap = null; }
    if (!gesture.pan && !gesture.axis && gesture.moved) {
      if (Math.abs(dx) > Math.abs(dy) * 1.2) gesture.axis = 'horizontal';
      else if (Math.abs(dy) > Math.abs(dx) * 1.2) { gesture.axis = 'vertical'; gesture.canSwipe = false; }
    }
    if (gesture.pan) {
      if (!gesture.moved) return;
      event.preventDefault();
      dragging = true;
      stage.scrollLeft = gesture.scrollLeft - dx;
      stage.scrollTop = gesture.scrollTop - dy;
      lastView = getView();
      updateInteraction();
      scheduleEmit();
    } else if (gesture.canSwipe && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      event.preventDefault();
    }
    gesture.lastX = pointer.x;
    gesture.lastY = pointer.y;
  }

  function toggleDetail(anchor) {
    if (mode !== 'fit' && Math.abs(scale - fitScale('fit')) > .02) setZoom('fit');
    else setZoom(Math.max(1, fitScale('fit') * 1.8), anchor);
  }

  function onPointerEnd(event) {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;
    const finished = gesture;
    const cancelled = event.type === 'pointercancel' || event.type === 'lostpointercapture';
    pointers.delete(event.pointerId);
    if (pointer.type !== 'touch') {
      try { if (stage.hasPointerCapture(event.pointerId)) stage.releasePointerCapture(event.pointerId); } catch {}
    }
    if (pointers.size) {
      if (pointers.size >= 2) beginPinch();
      else {
        const remaining = [...pointers.values()][0];
        pinch = null;
        gesture = { x: remaining.x, y: remaining.y, time: now(), scrollLeft: stage.scrollLeft, scrollTop: stage.scrollTop,
          canSwipe: false, pan: true, pinched: true, moved: true, lastX: remaining.x, lastY: remaining.y };
      }
      return;
    }
    stopGesture();
    if (!finished || cancelled) { lastTap = null; return; }
    const dx = event.clientX - finished.x;
    const dy = event.clientY - finished.y;
    const moved = finished.moved || Math.hypot(dx, dy) > 8;
    if (moved || finished.pinched) suppressClickUntil = now() + 350;
    if (pointer.type !== 'touch') return;
    lastTouchAt = now();
    const direction = swipeDirection({ dx, dy, duration: now() - finished.time, viewportWidth: stage.clientWidth,
      pinched: finished.pinched, canSwipe: finished.canSwipe });
    if (direction) {
      lastTap = null;
      onNavigate(direction);
    } else if (!moved && !finished.pinched) {
      const tap = { x: event.clientX, y: event.clientY, time: now() };
      if (lastTap && tap.time - lastTap.time < 320 && Math.hypot(tap.x - lastTap.x, tap.y - lastTap.y) < 30) {
        toggleDetail({ clientX: tap.x, clientY: tap.y });
        suppressClickUntil = now() + 350;
        lastTap = null;
      } else lastTap = tap;
    } else lastTap = null;
  }

  function onResize() {
    if (destroyed || (lastWidth === stage.clientWidth && lastHeight === stage.clientHeight)) return;
    lastWidth = stage.clientWidth;
    lastHeight = stage.clientHeight;
    win.cancelAnimationFrame(resizeFrame);
    resizeFrame = win.requestAnimationFrame(() => { resizeFrame = 0; setView({ ...lastView }); });
  }

  listen(stage, 'wheel', onWheel, { passive: false });
  listen(stage, 'scroll', () => { lastView = getView(); scheduleEmit(); }, { passive: true });
  // Pointer Events cover mouse/pen. Raw Touch Events keep a vertical pinch
  // alive even if a browser cancels its compatibility pointers under pan-y.
  // Preventing the second touch's default preserves canvas pinch while a
  // single vertical touch retains native scrolling and momentum.
  listen(stage, 'pointerdown', event => { if (event.pointerType !== 'touch') onPointerDown(event); });
  listen(stage, 'pointermove', event => { if (event.pointerType !== 'touch') onPointerMove(event); }, { passive: false });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(stage, type, event => { if (event.pointerType !== 'touch') onPointerEnd(event); });
  const touchEvent = (event, touch) => ({
    type: event.type === 'touchcancel' ? 'pointercancel' : event.type,
    target: event.target, pointerType: 'touch', pointerId: `touch:${touch.identifier}`,
    clientX: touch.clientX, clientY: touch.clientY,
    preventDefault: () => { if (event.cancelable) event.preventDefault(); },
  });
  listen(stage, 'touchstart', event => {
    for (const touch of event.changedTouches) onPointerDown(touchEvent(event, touch));
    if (pointers.size > 1 && event.cancelable) event.preventDefault();
  }, { passive: false });
  listen(stage, 'touchmove', event => {
    let changed;
    for (const touch of event.touches) {
      const pointer = pointers.get(`touch:${touch.identifier}`);
      if (!pointer) continue;
      pointer.x = touch.clientX; pointer.y = touch.clientY; changed ||= touch;
    }
    if (changed) onPointerMove(touchEvent(event, changed));
  }, { passive: false });
  for (const type of ['touchend', 'touchcancel']) listen(stage, type, event => {
    const consumed = gesture?.pinched || gesture?.moved;
    for (const touch of event.changedTouches) onPointerEnd(touchEvent(event, touch));
    if (consumed && event.cancelable) event.preventDefault();
  }, { passive: false });
  listen(stage, 'dblclick', event => {
    if (isControl(event.target) || now() - lastTouchAt < 600) return;
    event.preventDefault();
    toggleDetail({ clientX: event.clientX, clientY: event.clientY });
  });
  listen(stage, 'click', event => {
    if (now() < suppressClickUntil && !isControl(event.target)) { event.preventDefault(); event.stopPropagation(); }
  }, true);
  listen(stage, 'dragstart', event => { if (!isControl(event.target)) event.preventDefault(); });
  listen(stage, 'pointerenter', () => { hover = true; });
  listen(stage, 'pointerleave', () => { hover = false; });
  listen(owner, 'keydown', event => {
    if (event.code !== 'Space' || isControl(owner.activeElement) || (!hover && !stage.contains(owner.activeElement))) return;
    event.preventDefault(); spaceHeld = true; updateInteraction();
  });
  listen(owner, 'keyup', event => { if (event.code === 'Space') { spaceHeld = false; updateInteraction(); } });
  listen(win, 'blur', () => { spaceHeld = false; stopGesture(); });
  // Safari exposes trackpad pinch through gesture events instead of wheel.
  listen(stage, 'gesturestart', event => {
    if (isControl(event.target)) return;
    event.preventDefault();
    if (pointers.size >= 2) return;
    const anchor = Number.isFinite(event.clientX) ? event : centerAnchor();
    safariGesture = { scale, point: paperPoint(anchor), anchor };
  }, { passive: false });
  listen(stage, 'gesturechange', event => {
    event.preventDefault();
    if (!safariGesture || !Number.isFinite(event.scale)) return;
    mode = 'manual';
    place(safariGesture.scale * event.scale, safariGesture.point, safariGesture.anchor);
  }, { passive: false });
  listen(stage, 'gestureend', event => { event.preventDefault(); safariGesture = null; }, { passive: false });

  const observer = new win.ResizeObserver(onResize);
  observer.observe(stage);
  setView();

  return {
    getView, setView, setZoom,
    zoomBy: delta => setZoom(scale + delta),
    fit: () => setZoom('fit'),
    destroy() {
      if (destroyed) return;
      destroyed = true;
      observer.disconnect();
      win.cancelAnimationFrame(frame);
      win.cancelAnimationFrame(resizeFrame);
      disposers.forEach(dispose => dispose());
      pointers.clear();
      stage.style.removeProperty('touch-action');
      stage.classList.remove('can-pan', 'is-panning', 'space-pan');
    },
  };
}
