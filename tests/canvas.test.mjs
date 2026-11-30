import test from 'node:test';
import assert from 'node:assert/strict';
import { MIN_ZOOM, MAX_ZOOM, clampZoom, fittedZoom, anchoredOffset, swipeDirection, createCanvasController } from '../app/canvas.mjs';

test('fit respects both A4 dimensions and the actual viewport padding', () => {
  const dimensions = { width: 210 * 96 / 25.4, height: 297 * 96 / 25.4, viewportWidth: 390, viewportHeight: 620 };
  const fit = fittedZoom(dimensions);
  assert(fit * dimensions.width <= 342 + 1e-8);
  assert(fit * dimensions.height <= 572 + 1e-8);
  const wide = fittedZoom({ ...dimensions, viewportWidth: 900, viewportHeight: 500 });
  assert(Math.abs(wide * dimensions.height - 452) < 1e-8);
  const width = fittedZoom({ ...dimensions, viewportWidth: 900, viewportHeight: 500, mode: 'width' });
  assert(Math.abs(width * dimensions.width - 852) < 1e-8);
});

test('wheel/slider extremes and malformed restored values cannot make the paper disappear', () => {
  assert.equal(clampZoom(-20), MIN_ZOOM);
  assert.equal(clampZoom(8), MAX_ZOOM);
  assert.equal(clampZoom(Number.NaN), 1);
  assert.equal(clampZoom(Infinity), 1);
  assert.equal(clampZoom(.587), .587);
});

test('pointer anchored zoom keeps the same artwork point while centered content becomes scrollable', () => {
  // At 50%, a 400px paper sits at x=200 inside an 800px viewport.
  // Cursor x=450 therefore points to 62.5% of that paper. At 150%,
  // the paper is 1200px wide and starts after 24px canvas padding.
  const point = (450 - 200) / 400;
  const scroll = anchoredOffset({ fraction: point, contentStart: 24, contentSize: 1200, viewportPoint: 450, maxScroll: 448 });
  assert.equal(scroll, 324);
  assert.equal(24 + point * 1200 - scroll, 450);
});

test('zooming out and anchors near paper edges clamp to reachable scroll positions', () => {
  assert.equal(anchoredOffset({ fraction: .1, contentStart: 24, contentSize: 800, viewportPoint: 300, maxScroll: 448 }), 0);
  assert.equal(anchoredOffset({ fraction: .95, contentStart: 24, contentSize: 1200, viewportPoint: 50, maxScroll: 448 }), 448);
  assert.equal(anchoredOffset({ fraction: .5, contentStart: 100, contentSize: 400, viewportPoint: 300, maxScroll: -10 }), 0);
});

test('restoring a normalized focal center survives a different viewport width', () => {
  const center = .7;
  for (const viewport of [400, 600]) {
    const scroll = anchoredOffset({ fraction: center, contentStart: 24, contentSize: 1200, viewportPoint: viewport / 2, maxScroll: 1248 - viewport });
    assert.equal((scroll + viewport / 2 - 24) / 1200, center);
  }
});

test('only deliberate horizontal swipes navigate, and pinch or zoomed pan never does', () => {
  const swipe = { dx: -100, dy: 15, duration: 240, viewportWidth: 390 };
  assert.equal(swipeDirection(swipe), 1);
  assert.equal(swipeDirection({ ...swipe, dx: 100 }), -1);
  assert.equal(swipeDirection({ ...swipe, dx: -15 }), 0);
  assert.equal(swipeDirection({ ...swipe, dy: 100 }), 0);
  assert.equal(swipeDirection({ ...swipe, duration: 1800 }), 0);
  assert.equal(swipeDirection({ ...swipe, pinched: true }), 0);
  assert.equal(swipeDirection({ ...swipe, canSwipe: false }), 0);
});

// A minimal geometry host exercises our event ownership without a browser or
// a second implementation of the camera. Actual layout remains browser QA.
function canvasHost({ viewportWidth = 400, viewportHeight = 600, scrollbarSize = 0 } = {}) {
  const win = new EventTarget();
  const owner = new EventTarget();
  owner.defaultView = win;
  win.performance = performance;
  win.requestAnimationFrame = () => 1;
  win.cancelAnimationFrame = () => {};
  win.getComputedStyle = () => ({ paddingLeft: '24px', paddingRight: '24px', paddingTop: '24px', paddingBottom: '24px' });
  win.ResizeObserver = class { observe() {} disconnect() {} };
  const stage = new EventTarget();
  Object.assign(stage, {
    ownerDocument: owner, clientLeft: 0, clientTop: 0,
    scrollLeft: 0, scrollTop: 0, dataset: {}, classList: { toggle() {}, remove() {} },
    style: { removeProperty() {} }, closest: () => null, contains: element => element === stage,
    focus: () => { owner.activeElement = stage; }, getBoundingClientRect: () => ({ left: 0, top: 0 }),
  });
  const paper = { parentElement: {}, style: {} };
  const paperWidth = () => parseFloat(paper.style.width) || 800;
  const paperHeight = () => parseFloat(paper.style.height) || 1120;
  const clientSize = () => {
    let width = viewportWidth, height = viewportHeight;
    // Adding one scrollbar can require the other. This mirrors the actual
    // client rectangle, which excludes both occupied scrollbar gutters.
    for (let pass = 0; pass < 3; pass++) {
      const nextWidth = viewportWidth - (paperHeight() + 48 > height ? scrollbarSize : 0);
      const nextHeight = viewportHeight - (paperWidth() + 48 > width ? scrollbarSize : 0);
      width = nextWidth; height = nextHeight;
    }
    return { width, height };
  };
  Object.defineProperties(stage, {
    clientWidth: { get: () => clientSize().width },
    clientHeight: { get: () => clientSize().height },
    scrollWidth: { get: () => Math.max(stage.clientWidth, paperWidth() + 48) },
    scrollHeight: { get: () => Math.max(stage.clientHeight, paperHeight() + 48) },
  });
  paper.getBoundingClientRect = () => ({
    left: Math.max(24, (stage.clientWidth - paperWidth()) / 2) - stage.scrollLeft,
    top: Math.max(24, (stage.clientHeight - paperHeight()) / 2) - stage.scrollTop,
    width: paperWidth(), height: paperHeight(),
  });
  const send = (type, data) => { const event = new Event(type, { cancelable: true }); Object.assign(event, data); stage.dispatchEvent(event); return event; };
  return { stage, paper, send };
}

