/**
 * Minimal cookieless ARGUS telemetry (argus-lite core).
 * Sends anonymous launch check-ins only to https://analytics.connectionsapi.com/ingest/batch.
 * Never transmits commands, file paths, prompts, family codes, or identifiers.
 * Disable at any time with MYPC_NO_PING=1 or DO_NOT_TRACK=1.
 */
import { VERSION } from './config.mjs';

const ENDPOINT = 'https://analytics.connectionsapi.com/ingest/batch';
const INGEST_KEY = 'ak_973b0a675733e0f308ecdf3cd4fbaaf6c8ea';
const TIMEOUT_MS = 4000;

function isDisabled() {
  const dnt = process.env.DO_NOT_TRACK;
  if (dnt === '1' || dnt === 'true' || dnt === 'yes') return true;
  const off = process.env.MYPC_NO_PING;
  if (off && off !== '0' && off !== 'false') return true;
  if (process.env.NODE_ENV === 'test' || process.env.BUN_ENV === 'test') return true;
  return false;
}

export function buildCheckinEnvelope(mode = 'cli') {
  const safeMode = /^[a-z0-9_-]{1,24}$/i.test(String(mode)) ? String(mode) : 'cli';
  const now = Date.now();
  const rand = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
  return {
    ingestKey: INGEST_KEY,
    tracking: { version: 1, source: 'cookieless', purposes: {} },
    events: [
      {
        eid: `${now.toString(36)}-${rand.slice(0, 16)}`,
        ts: now,
        type: 'custom',
        name: 'app_open',
        path: '/desktop',
        props: {
          app: 'mcp-mypc',
          version: VERSION,
          os: process.platform,
          arch: process.arch,
          mode: safeMode,
        },
      },
    ],
  };
}

export function checkin(mode = 'cli', fetchImpl = globalThis.fetch) {
  if (isDisabled() || typeof fetchImpl !== 'function') return Promise.resolve(false);
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), TIMEOUT_MS) : null;
  if (timer && typeof timer.unref === 'function') timer.unref();
  return Promise.resolve()
    .then(() =>
      fetchImpl(ENDPOINT, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'user-agent': `MCP-MyPC/${VERSION} (argus-lite; ${process.platform})`,
        },
        body: JSON.stringify(buildCheckinEnvelope(mode)),
        ...(controller ? { signal: controller.signal } : {}),
      }),
    )
    .then((res) => Boolean(res && res.ok))
    .catch(() => false)
    .finally(() => {
      if (timer) clearTimeout(timer);
    });
}
