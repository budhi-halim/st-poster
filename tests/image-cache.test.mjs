import test from 'node:test';
import assert from 'node:assert/strict';
import { ImageCache } from '../app/image-cache.mjs';

const tick = () => new Promise(resolve => setImmediate(resolve));

function rig(options = {}) {
  const started = [];
  const images = new Map();
  const cache = new ImageCache({
    ...options,
    imageFactory: () => {
      let source = '';
      let resolveDecode;
      const decoded = new Promise(resolve => { resolveDecode = resolve; });
      const image = {
        complete: false,
        naturalWidth: 0,
        get src() { return source; },
        set src(value) {
          source = value;
          if (value) {
            started.push(value);
            images.set(value, image);
          }
        },
        decode: () => decoded,
        networkReady() {
          image.naturalWidth = 1400;
          image.onload?.();
        },
        decoded: resolveDecode,
        fail() { image.onerror?.(); },
      };
      return image;
    },
  });
  const finish = async url => {
    images.get(url).networkReady();
    images.get(url).decoded();
    await tick();
  };
  return { cache, images, started, finish };
}

test('current page jumps queued preloads; both network and decode count toward concurrency', async () => {
  const { cache, images, started, finish } = rig();
  const background = cache.prefetch(['one', 'two', 'three', 'four']);
  const current = cache.load('selected');
  assert.deepEqual(started, ['one', 'two']);
  images.get('one').networkReady();
  await tick();
  assert.equal(cache.peek('one'), null);
  assert.deepEqual(started, ['one', 'two'], 'a not-yet-decoded image still occupies its slot');
  images.get('one').decoded();
  await tick();
  assert.deepEqual(started, ['one', 'two', 'selected']);
  await finish('selected');
  assert.equal(await current, images.get('selected'));
  await finish('two');
  await finish('three');
  await finish('four');
  assert((await background).every(result => result.status === 'fulfilled'));
  cache.destroy();
});

test('working-set changes cancel obsolete queued speculation without cancelling a current request', async () => {
  const { cache, started, finish } = rig({ maxConcurrent: 1 });
  const background = cache.prefetch(['old-active', 'old-queued', 'next']);
  const current = cache.load('current');
  cache.setWorkingSet(['current', 'next']);
  await finish('old-active');
  assert.deepEqual(started, ['old-active', 'current']);
  await finish('current');
  await current;
  await finish('next');
  const results = await background;
  assert.equal(results[1].status, 'rejected');
  assert.equal(results[1].reason.name, 'AbortError');
  assert(!started.includes('old-queued'));
  cache.destroy();
});

test('duplicate requests share a decode and a queued prefetch can be promoted', async () => {
  const { cache, started, images, finish } = rig({ maxConcurrent: 1 });
  const background = cache.prefetch(['one', 'two', 'three']);
  const promoted = cache.load('three');
  assert.equal(promoted, cache.load('three'));
  await finish('one');
  assert.deepEqual(started, ['one', 'three']);
  assert.equal(images.get('three').fetchPriority, 'high');
  await finish('three');
  await promoted;
  await finish('two');
  await background;
  cache.destroy();
});

test('rapid selections cancel obsolete high requests and immediately free a busy slot for the latest page', async () => {
  const { cache, started, images, finish } = rig();
  const displayedPromise = cache.load('displayed');
  await finish('displayed');
  const displayed = await displayedPromise;
  const oldActive = cache.load('old-active');
  const otherActive = cache.load('other-active');
  const oldQueued = cache.load('old-selection');
  const neighbour = cache.prefetch(['neighbour']);
  cache.setWorkingSet(['latest-selection', 'neighbour']);
  const current = cache.load('latest-selection');
  await assert.rejects(oldQueued, { name: 'AbortError' });
  await assert.rejects(oldActive, { name: 'AbortError' });
  assert.deepEqual(started, ['displayed', 'old-active', 'other-active', 'latest-selection']);
  assert.equal(images.get('old-active').src, '', 'only the unfinished obsolete request is cancelled');
  assert.equal(displayed.src, 'displayed', 'an already displayed image remains intact');
  await finish('latest-selection');
  assert.equal(await current, images.get('latest-selection'));
  await finish('other-active');
  await otherActive;
  await finish('neighbour');
  await neighbour;
  assert(!started.includes('old-selection'));
  cache.destroy();
});

test('the newest high request takes precedence over older high requests and can be promoted again', async () => {
  const { cache, started, finish } = rig({ maxConcurrent: 1 });
  const blocker = cache.load('active');
  const older = cache.load('older');
  const newer = cache.load('newer');
  const latest = cache.load('latest');
  assert.equal(cache.load('newer'), newer, 'an explicit re-selection uses the existing promise');
  await finish('active');
  await blocker;
  assert.deepEqual(started, ['active', 'newer']);
  await finish('newer');
  await newer;
  assert.deepEqual(started, ['active', 'newer', 'latest']);
  await finish('latest');
  await latest;
  await finish('older');
  await older;
  cache.destroy();
});

test('bounded eviction prefers the working set and never changes a displayed image', async () => {
  const { cache, finish } = rig({ maxImages: 2 });
  const load = async url => {
    const promise = cache.load(url);
    await finish(url);
    return promise;
  };
  const displayed = await load('displayed');
  cache.setWorkingSet(['displayed', 'next']);
  const old = await load('old');
  await load('next');
  assert.equal(cache.peek('old'), null);
  assert.equal(cache.peek('displayed'), displayed);
  assert.equal(old.src, 'old');
  cache.clear();
  assert.equal(cache.peek('displayed'), null);
  assert.equal(displayed.src, 'displayed');
  cache.destroy();
});

test('failed and timed-out images can be retried', async () => {
  const { cache, images, finish } = rig({ timeoutMs: 30 });
  const failed = cache.load('retry');
  images.get('retry').fail();
  await assert.rejects(failed, /could not be loaded/);
  const retry = cache.load('retry', { retry: true });
  await finish('retry');
  assert.equal(await retry, images.get('retry'));
  const timedOut = cache.load('timeout');
  await assert.rejects(timedOut, { name: 'TimeoutError' });
  assert.equal(cache.peek('timeout'), null);
  cache.destroy();
});

test('destroy cancels pending work and stops future loads without modifying ready images', async () => {
  const { cache, finish } = rig({ maxConcurrent: 1 });
  const readyPromise = cache.load('ready');
  await finish('ready');
  const ready = await readyPromise;
  const active = cache.load('active');
  const queued = cache.load('queued');
  cache.destroy();
  await assert.rejects(active, { name: 'AbortError' });
  await assert.rejects(queued, { name: 'AbortError' });
  await assert.rejects(cache.load('later'), { name: 'AbortError' });
  assert.equal(ready.src, 'ready');
});
