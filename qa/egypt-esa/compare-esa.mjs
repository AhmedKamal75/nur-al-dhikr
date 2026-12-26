#!/usr/bin/env node
/**
 * qa/egypt-esa/compare-esa.mjs - regenerate compare.json.
 *
 * Runs the app's own js/domain/prayer.js, unmodified, over the Egyptian
 * Authority's published rows and writes the per-day comparison the
 * confidence line is generated from.
 *
 *   node qa/egypt-esa/compare-esa.mjs
 *
 * In:  esa-published.json (fetch-esa-published.py), esa-archive.json
 * Out: compare.json
 *
 * If the Egyptian method changes on purpose, re-run this, read the diff and
 * commit the new compare.json: tests/egypt-esa-evidence.test.js pins the
 * committed file to what the engine produces today, so an accidental drift
 * reddens the gate instead of quietly invalidating the sentence.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { calculateTimes } from '../../js/domain/prayer.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));

export const PRAYERS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

export const CITIES = {
  cairo: { lat: 30.0444, lon: 31.2357, zone: 'Africa/Cairo' },
  alex: { lat: 31.2001, lon: 29.9187, zone: 'Africa/Cairo' },
  aswan: { lat: 24.0889, lon: 32.8998, zone: 'Africa/Cairo' },
  matruh: { lat: 31.3525, lon: 27.2372, zone: 'Africa/Cairo' },
};

/** The offset the reader's wall clock actually has that day, resolved per date. */
function zoneOffsetHours(zone, date) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const p = {};
  for (const x of dtf.formatToParts(date)) p[x.type] = x.value;
  const asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return (asUTC - date.getTime()) / 3600000;
}

export const minutesToHhmm = (m) =>
  `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/**
 * @param {Array} published rows from esa-published.json
 * @param {Array} archive rows from esa-archive.json
 * @returns {Array} one entry per city-day: app times, the Authority's, the deltas
 */
export function buildComparison(published, archive) {
  const out = [];
  const tagged = [
    ...published.map((r) => ({ ...r, source: 'published' })),
    ...archive.map((r) => ({ ...r, source: 'archive' })),
  ];
  for (const r of tagged) {
    const c = CITIES[r.city];
    if (!c) throw new Error(`unknown city in the record: ${r.city}`);
    const [y, m, d] = r.date.split('-').map(Number);
    const tz = zoneOffsetHours(c.zone, new Date(y, m - 1, d, 12, 0, 0));
    const t = calculateTimes({
      date: new Date(y, m - 1, d),
      latitude: c.lat,
      longitude: c.lon,
      timezoneOffsetHours: tz,
      method: 'Egyptian',
    });
    const row = {
      city: r.city,
      date: r.date,
      source: r.source,
      tz,
      app: {},
      esa: {},
      delta: {},
      worst: 0,
    };
    for (const p of PRAYERS) {
      const app = Math.round((((t[p] % 24) + 24) % 24) * 60);
      const esa = r[p];
      if (esa == null) throw new Error(`missing ${p} for ${r.city} ${r.date}`);
      row.app[p] = minutesToHhmm(app);
      row.esa[p] = minutesToHhmm(esa);
      row.delta[p] = app - esa;
      if (Math.abs(app - esa) > Math.abs(row.worst)) row.worst = app - esa;
    }
    out.push(row);
  }
  return out;
}

export function summarizeComparison(rows) {
  const perPrayer = {};
  for (const p of PRAYERS) {
    const vals = rows.map((r) => r.delta[p]);
    const abs = vals.map(Math.abs);
    perPrayer[p] = {
      n: vals.length,
      mean: +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2),
      max_abs: Math.max(...abs),
      nonzero: vals.filter((v) => v !== 0).length,
    };
  }
  const published = rows.filter((r) => r.source === 'published');
  const archive = rows.filter((r) => r.source === 'archive');
  return {
    cityDays: rows.length,
    comparisons: rows.length * PRAYERS.length,
    publishedCityDays: published.length,
    archivedCityDays: archive.length,
    months: [...new Set(published.map((r) => r.date.slice(0, 7)))].sort(),
    yearsServed: [...new Set(published.map((r) => r.date.slice(0, 4)))].sort(),
    archivedDays: [...new Set(archive.map((r) => r.date))].sort(),
    cities: [...new Set(rows.map((r) => r.city))],
    perPrayer,
    worstRows: [...rows].sort((a, b) => Math.abs(b.worst) - Math.abs(a.worst)).slice(0, 5),
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const read = (f) => JSON.parse(readFileSync(path.join(HERE, f), 'utf8'));
  const published = read('esa-published.json');
  const archive = read('esa-archive.json');
  const rows = buildComparison(published.rows, archive.rows);
  writeFileSync(path.join(HERE, 'compare.json'), `${JSON.stringify(rows, null, 2)}\n`);
  const s = summarizeComparison(rows);
  console.log(`published city-days: ${published.rows.length}`);
  console.log(`archived city-days:  ${archive.rows.length}`);
  console.log(`compared:            ${s.cityDays} city-days, ${s.comparisons} times`);
  for (const p of PRAYERS) {
    const v = s.perPrayer[p];
    console.log(
      `  ${p.padEnd(8)} mean ${String(v.mean).padStart(6)} min  max ${v.max_abs} min  not equal ${v.nonzero}/${v.n}`
    );
  }
  for (const r of s.worstRows.slice(0, 3)) {
    console.log(`  worst: ${r.city} ${r.date} ${r.worst} min`);
  }
}
