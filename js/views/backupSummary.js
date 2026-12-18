/**
 * views/backupSummary.js — (v5.17.59, merged-plan item 12) the ONE unified
 * offline+backup summary card: a shared view partial (like installRow.js),
 * because ui/ may not import services/ or domain/ and this card needs both
 * (daysSinceBackup + backupStale from services, isReturningUser from
 * domain). One builder, two surfaces (rule 6), so the two can never drift:
 *
 *   - last off-device export age (the only "backed up" this zero-server
 *     app can honestly claim),
 *   - rolling on-device auto-snapshot age + size (device loss still needs
 *     a manual export — the stale nudge keeps saying exactly that),
 *   - the stale nudge when the export is older than STALE_BACKUP_DAYS,
 *     for returning users only (strangers are never nagged),
 *   - a restore entry (the auto-snapshot restore when one exists, the
 *     file-import entry otherwise — never a restore button for a snapshot
 *     that does not exist),
 *   - the cross-link that binds the pair: Offline → Settings data
 *     section, Settings → Offline library.
 *
 * Honest states throughout: "never" and "nothing saved yet" are stated,
 * the size line renders only when a real byte count is known, and the
 * snapshot restore button is gated on the snapshot stamp.
 */
import { t } from '../core/i18n.js';
import { icon } from '../core/icons.js';
import { buildHash } from '../core/router.js';
import { VIEWS } from '../core/config.js';
import { escapeHTML } from '../core/utils.js';
import { daysSinceBackup, formatBytes } from '../services/dataHealth.js';
import { backupStale } from '../services/backup.js';
import { isReturningUser } from '../domain/onboarding.js';
import { dayCount } from '../core/i18n/plural.js';

/** Upper bound for a believable snapshot byte count (1 GiB); beyond it the value is junk. */
export const MAX_SNAPSHOT_BYTES = 1073741824;

/** A stored byte count worth displaying, or null when unknown/junk. */
export function cleanSnapshotBytes(v) {
  // Note: Number(null) is 0, so absent must be rejected before converting —
  // otherwise "never snapshotted" would state a size of 0 B. Zero itself is
  // also not a real snapshot (the payload is kilobytes), so only counts
  // above zero display.
  if (v == null || v === '') return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0 || n > MAX_SNAPSHOT_BYTES) return null;
  return Math.floor(n);
}

/**
 * The card's facts, DOM-free for tests: whole-day ages (null = never),
 * the snapshot byte count (null = unknown), and whether the stale nudge
 * shows (returning users with an old-or-never export only).
 */
export function describeBackupSummary(state, now = Date.now()) {
  const meta = state?.backupMeta || {};
  const at = now instanceof Date ? now : new Date(now);
  return {
    exportDays: daysSinceBackup(meta.lastBackupAt, at),
    autoDays: daysSinceBackup(meta.lastAutoBackupAt, at),
    autoBytes: cleanSnapshotBytes(meta.lastAutoBackupBytes),
    hasAuto: Number(meta.lastAutoBackupAt) > 0,
    stale: backupStale(meta.lastBackupAt, now instanceof Date ? now.getTime() : now),
    nudge:
      backupStale(meta.lastBackupAt, now instanceof Date ? now.getTime() : now) &&
      isReturningUser(state || {}),
  };
}

/**
 * (C30) the Home backup invitation's content measure: authored or curated
 * things that only live on this device and would be gone with it. Counts
 * over the stores that already exist (arrays by length, keyed maps by key
 * count): no new persisted state, nothing read for display. Reading history
 * and statistics are deliberately not counted; isReturningUser already
 * covers "has used the app". Lives here, not in domain/homeInvitations.js,
 * which is test-pinned to read no personal stores.
 */
export const BACKUP_CONTENT_KEYS = Object.freeze([
  'favorites',
  'collections',
  'playlists',
  'hadithBookmarks',
  'ayahBookmarks',
  'hadithNotes',
  'ayahNotes',
  'calendarNotes',
  'tasbihCustom',
  'duaJournal',
  'reflections',
]);

export function backupContentCount(state) {
  let total = 0;
  for (const key of BACKUP_CONTENT_KEYS) {
    const v = state?.[key];
    if (Array.isArray(v)) total += v.length;
    else if (v && typeof v === 'object') total += Object.keys(v).length;
  }
  return total;
}

