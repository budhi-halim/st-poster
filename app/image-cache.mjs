/** A small, priority-aware cache of decoded poster previews. */
const abortError = message => Object.assign(new Error(message), { name: 'AbortError' });

function defaultLimit() {
  const nav = globalThis.navigator;
  const connection = nav?.connection ?? nav?.mozConnection ?? nav?.webkitConnection;
  return connection?.saveData || /^(slow-2g|2g|3g)$/.test(connection?.effectiveType ?? '')
    || (nav?.deviceMemory && nav.deviceMemory <= 2) ? 4 : 8;
}

export class ImageCache {
  constructor({
    maxImages = defaultLimit(),
    maxConcurrent = 2,
    timeoutMs = 20_000,
    imageFactory = () => new Image(),
  } = {}) {
    this.maxImages = Math.max(1, Math.min(8, Math.floor(maxImages)));
    this.maxConcurrent = Math.max(1, Math.min(2, Math.floor(maxConcurrent)));
    this.timeoutMs = timeoutMs;
    this.imageFactory = imageFactory;
    this.entries = new Map();
    this.queue = [];
    this.workingSet = new Set();
    this.active = 0;
    this.clock = 0;
    this.destroyed = false;
    this.clearing = false;
    this.suspendPump = false;
  }

  /** Return a decoded image, or null. Eviction never changes returned images. */
  peek(url) {
    const entry = this.entries.get(String(url));
    if (entry?.state !== 'ready') return null;
    entry.used = ++this.clock;
    return entry.image;
  }

  /** Load and decode; current-page requests jump ahead of speculative work. */
  load(url, { priority = 'high', retry = false } = {}) {
    if (this.destroyed) return Promise.reject(abortError('Image cache was destroyed'));
    url = String(url);
    if (!url) return Promise.reject(new TypeError('An image URL is required'));
    priority = priority === 'low' ? 'low' : 'high';
    let entry = this.entries.get(url);
    if (entry?.state === 'error' && retry) {
      this.entries.delete(url);
      entry = null;
    }
    if (entry) {
      entry.used = ++this.clock;
      if (priority === 'high') {
        entry.priority = 'high';
        entry.requested = entry.used;
        if (entry.state === 'loading') entry.image.fetchPriority = 'high';
        this._sortQueue();
      }
      return entry.promise;
    }

    entry = { url, priority, state: 'queued', used: ++this.clock, requested: this.clock, image: null };
    entry.promise = new Promise((resolve, reject) => {
      entry.resolve = resolve;
      entry.reject = reject;
    });
    // Cancelled speculative loads must not become unhandled rejections. This
    // observer does not change the rejecting promise returned to callers.
    entry.promise.catch(() => {});
    this.entries.set(url, entry);
    this.queue.push(entry);
    this._sortQueue();
    this._pump();
    return entry.promise;
  }

  /** Warm previews without making failures fatal to the visible page. */
  prefetch(urls) {
    return Promise.allSettled([...new Set(urls)].map(url => this.load(url, { priority: 'low' })));
  }

  /** Cancel superseded selections as well as obsolete speculative work. */
  setWorkingSet(urls) {
    this.workingSet = new Set([...urls].map(String));
    this.queue = this.queue.filter(entry => {
      if (this.workingSet.has(entry.url)) return true;
      if (this.entries.get(entry.url) === entry) this.entries.delete(entry.url);
      entry.state = 'cancelled';
      entry.reject(abortError('Poster is no longer in the working set'));
      return false;
    });
    // When both slots are occupied, free one obsolete request so the new
    // selection can start immediately. A lone obsolete request can finish in
    // the background because another slot is already available.
    if (this.active === 2) {
      const obsolete = [...this.entries.values()]
        .filter(entry => entry.state === 'loading' && !this.workingSet.has(entry.url))
        .sort((a, b) => Number(a.priority === 'high') - Number(b.priority === 'high') || a.requested - b.requested)[0];
      if (obsolete) {
        // setWorkingSet() is followed by load(current). Do not let a queued
        // neighbour claim the newly freed slot before that synchronous load.
        this.suspendPump = true;
        obsolete.cancel?.();
        this.suspendPump = false;
        queueMicrotask(() => this._pump());
      }
    }
    this._evict();
  }

  /** Release cache references; images already in the DOM remain intact. */
  clear() {
    this.clearing = true;
    const entries = [...this.entries.values()];
    this.entries.clear();
    this.queue.length = 0;
    this.workingSet.clear();
    for (const entry of entries) {
      if (entry.state === 'queued') {
        entry.state = 'cancelled';
        entry.reject(abortError('Image cache was cleared'));
      } else if (entry.state === 'loading') {
        entry.cancel?.();
      }
    }
    this.clearing = false;
  }

  destroy() {
    this.destroyed = true;
    this.clear();
  }

  _sortQueue() {
    // The latest explicit selection wins; speculative neighbours keep their
    // caller-provided order. Re-requesting a queued high entry promotes it too.
    this.queue.sort((a, b) => Number(b.priority === 'high') - Number(a.priority === 'high')
      || (a.priority === 'high' ? b.requested - a.requested : 0));
  }

  _pump() {
    if (this.destroyed || this.clearing || this.suspendPump) return;
    while (this.active < this.maxConcurrent && this.queue.length) {
      this._start(this.queue.shift());
    }
  }

  _start(entry) {
    entry.state = 'loading';
    this.active++;
    let image;
    let finished = false;
    let decoding = false;
    let timer;
    const finish = error => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      if (image) image.onload = image.onerror = null;
      entry.cancel = null;
      this.active--;
      if (error) {
        entry.state = 'error';
        // Failure is retryable on the next load, even without retry:true.
        if (this.entries.get(entry.url) === entry) this.entries.delete(entry.url);
        entry.reject(error);
      } else {
        entry.state = 'ready';
        entry.used = ++this.clock;
        this._evict();
        entry.resolve(image);
      }
      this._pump();
    };

    try {
      image = entry.image = this.imageFactory();
      image.decoding = 'async';
      image.loading = 'eager';
      image.fetchPriority = entry.priority;
      image.onload = () => {
        if (finished || decoding) return;
        decoding = true;
        Promise.resolve().then(() => image.decode?.()).then(() => {
          if (image.naturalWidth === 0) throw new Error('Poster image is empty');
          finish();
        }).catch(error => finish(error));
      };
      image.onerror = () => finish(new Error('The poster image could not be loaded'));
      entry.cancel = () => {
        finish(abortError('Image loading was cancelled'));
        // Only an unfinished image is cancelled. Ready/displayed images are
        // never modified by clear(), eviction, or a working-set update.
        image.src = '';
      };
      timer = setTimeout(() => {
        finish(Object.assign(new Error('The poster image took too long to load'), { name: 'TimeoutError' }));
        image.src = '';
      }, this.timeoutMs);
      image.src = entry.url;
      if (image.complete && image.naturalWidth) image.onload();
    } catch (error) {
      finish(error);
    }
  }

  _evict() {
    const ready = [...this.entries.values()].filter(entry => entry.state === 'ready');
    ready.sort((a, b) => Number(this.workingSet.has(a.url)) - Number(this.workingSet.has(b.url)) || a.used - b.used);
    while (ready.length > this.maxImages) {
      this.entries.delete(ready.shift().url);
    }
  }
}

export const createImageCache = options => new ImageCache(options);
