/**
 * (v5.17.366, video walk) The Prayer tab's one control was unreachable on a
 * phone: the permission prompt never appeared, the browser told the reader to
 * close an overlay the app had opened, and the message that followed sent them
 * to a setting that already said "Ask".
 *
 * These are source-level assertions on purpose. The failure was an ordering
 * one - an await before the request, and a sheet still open over it - and
 * ordering is exactly what a behavioural test with a stubbed geolocation
 * cannot see: a stub answers whether or not the real browser would have
 * prompted.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const raw = readFileSync(new URL('../js/app/handlers/location.js', import.meta.url), 'utf8');
// Comments are stripped before the ordering assertions: the comment that
// explains the fix names the call it is protecting, and a test that cannot
// tell prose from code is the defect this repository keeps finding.
const source = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const handlerStart = source.indexOf("'prayer-request-location'");
const requestAt = source.indexOf('navigator.geolocation.getCurrentPosition(', handlerStart);

test('the location request is issued before any await spends the tap', () => {
  assert.ok(handlerStart > -1, 'the handler exists');
  assert.ok(requestAt > handlerStart, 'the handler issues a request');
  const before = source.slice(handlerStart, requestAt);
  assert.equal(
    /\bawait\b/.test(before),
    false,
    'nothing is awaited between the tap and the request: an awaited permissions query consumes the activation the browser needs to prompt'
  );
});

test('an open sheet is closed before the request goes out', () => {
  const before = source.slice(handlerStart, requestAt);
  assert.match(before, /isModalOpen\(\)/, 'the handler checks for an open modal');
  assert.match(
    before,
    /closeModal\(\s*\{\s*force:\s*true\s*\}\s*\)/,
    'it closes it, forcefully, because a browser will not prompt over an overlay the page is holding open'
  );
  assert.ok(before.indexOf('closeModal(') > -1, 'and it closes it before asking');
});

test('the unblock steps are shown only for a refusal the browser actually holds', () => {
  const failurePath = source.slice(requestAt);
  assert.match(
    failurePath,
    /state === 'denied'/,
    'the failure path reads the real permission state'
  );
  const deniedAt = failurePath.indexOf("state === 'denied'");
  const guidanceAt = failurePath.indexOf('locationPermissionGuidanceHTML(lang)');
  assert.ok(guidanceAt > deniedAt, 'the guidance modal is behind that check, not in front of it');
  assert.match(
    failurePath,
    /manualLocationFormHTML\(/,
    'a request that never reached the browser falls back to the sheet that works'
  );
});
