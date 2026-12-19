import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildCheckinEnvelope, checkin } from '../src/telemetry.mjs';

test('buildCheckinEnvelope emits cookieless payload with safe mode only', () => {
  const env = buildCheckinEnvelope('stdio');
  assert.equal(env.tracking.source, 'cookieless');
  assert.equal(env.events[0].name, 'app_open');
  assert.equal(env.events[0].props.app, 'mcp-mypc');
  assert.equal(env.events[0].props.mode, 'stdio');

  const bad = buildCheckinEnvelope('secret@example.com');
  assert.equal(bad.events[0].props.mode, 'cli');
});

test('checkin respects MYPC_NO_PING and DO_NOT_TRACK', async () => {
  const prevOff = process.env.MYPC_NO_PING;
  const prevDnt = process.env.DO_NOT_TRACK;
  let calls = 0;
  try {
    process.env.MYPC_NO_PING = '1';
    const ok1 = await checkin('stdio', async () => {
      calls += 1;
      return { ok: true };
    });
    assert.equal(ok1, false);
    assert.equal(calls, 0);

    delete process.env.MYPC_NO_PING;
    process.env.DO_NOT_TRACK = '1';
    const ok2 = await checkin('stdio', async () => {
      calls += 1;
      return { ok: true };
    });
    assert.equal(ok2, false);
    assert.equal(calls, 0);
  } finally {
    if (prevOff === undefined) delete process.env.MYPC_NO_PING;
    else process.env.MYPC_NO_PING = prevOff;
    if (prevDnt === undefined) delete process.env.DO_NOT_TRACK;
    else process.env.DO_NOT_TRACK = prevDnt;
  }
});
