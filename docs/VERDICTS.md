# Verdicts received

The record a release marker's id is resolved against. `scripts/verdict-gate.mjs` reads this file
and refuses a release note whose cited id is not in it: an id is a name for a message that
exists, so a marker citing one that was never received must fail at the point of use rather than
look exactly like a good one.

One row per verdict, appended when it is received, with the head it was given on. A verdict that
was later voided keeps its row and says so - deleting it would make the record of what happened
untrue, which is the failure this file exists to stop.

This record begins at 5.17.398. Notes before it cite verdicts that predate the file; their ids are in
docs/RELEASES.md and their heads are in the release commits, and neither has been backfilled here
because the received times are not recorded and a guessed one would be a fabrication.

| Verdict id                          | Head                                     | Verdict                                                                                                                                                                                                                                        | Relayed by | Received         |
| ----------------------------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ---------------- |
| agentmsg-01MB4CC6YD93PHBV7M0BYVF0A9 | 9606ee9ac65ba1356b163d82e2f3ee697af71ca0 | YES, shipped as 5.17.398                                                                                                                                                                                                                       | Main       | 2026-12-30 23:06 |
| agentmsg-01MB4DG6SH5JGC6PBBYG5P5596 | 4491e34375ffe65e5ace7d04a0c8d78f7fa7e1e8 | NO, three fixes                                                                                                                                                                                                                                | Main       | 2026-12-30 23:26 |
| agentmsg-01MB4EMVQF9KWT028F7EZA6TE1 | 6b66baf32545e6c1646411a320b20ae732805e2d | YES, carried into 5.17.399                                                                                                                                                                                                                     | Main       | 2026-12-30 23:48 |
| agentmsg-01MB4F5S5EEMMY26X62MGVS76R | fcbfaa0b3adb111377a5987590eb1ec149d74af2 | YES, shipped as 5.17.399                                                                                                                                                                                                                       | Main       | 2026-12-30 23:55 |
| agentmsg-01MB4GJQSKQSP4FAMYD6ASJ26X | cf1064da4588cb63555f73467f580bb12d135508 | NO, four fixes                                                                                                                                                                                                                                 | Main       | 2026-12-31 00:19 |
| agentmsg-01MB4J1MZ4QND8FECQ28X6V6GB | c8969d42c3dec0d42420d1f203a32712ea52438b | YES on that head, NOT shipped: one page ahead changed the plan line and not the network                                                                                                                                                        | Main       | 2026-12-31 00:45 |
| agentmsg-01MB4H8BS3PZ89SG3TXFZ1JZ8D | 7bb64cf72374b62c402876e3ae44609d49a451a4 | YES, shipped as 5.17.400                                                                                                                                                                                                                       | Main       | 2026-12-31 00:31 |
| agentmsg-01MB4JC5CR35G86K4DE3GMFXFS | 24779a33349130268dd9ec19b33f50b7234c65a2 | YES, 5.17.401                                                                                                                                                                                                                                  | Main       | 2026-12-31 00:50 |
| agentmsg-01MB4KK3FT9WD0M134ZP17CVRN | 8c3fe6ceb796368f415f5c3c56fca95b44d9fe65 | YES, 5.17.402                                                                                                                                                                                                                                  | Main       | 2026-12-31 01:12 |
| agentmsg-01MB4SWSQCQF28JT8HDR8NG0QD | 807b75c72667bbad93d145ff09d13e1f48e487d1 | NO, format-check prints 4263 files formatted but .prettierignore skips 3021 of them (1242 read); npm run format still has no mjs so the project's fixer cannot clear the check                                                                 | Main       | 2026-12-31 03:02 |
| agentmsg-01MB4TBJE8WVW5JNFZA69XJ7CQ | c306907b0d690004e0eb3b11a9348ba8503fda79 | YES, format-check counts what prettier reads (1244 of 4263, the 3019 unchecked named in the line) and npm run format now carries mjs and cjs                                                                                                   | Main       | 2026-12-31 03:10 |
| agentmsg-01MB4WTSPRBM8MZCYTKKKPRJ6R | b0386475f536aafd285c8448abe4a9f6419655f6 | NO, RETROACTIVE (reached main unverdicted inside 5.17.403): the push's format piece was narrowed to the changed set, so a rule change passed it green; silent HEAD^ fallback; budget's only escape was skipping the leg. Repaired forward.     | Main       | 2026-12-31 03:53 |
| agentmsg-01MB4TBJE8WVW5JNFZA69XJ7CQ | 330fd22dcfe2afc6d3515b415001407196e22ce0 | RELEASE COMMIT, covered by the verdict on c306907b (agentmsg-01MB4TBJE8WVW5JNFZA69XJ7CQ)                                                                                                                                                       | Main       | 2026-12-31 03:57 |
| agentmsg-01MB4X0R4JFMTMSS030H62KN6B | 50d3e76b377c8714727a4d940eadd2db09e75ae2 | NO, the release-shape exemption is a path list: a commit touching only sw.js, package.json and the two docs passed green carrying a cache-behaviour change and a gutted lint script, and the gate reported it as verdicted                     | Main       | 2026-12-31 03:56 |
| agentmsg-01MB4XPDVXSWF0ATS764YQQGBM | 4d8c49ae8ba64df3eb5d43234949c7aecd87c18d | NO, the heading exception fires at any position, so a release commit can rewrite an old release heading (5.17.402 to 5.17.902) and be exempted; the rest of the head is proven                                                                 | Main       | 2026-12-31 04:08 |
| agentmsg-01MB4Y67EYBZDPX5W8JW3ZC9VY | 7d12f5f0320b09b217bcefaac097302867b7b18c | NO, gainsOnly's `continue` leaves sawHeading false, so with the new entry prepended above the file header the exception fires at a relabelled shipped heading and the relabel ships green; one-line fix, and the generated-file half is proven | Main       | 2026-12-31 04:17 |
| agentmsg-01MB4YJ758HTJTV9VAHCW4EJR0 | 35a5a02152f4d386e61dc8f0517eb53a6a0e498c | YES, the docs rule now fires on a relabelled shipped heading both with and without the generators run, and the honest control release commit still passes                                                                                      | Main       | 2026-12-31 04:23 |

## Voided

- `agentmsg-01MB4ET4D8VZ3WQ7XK6H2N9C5R` - typed by hand before the send that would have returned
  an id existed; it names nothing. Never used in a marker or a release note. Kept here because a
  record that quietly drops what happened is not a record.
