import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALLOW,
  ALLOW_LITERALS,
  ALLOW_SELECTORS,
  ENFORCING,
  EXEMPTIONS,
  verdict,
} from '../tests/e2e/_language.js';

/**
 * The instrument's own guard.
 *
 * The first report this sweep produced was wrong because every allow-list
 * pattern was rebuilt with its flags concatenated onto the source, so each
 * pattern ended in a literal "gi" and matched nothing — and nothing noticed,
 * because no test ever asked a pattern to match the string it was written for.
 * A plausible construction nobody checked against a known-good input is how an
 * instrument lies quietly.
 *
 * So: every pattern is asserted against the shape it exists for, and against a
 * shape it must NOT swallow. Every exemption must name the thing that clears
 * it, because an exemption without a clearer is a hiding place, and every
 * selector allowance must carry its reason.
 */
const EXEMPLARS = {
  reference: '2:255',
  range: '35-41',
  url: 'https://example.com/quran/',
  version: 'v5.17.313',
  'version-bare': '5.17.313',
  timezone: 'Africa/Cairo',
  'keyboard-shortcut': 'Ctrl+K',
  filename: 'data/SOURCES.md',
};

test('every allow-list pattern matches the string it was written for', () => {
  for (const rule of ALLOW) {
    const exemplar = EXEMPLARS[rule.name];
    assert.ok(exemplar, `no exemplar for the "${rule.name}" pattern — add one with the pattern`);
    const re = new RegExp(rule.pattern.source, rule.pattern.flags);
    assert.match(exemplar, re, `the "${rule.name}" pattern does not match ${exemplar}`);
  }
});

test('the range pattern does not swallow a date', () => {
  const range = ALLOW.find((r) => r.name === 'range');
  const re = new RegExp(range.pattern.source, range.pattern.flags);
  assert.doesNotMatch('2026-12-19', re, 'an ISO date is a finding, not a citation');
  assert.doesNotMatch('1–60 من 1651', re, 'a range followed by a total is a count');
  assert.match('تحفة الأطفال 35-41', re);
});

test('every exemption names the thing that clears it', () => {
  // (v5.17.316, C84) The list is empty on purpose: every entry named the dates
  // batch as its clearer and the batch has shipped. The rule below still holds
  // for the next entry, which is why the assertion is over the entries rather
  // than over the list's length.
  assert.ok(Array.isArray(EXEMPTIONS));
  for (const ex of EXEMPTIONS) {
    assert.ok(ex.selector, 'an exemption must name where it applies');
    assert.ok(ex.reason, `exemption ${ex.selector} has no reason`);
    assert.match(
      ex.clearsWhen || '',
      /C\d+|batch/,
      `exemption ${ex.selector} must name what clears it — an exemption without a clearer is a hiding place`
    );
  }
});

test('every selector allowance carries its reason', () => {
  for (const a of ALLOW_SELECTORS) {
    assert.ok(a.selector, 'an allowance must name where it applies');
    assert.ok((a.reason || '').length > 30, `allowance ${a.selector} needs a real reason`);
  }
  for (const lit of ALLOW_LITERALS) {
    assert.ok((lit.reason || '').length > 5, `literal ${lit.text} needs a reason`);
  }
});

test('report mode passes with findings; the verdict fails only when enforcing', () => {
  const findings = [{ kind: 'text', where: 'x', text: '0/5', latin: '0' }];
  const report = verdict(findings, { route: '#/x', lang: 'ar' });
  assert.equal(report.ok, !ENFORCING);
  assert.equal(verdict([], { route: '#/x', lang: 'ar' }).ok, true);
});