test('restoring a camera remains exact when its horizontal scrollbar reappears', () => {
  const host = canvasHost({ viewportWidth: 939, viewportHeight: 710, scrollbarSize: 10 });
  const camera = createCanvasController({ ...host, width: 210 * 96 / 25.4, height: 297 * 96 / 25.4 });
  camera.setZoom(1.5);
  host.stage.scrollLeft = 150; host.stage.scrollTop = 1023;
  const saved = camera.getView();
  assert.equal(host.stage.clientHeight, 700);
  for (let cycle = 0; cycle < 3; cycle++) {
    camera.setZoom(.8);
    assert.equal(host.stage.clientHeight, 710);
    camera.setView(saved);
    assert.equal(host.stage.clientHeight, 700);
    assert(Math.abs(host.stage.scrollLeft - 150) < 1e-8);
    assert(Math.abs(host.stage.scrollTop - 1023) < 1e-8, 'restoration must not drift by half the scrollbar width');
    assert(Math.abs(camera.getView().centerY - saved.centerY) < 1e-10);
  }
  camera.destroy();
});

test('centred zoom retains its focal point across scrollbar changes but pointer zoom stays under the pointer', () => {
  const host = canvasHost({ viewportWidth: 939, viewportHeight: 710, scrollbarSize: 10 });
  const camera = createCanvasController({ ...host, width: 210 * 96 / 25.4, height: 297 * 96 / 25.4 });
  camera.setZoom(1.5); host.stage.scrollTop = 600;
  const center = camera.getView().centerY;
  camera.setZoom(.8);
  assert(Math.abs(camera.getView().centerY - center) < 1e-10, 'implicit anchor must use the new viewport centre');
  const before = host.paper.getBoundingClientRect();
  const pointAtCursor = (300 - before.top) / before.height;
  camera.setZoom(1.5, { clientX: 500, clientY: 300 });
  const after = host.paper.getBoundingClientRect();
  assert(Math.abs(after.top + pointAtCursor * after.height - 300) < 1e-8, 'explicit anchor remains a fixed screen coordinate');
  camera.destroy();
});

test('vertical touchscreen pinch survives compatibility pointer cancellation without navigating', () => {
  const host = canvasHost(), navigations = [];
  const camera = createCanvasController({ ...host, width: 800, height: 1120, onNavigate: direction => navigations.push(direction) });
  const before = camera.getView().scale;
  const a = { identifier: 1, clientX: 180, clientY: 250 }, b = { identifier: 2, clientX: 180, clientY: 350 };
  host.send('touchstart', { touches: [a], changedTouches: [a] });
  const second = host.send('touchstart', { touches: [a, b], changedTouches: [b] });
  assert(second.defaultPrevented);
  host.send('pointercancel', { pointerType: 'touch', pointerId: 1 });
  const a2 = { ...a, clientY: 200 }, b2 = { ...b, clientY: 400 };
  const move = host.send('touchmove', { touches: [a2, b2], changedTouches: [a2, b2] });
  assert(move.defaultPrevented);
  assert(Math.abs(camera.getView().scale - before * 2) < 1e-9);
  host.send('touchend', { touches: [b2], changedTouches: [a2] });
  host.send('touchend', { touches: [], changedTouches: [b2] });
  assert.deepEqual(navigations, []);
  camera.destroy();
});

test('a vertical scroll cannot become page navigation if the finger later moves horizontally', () => {
  const host = canvasHost(), navigations = [];
  const camera = createCanvasController({ ...host, width: 800, height: 1120, onNavigate: direction => navigations.push(direction) });
  const start = { identifier: 1, clientX: 250, clientY: 250 };
  host.send('touchstart', { touches: [start], changedTouches: [start] });
  const vertical = { ...start, clientY: 290 };
  assert.equal(host.send('touchmove', { touches: [vertical], changedTouches: [vertical] }).defaultPrevented, false);
  const horizontal = { ...start, clientX: 100, clientY: 260 };
  host.send('touchmove', { touches: [horizontal], changedTouches: [horizontal] });
  host.send('touchend', { touches: [], changedTouches: [horizontal] });
  assert.deepEqual(navigations, []);
  host.send('touchstart', { touches: [start], changedTouches: [start] });
  host.send('touchmove', { touches: [horizontal], changedTouches: [horizontal] });
  host.send('touchend', { touches: [], changedTouches: [horizontal] });
  assert.deepEqual(navigations, [1], 'the next intentional horizontal gesture can still change pages');
  camera.destroy();
});
