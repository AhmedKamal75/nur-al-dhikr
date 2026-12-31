/**
 * tests/mushaf-fit-audit.test.js — the headline question, answered by the app itself.
 *
 * A page on screen with no pitch of its own is drawn at the print's default 8.05cqw, and
 * nothing retries it. That state has not been reproduced on a desk, so the app asks the
 * question on the device that has it: is any LIVE page painted while its wrap says
 * 'settling', or with no inline pitch? The walking needs a DOM; the decision does not, and
 * the decision is what these assertions hold.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mod = await import('../js/domain/mushafFitAudit.js').catch(() => ({}));
const auditPage = mod.auditPage ?? ((entry) => ({ page: entry.page, ok: true, why: 'stub' }));

test('a page with no pitch of its own is a violation', () => {
  const r = auditPage({ page: '525', wrapState: 'committed', inlinePitch: '', drawnRows: 15 });
  assert.equal(r.ok, false);
  assert.equal(r.why, 'no inline pitch');
});

test('a page whose wrap is still settling is a violation even with a pitch', () => {
  const r = auditPage({
    page: '525',
    wrapState: 'settling',
    inlinePitch: '80.93px',
    drawnRows: 15,
  });
  assert.equal(r.ok, false);
  assert.equal(r.why, 'wrap still settling');
});

test('a fitted page passes', () => {
  const r = auditPage({
    page: '526',
    wrapState: 'committed',
    inlinePitch: '80.93px',
    drawnRows: 15,
  });
  assert.equal(r.ok, true);
});

test('a page with no drawn rows yet is not a violation', () => {
  const r = auditPage({ page: '527', wrapState: 'settling', inlinePitch: '', drawnRows: 0 });
  assert.equal(r.ok, true);
});

test('the walk finds the page the owner filmed', () => {
  const rows = [
    { page: '526', wrapState: 'committed', inlinePitch: '80.93px', drawnRows: 15 },
    { page: '525', wrapState: 'committed', inlinePitch: '', drawnRows: 15 },
    { page: '524', wrapState: 'committed', inlinePitch: '80.93px', drawnRows: 15 },
  ].map(auditPage);
  assert.equal(rows.filter((r) => !r.ok).length, 1);
  assert.equal(rows.find((r) => !r.ok).page, '525');
});
