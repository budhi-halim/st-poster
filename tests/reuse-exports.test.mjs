import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchBytes } from '../scripts/reuse-exports.mjs';

function harness(outcomes) {
  const calls = [];
  const delays = [];
  return {
    calls, delays,
    options: {
      fetchImpl: async (url, options) => {
        calls.push({ url, ...options });
        const outcome = outcomes[Math.min(calls.length - 1, outcomes.length - 1)];
        if (outcome instanceof Error) throw outcome;
        return typeof outcome === 'function' ? outcome() : new Response('verified file bytes', { status: outcome });
      },
      sleep: async delay => { delays.push(delay); },
      now: () => Date.parse('2026-12-01T12:00:00Z'),
      warn: () => {}
    }
  };
}

test('cached export download recovers from HTTP 503 and returns the complete successful body', async () => {
  const run = harness([503, 200]);
  const bytes = await fetchBytes('https://example.test/art.webp', run.options);
  assert.deepEqual(bytes, Buffer.from('verified file bytes'));
  assert.equal(run.calls.length, 2);
  assert.deepEqual(run.delays, [500]);
  assert(run.calls.every(call => call.cache === 'no-store' && call.signal instanceof AbortSignal));
  assert.notEqual(run.calls[0].signal, run.calls[1].signal);
});

test('missing files and authorization failures stop immediately without retries', async () => {
  for (const status of [404, 401, 403]) {
    const run = harness([status, 200]);
    await assert.rejects(fetchBytes('https://example.test/art.webp', run.options), new RegExp(`\\(${status}\\)`));
    assert.equal(run.calls.length, 1);
    assert.deepEqual(run.delays, []);
  }
});

test('cached export download stops after five failed attempts', async () => {
  const run = harness([503]);
  await assert.rejects(fetchBytes('https://example.test/art.webp', run.options), error => {
    assert.match(error.message, /failed after 5 attempts/);
    assert.match(error.cause.message, /\(503\)/);
    return true;
  });
  assert.equal(run.calls.length, 5);
  assert.deepEqual(run.delays, [500, 1000, 2000, 4000]);
});

test('408, 429 and server errors retry with bounded Retry-After delays', async () => {
  for (const status of [408, 429, 500, 502, 504]) {
    const run = harness([
      () => new Response('temporary', { status, headers: { 'Retry-After': '120' } }), 200
    ]);
    await fetchBytes('https://example.test/art.webp', run.options);
    assert.deepEqual(run.delays, [10_000]);
  }
  const dated = harness([
    () => new Response('temporary', { status: 503, headers: { 'Retry-After': 'Tue, 01 Dec 2026 12:00:03 GMT' } }), 200
  ]);
  await fetchBytes('https://example.test/art.webp', dated.options);
  assert.deepEqual(dated.delays, [3000]);
});

test('transient connection and timeout errors retry, including interrupted response bodies', async () => {
  const reset = new TypeError('fetch failed', { cause: Object.assign(new Error('connection reset'), { code: 'ECONNRESET' }) });
  for (const error of [reset, new DOMException('Request timed out', 'TimeoutError')]) {
    const run = harness([error, 200]);
    await fetchBytes('https://example.test/art.webp', run.options);
    assert.equal(run.calls.length, 2);
    assert.deepEqual(run.delays, [500]);
  }
  const body = harness([
    () => ({ ok: true, arrayBuffer: async () => { throw reset; } }), 200
  ]);
  assert.equal((await fetchBytes('https://example.test/art.webp', body.options)).toString(), 'verified file bytes');
  assert.equal(body.calls.length, 2);
});

test('programming and certificate failures are not mistaken for transient network errors', async () => {
  for (const error of [
    new TypeError('Invalid URL'),
    new TypeError('fetch failed', { cause: Object.assign(new Error('bad certificate'), { code: 'CERT_HAS_EXPIRED' }) }),
    new DOMException('Explicit cancellation', 'AbortError')
  ]) {
    const run = harness([error, 200]);
    await assert.rejects(fetchBytes('https://example.test/art.webp', run.options), failure => failure === error);
    assert.equal(run.calls.length, 1);
    assert.deepEqual(run.delays, []);
  }
});
