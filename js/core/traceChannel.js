/**
 * js/core/traceChannel.js — the transport that lets work with no screen report into the
 * page's ring.
 *
 * (2026-12-30, Ahmed's second scope widening) «مش الشاشات بس اصحبي. لو فيه باك اند أو اي
 * حاجة background processes أو اي حاجة انا مش شايفها برضو» - not just the screens; a
 * backend, background processes, anything I cannot see. A worker's work is invisible to a
 * main-thread trace, which is exactly the blind spot he named.
 *
 * THE CLAIM IS NARROW ON PURPOSE: a channel counts as traced when a line carrying its mark
 * has ARRIVED in the page's snapshot this session, and not otherwise. "Traced" is a runtime
 * fact, so there is nothing to declare and nothing to flip.
 *
 * THE MARK IS A PER-SESSION NONCE THE PAGE ISSUES, not a string in the source. At boot the
 * page mints a token, hands it to the worker over the worker's own MessagePort, and every
 * line the worker writes carries it. The page accepts a line only when the token matches the
 * one it issued this session. What that rules out: a marker string in a comment, a stale
 * line from a previous session, and the page writing the worker's name itself - it does not
 * have a token the worker stamped. What it cannot rule out: a script that reads the page's
 * own token and forges a line. Nothing inside one origin can, so the panel says "arrived
 * this session" and claims no more than that.
 */
export const TRACE_CHANNEL_NAME = 'nur-trace';

/** A fresh token per session. 16 bytes of hex; no secrets, just a session mark. */
export function newTraceToken() {
  const bytes = new Uint8Array(16);
  const cryptoApi = typeof crypto !== 'undefined' ? crypto : null;
  if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
    cryptoApi.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Write one line for a channel. Called from a worker, from the service worker, or from the
 * page itself; the token is what makes it count.
 */
export function traceReport(token, channel, name, ms, extra) {
  if (!token || !channel || !name) return false;
  let channelApi = null;
  try {
    channelApi = new BroadcastChannel(TRACE_CHANNEL_NAME);
    const payload = {
      token: String(token),
      channel: String(channel),
      name: String(name),
      ms: Number.isFinite(ms) ? Number(ms) : 0,
      at: Date.now(),
      ...(extra && typeof extra === 'object' ? extra : {}),
    };
    channelApi.postMessage(payload);
    return true;
  } catch {
    // A transport that refuses is not a reason to fail the work it was measuring.
    return false;
  } finally {
    try {
      if (channelApi) channelApi.close();
    } catch {
      /* closing a channel that already failed is not a second failure */
    }
  }
}

/**
 * The page side: accept lines that carry this session's token and nothing else.
 * Returns the unsubscribe function.
 */
export function subscribeTraceIngest(token, onLine) {
  if (!token || typeof onLine !== 'function') return () => {};
  let channelApi = null;
  try {
    channelApi = new BroadcastChannel(TRACE_CHANNEL_NAME);
  } catch {
    return () => {};
  }
  const handler = (event) => {
    const data = event && event.data;
    if (!data || typeof data !== 'object') return;
    if (String(data.token) !== String(token)) return;
    if (!data.channel || !data.name) return;
    onLine(data);
  };
  channelApi.addEventListener('message', handler);
  return () => {
    try {
      channelApi.removeEventListener('message', handler);
      channelApi.close();
    } catch {
      /* already closed */
    }
  };
}
