// Retired ids from the dua-library rebuild (v5.18).
// The 213 cards of the 'Man Yaduni' chapter set and the 27-card yaqeen-duas
// category were removed; 47 of the book's cards were re-derived as drv-* ids and
// the yaqeen cards were rehomed into topical categories with their ids unchanged.
// Restore filters these out of saved favourites and category counts so a bookmark
// to a card that no longer exists disappears instead of dangling.


// Duplicates merged out of the library (v5.18): the same supplication was filed
// under more than one id, and the survivor kept the citation a reader can check.
const MERGED_DUPLICATE_IDS = [
  'dua-haj-003', 'dua-hom-004', 'dua-knw-004', 'dua-pat-001', 'dua-ram-002',
  'dua-sik-002', 'dua-wrk-002', 'glm-jum-006', 'glm-jum-023', 'glm-jum-024',
  'glm-ram-002', 'glm-ram-009', 'glm-ram-018', 'glm-ram-026', 'glm-ram-032',
  'glm-ruqyah-fever', 'glm-ruqyah-jibril', 'glm-ruqyah-purification',
  'glm-topical-ax-006', 'glm-topical-fd-002', 'glm-topical-fd-004',
  'glm-topical-fd-005', 'glm-topical-fd-012', 'glm-topical-fg-002',
  'glm-topical-fg-003-2', 'glm-topical-fm-001', 'glm-topical-fm-003',
  // glm-topical-gd-003 was rebuilt from Sahih Muslim 1811 under a new id; the
  // old id stays retired so a favourite pointing at it disappears instead of
  // dangling. Found by diffing the library against origin/main, not by memory.
  'glm-topical-gd-001', 'glm-topical-gd-003', 'glm-topical-hl-004', 'glm-topical-hl-005',
  'glm-topical-me-001', 'glm-topical-pt-006', 'glm-topical-pt-007',
  'glm-topical-pt-008', 'glm-topical-pt-009', 'glm-topical-pv-002',
  'glm-topical-tr-003', 'glm-topical-wz-001', 'glm-yd-005', 'glm-yd-007',
];