/**
 * The shared card. `variant` picks the cross-link direction AND whether the
 * card carries a restore entry of its own:
 *
 *   - 'offline' (rendered on the Offline view, links into the Settings data
 *     section): carries the entry, because on that screen it is the only one.
 *   - 'settings' (rendered in the Settings data section, links out to the
 *     Offline library): carries NO entry. The same two actions are already in
 *     that section's button stack eight rows below (settings.js:861 and :862),
 *     so the card's entry rendered a second identical button on the same
 *     screen: "Import Backup" twice on a fresh install, "Restore from
 *     automatic backup" twice once a snapshot exists (v5.17.241, B134).
 *     Scoped out rather than turned into a link to the stack, because a card
 *     whose entry says "the buttons are further down" is worse than no entry.
 *
 * Facts and nudge are identical on both.
 */
export function backupSummaryHTML(state, opts = {}) {
  const variant = opts.variant === 'offline' ? 'offline' : 'settings';
  const lang = state?.settings?.language || 'en';
  const d = describeBackupSummary(state, opts.now ?? Date.now());
  const titleId = `backup-summary-title-${variant}`;

  const exportLine =
    d.exportDays == null
      ? escapeHTML(t('settings.dataLastBackupNever', lang))
      : escapeHTML(
          t('settings.dataLastBackupDays', lang, {
            n: dayCount(d.exportDays, lang, { grammaticalCase: 'gen' }),
          })
        );

  let autoLine =
    d.autoDays == null
      ? escapeHTML(t('settings.dataAutoNever', lang))
      : escapeHTML(
          t('settings.dataAutoLine', lang, {
            n: dayCount(d.autoDays, lang, { grammaticalCase: 'gen' }),
          })
        );
  if (d.autoDays != null && d.autoBytes != null) {
    const size = formatBytes(d.autoBytes, lang) ?? String(d.autoBytes);
    autoLine += ` · <span dir="ltr">${escapeHTML(t('backup.summarySize', lang, { size }))}</span>`;
  }

  let nudge = '';
  if (d.nudge) {
    const line =
      d.exportDays == null
        ? t('settings.dataBackupNever', lang)
        : t('settings.dataBackupStale', lang, {
            n: dayCount(d.exportDays, lang, { grammaticalCase: 'gen' }),
          });
    nudge = `<p class="panel__subtext">${icon('shield', { size: 13 })} ${escapeHTML(line)} <button type="button" class="link-btn link-btn--sm" data-action="export-backup">${escapeHTML(t('settings.exportBackup', lang))}</button></p>`;
  }

  // The restore entry, on the Offline view only. The snapshot restore when a
  // snapshot exists, the file-import entry otherwise: a restore button for a
  // snapshot that was never taken would be a lie, so the no-snapshot state
  // offers the import path instead.
  //
  // (v5.17.241, B134) NOT on the settings variant. That section's own button
  // stack already renders restore-auto-backup and import-backup
  // (settings.js:861 and :862), so this entry was a second identical button on
  // the same screen - one action rendered twice, eight rows apart, and which
  // pair duplicated flipped with lastAutoBackupAt. The entry is scoped out
  // here rather than replaced by a link down to the stack: a card that points
  // at the buttons instead of being one is worse than a card with no entry.
  // The counts are pinned in tests/backup-summary.test.js, not by presence.
  const restoreEntry =
    variant !== 'offline'
      ? ''
      : d.hasAuto
        ? `<button type="button" class="btn btn--secondary btn--sm" data-action="restore-auto-backup">${icon('upload', { size: 14 })} ${escapeHTML(t('settings.restoreAutoBackup', lang))}</button>`
        : `<button type="button" class="btn btn--secondary btn--sm" data-action="import-backup">${icon('upload', { size: 14 })} ${escapeHTML(t('settings.importBackup', lang))}</button>`;

  const crossLink =
    variant === 'offline'
      ? `<a class="btn btn--secondary btn--sm" href="${buildHash(VIEWS.SETTINGS, { id: 'data' })}" data-action="navigate" data-view="${VIEWS.SETTINGS}" data-id="data">${icon('shield', { size: 14 })} ${escapeHTML(t('backup.openData', lang))}</a>`
      : `<a class="btn btn--secondary btn--sm" href="${buildHash(VIEWS.OFFLINE)}" data-action="navigate" data-view="${VIEWS.OFFLINE}">${icon('download', { size: 14 })} ${escapeHTML(t('backup.openOffline', lang))}</a>`;

  return `
    <section class="panel" data-testid="backup-summary" data-variant="${variant}" aria-labelledby="${titleId}">
      <div class="panel__header"><h2 id="${titleId}">${escapeHTML(t('backup.summaryTitle', lang))}</h2></div>
      <p class="panel__subtext">${exportLine}</p>
      <p class="panel__subtext">${autoLine}</p>
      ${nudge}
      <div class="btn-stack">${restoreEntry}${crossLink}</div>
    </section>`;
}
