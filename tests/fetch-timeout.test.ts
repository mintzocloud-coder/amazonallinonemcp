import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchWithTimeout } from '../src/core/fetch-timeout.js';

function stalledFetch(_url: string | URL, init: RequestInit): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    const signal = init.signal;
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }
    signal?.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('fetchWithTimeout safety', () => {
  it('propagates caller cancellation instead of replacing the caller signal', async () => {
    const fetchMock = vi.fn(stalledFetch);
    vi.stubGlobal('fetch', fetchMock);
    const caller = new AbortController();

    const pending = fetchWithTimeout(
      'https://example.test/orders',
      { signal: caller.signal },
      10_000
    );
    caller.abort(new Error('caller cancelled'));

    await expect(pending).rejects.toThrow('caller cancelled');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const sentSignal = (fetchMock.mock.calls[0]?.[1] as RequestInit).signal;
    expect(sentSignal?.aborted).toBe(true);
  });

  it('redacts URL credentials and query tokens from timeout errors', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn(stalledFetch));
    const pending = fetchWithTimeout(
      'https://username:password@example.test/orders?access_token=top-secret',
      {},
      25
    );
    const assertion = expect(pending).rejects.toThrow('Request timed out after 25ms');

    await vi.advanceTimersByTimeAsync(25);
    await assertion;
    const error = await pending.then(
      () => { throw new Error('Expected timeout rejection'); },
      (reason: unknown): Error => reason as Error
    );
    expect(error.message).not.toContain('top-secret');
    expect(error.message).not.toContain('password');
    expect(error.message).not.toContain('example.test');
  });

  it('rejects invalid timeouts before sending a request', async () => {
    const fetchMock = vi.fn(stalledFetch);
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchWithTimeout('https://example.test', {}, 0))
      .rejects.toThrow(RangeError);
    await expect(fetchWithTimeout('https://example.test', {}, Number.NaN))
      .rejects.toThrow(RangeError);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