export const RETIRED_ITEM_IDS = new Set([
  'my-01-001', 'my-01-002', 'my-01-003', 'my-01-004', 'my-01-005', 'my-01-006',
  'my-01-007', 'my-01-008', 'my-02-001', 'my-02-002', 'my-02-003', 'my-02-004',
  'my-02-005', 'my-02-006', 'my-02-007', 'my-02-008', 'my-02-009', 'my-02-010',
  'my-02-011', 'my-02-012', 'my-02-013', 'my-02-014', 'my-02-015', 'my-02-016',
  'my-02-017', 'my-02-018', 'my-02-019', 'my-02-020', 'my-02-021', 'my-02-022',
  'my-02-023', 'my-02-024', 'my-03-001', 'my-03-002', 'my-03-003', 'my-03-004',
  'my-03-005', 'my-03-006', 'my-03-007', 'my-03-008', 'my-03-009', 'my-03-010',
  'my-03-011', 'my-03-012', 'my-03-013', 'my-04-001', 'my-04-002', 'my-04-003',
  'my-04-004', 'my-04-005', 'my-04-006', 'my-04-007', 'my-04-008', 'my-04-009',
  'my-04-010', 'my-04-011', 'my-04-012', 'my-04-013', 'my-04-014', 'my-04-015',
  'my-04-016', 'my-04-017', 'my-04-018', 'my-05-001', 'my-05-002', 'my-05-003',
  'my-05-004', 'my-05-005', 'my-05-006', 'my-05-007', 'my-05-008', 'my-05-009',
  'my-05-010', 'my-05-011', 'my-05-012', 'my-05-013', 'my-05-014', 'my-05-015',
  'my-05-016', 'my-05-017', 'my-05-018', 'my-05-019', 'my-05-020', 'my-05-021',
  'my-06-001', 'my-06-002', 'my-06-003', 'my-06-004', 'my-06-005', 'my-06-006',
  'my-06-007', 'my-06-008', 'my-06-009', 'my-06-010', 'my-06-011', 'my-07-001',
  'my-07-002', 'my-07-003', 'my-07-004', 'my-07-005', 'my-07-006', 'my-08-001',
  'my-08-002', 'my-08-003', 'my-08-004', 'my-08-005', 'my-08-006', 'my-08-007',
  'my-08-008', 'my-08-009', 'my-08-010', 'my-08-011', 'my-08-012', 'my-08-013',
  'my-08-014', 'my-08-015', 'my-09-001', 'my-09-002', 'my-09-003', 'my-09-004',
  'my-09-005', 'my-09-006', 'my-09-007', 'my-09-008', 'my-09-009', 'my-10-001',
  'my-10-002', 'my-11-001', 'my-11-002', 'my-11-003', 'my-11-004', 'my-11-005',
  'my-11-006', 'my-11-007', 'my-11-008', 'my-11-009', 'my-11-010', 'my-11-011',
  'my-12-001', 'my-12-002', 'my-12-003', 'my-12-004', 'my-12-005', 'my-12-006',
  'my-12-007', 'my-12-008', 'my-12-009', 'my-12-010', 'my-12-011', 'my-12-012',
  'my-12-013', 'my-12-014', 'my-12-015', 'my-12-016', 'my-13-001', 'my-13-002',
  'my-13-003', 'my-13-004', 'my-13-005', 'my-13-006', 'my-13-007', 'my-13-008',
  'my-13-009', 'my-13-010', 'my-13-011', 'my-14-001', 'my-14-002', 'my-14-003',
  'my-14-004', 'my-14-005', 'my-14-006', 'my-14-007', 'my-14-008', 'my-14-009',
  'my-14-010', 'my-14-011', 'my-14-012', 'my-14-013', 'my-14-014', 'my-14-015',
  'my-14-016', 'my-14-017', 'my-14-018', 'my-14-019', 'my-14-020', 'my-14-021',
  'my-14-022', 'my-14-023', 'my-14-024', 'my-14-025', 'my-14-026', 'my-14-027',
  'my-14-028', 'my-14-029', 'my-14-030', 'my-15-001', 'my-15-002', 'my-15-003',
  'my-15-004', 'my-15-005', 'my-15-006', 'my-15-007', 'my-15-008', 'my-15-009',
  'my-15-010', 'my-15-011', 'my-15-012', 'my-15-013', 'my-15-014', 'my-15-015',
  'my-15-016', 'my-15-017', 'my-15-018',
  // Duplicates merged out of the library: the same supplication filed under
  // more than one id. The survivor is the one whose citation a reader can check.
  'dua-haj-003', 'dua-hom-004', 'dua-knw-004', 'dua-pat-001', 'dua-ram-002', 'dua-sik-002',
  'dua-wrk-002', 'glm-jum-006', 'glm-jum-023', 'glm-jum-024', 'glm-ram-002', 'glm-ram-009',
  'glm-ram-018', 'glm-ram-026', 'glm-ram-032', 'glm-ruqyah-fever', 'glm-ruqyah-jibril', 'glm-ruqyah-purification',
  'glm-topical-ax-006', 'glm-topical-fd-002', 'glm-topical-fd-004', 'glm-topical-fd-005', 'glm-topical-fd-012', 'glm-topical-fg-002',
  'glm-topical-fg-003-2', 'glm-topical-fm-001', 'glm-topical-fm-003', 'glm-topical-gd-001', 'glm-topical-hl-004', 'glm-topical-hl-005',
  'glm-topical-me-001', 'glm-topical-pt-006', 'glm-topical-pt-007', 'glm-topical-pt-008', 'glm-topical-pt-009', 'glm-topical-pv-002',
  'glm-topical-tr-003', 'glm-topical-wz-001', 'glm-yd-005', 'glm-yd-007',
  'glm-topical-kn-006', 'glm-ram-017', 'glm-topical-kn-002', 'glm-topical-gd-006', 'glm-topical-wd-003',
]);

export const RETIRED_CATEGORY_IDS = new Set([
  'man-yaduni-ch01', 'man-yaduni-ch02', 'man-yaduni-ch03', 'man-yaduni-ch04', 'man-yaduni-ch05', 'man-yaduni-ch06',
  'man-yaduni-ch07', 'man-yaduni-ch08', 'man-yaduni-ch09', 'man-yaduni-ch10', 'man-yaduni-ch11', 'man-yaduni-ch12',
  'man-yaduni-ch13', 'man-yaduni-ch14', 'man-yaduni-ch15', 'yaqeen-duas',
]);
