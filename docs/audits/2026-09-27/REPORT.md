# Nourish sharing-readiness audit — 27 September 2026

**Agent:** Codex. Frozen evidence report; ongoing state belongs in `SPEC.md`.

## Verdict

**Do not endorse this version for trainer/friend sharing yet.** Basic food logging works, but reproducible data-loss, quantity, planning and progress-reporting defects remain. Household profiles separate stored records; they do not provide privacy, ownership or limited trainer permissions.

This is an audit, not a repair or deployment. No application source, household diary, live permissions or service configuration was changed. Pre-existing uncommitted food-research changes were preserved. The only persistent project additions from this audit are this report, evidence images and SPEC updates.

## Scope and evidence limits

- Working checkout: `eca1f52` plus the existing dirty tree. The local UI is not asserted to be the same build as the Mac Mini.
- Full `npm test`, rerun through the shared claim-gate: **229 passing checks** — 56 render/service checks and 173 TypeScript checks; no failures. `npm run lint` passed.
- Live read-only health check at `http://100.81.29.11:3902`: diary health answered successfully; the page and all **six** referenced code assets loaded. This establishes availability, not correct user flows or the live release's identity.
- Browser acceptance used an isolated SQLite database at `/private/tmp/nourish-audit-ZtASPK/nourish.db`, public port 3902, and a new **Audit disposable** profile. No production writes were made. The browser's older local default-profile data was noticed and left alone; subsequent acceptance work used the new profile.
- Desktop 1280 px and phone 390 px views were exercised at the laptop's HTTP Tailscale origin `http://100.89.12.6:3902`. The inspector did not expose a reliable `isSecureContext` value, so there is no console-level claim that it was measured. Insecure-context source checks passed.
- Additional probes executed real helpers, SQLite/request-handler paths, and extracted page-effect/selection expressions against synthetic data. Extracted-effect probes are **not mounted-browser reproductions**. Each finding below distinguishes browser evidence from controlled probes or source review.
- No real-device Safari/Android installation, actual network interruption between two phones, live disk-full condition, Mac Mini restart, encrypted off-machine restore drill or end-to-end photo file-picker acceptance was performed. Backup browser-download interception timed out, so export acceptance is not claimed; export/parser logic was covered by helper checks.
- No new fixes or permanent regression tests were added. Existing tests passing is not evidence that the uncovered cases work. The prior food-research tests were not mutation-tested by reverting the user's dirty tree during this audit.
- The catalogue was assessed for identity, basis and aggregation risks, not exhaustively re-transcribed from every merchant/brand panel. Its nutrition accuracy is not certified by this report.

## What worked in browser acceptance

1. New profile creation and switching opened a separate empty diary.
2. Placeholder targets were clearly labelled on Today; changing energy to 2,000 persisted for the audit person.
3. Food search found Banana and distinguished a branded banana-cookie product.
4. Selecting two banana pieces showed 236 g and 210 kcal; logging added one entry.
5. Editing that entry to one piece changed the total to 105 kcal without duplicating it.
6. After reload and profile hydration, the person, target and 105 kcal entry returned.
7. A synthetic 80.5 kg weigh-in saved and appeared on Today.
8. Removing the banana reduced the total to zero; Undo brought the entry back.
9. Plan accepted a catalogue ingredient and showed its 105 kcal subtotal.
10. A personal ingredient could be created, found by the meal builder, and saved inside a reusable meal.
11. Phone navigation exposed Plan Items/Meals and Track Today/History/Trends/Purchases, plus Settings.
12. History and Trends showed honest empty states when this new profile had no past days.

Automated service tests also passed ordinary profile separation, database restart durability, revision-conflict refusal, delete/Undo propagation, photo round-trips and malformed/oversized request rejection. The additional failures below are different cases.

## Release blockers: data, recovery and sharing

P1 means significant data loss, wrong intake, a blocked core workflow or a sharing/privacy blocker. P2 means narrower reliability or misleading usability. A limitation can block the requested audience without being a defect in the original trusted-household design.

| ID | Priority | Finding and reproduction | Evidence |
|---|---|---|---|
| D01 | P1 | **A delayed download overwrites food logged while it waits.** Start a pull containing breakfast; add lunch locally; release the old response. The actual extracted effect replaced the diary with breakfast only. The pull captures local state before awaiting the network. | Controlled delayed-response effect probe; `app/page.tsx:2046`, `app/diary-sync.ts:103` |
| D02 | P1 | **A stale device reverses a correction.** Save amount 100, correct to 200 elsewhere, then submit stale 100 plus a new log using the old revision. Conflict retry reports synced and SQLite holds 100 again. Local-first collision handling lacks per-record edit ordering. Applies also to personal foods/meals and same-date weights. | Real client/handler/disposable SQLite probe; `app/local-nutrition-state.ts:859`, `:911`; `app/diary-sync.ts:152` |
| D03 | P1 | **Reset data can return on sync.** Clear a diary, then merge the pre-clear copy: its log returns because reset removes the deletion record as well. Offline reset and stale-device reconnection are affected. Reset/restore semantics need separate intent, not an empty document alone. | Merge probe; `app/local-nutrition-state.ts:742`, `:888` |
| D04 | P1 for sharing | **Network access grants full access to every profile.** Unauthenticated requests can list profiles, read and replace another diary; there is no owner or read-only trainer permission. Production binds all interfaces; actual LAN restrictions depend on uninspected firewall/network rules. The purchase import is household-global too. | Handler probe + source; `server/diary-service.mjs:73`, `:234`; `scripts/serve-release.mjs:60`; `app/page.tsx:2127` |
| D05 | P1 | **Profile deletion leaves photos reachable.** Store meal and food photos, delete the profile, request their URLs: both return 200. Recreating its ID exposes the prior index. Browser copies remain too. | Disposable store/handler probe; `server/diary-store.mjs:87`, `:185`; `server/diary-service.mjs:162` |
| D06 | P1 reliability gap | **Independent recovery is not established.** Fifty historical writes on the same machine are not an off-machine backup. After 51 empty writes, the populated revision is no longer retained. JSON exports omit photo bytes. Repository implementation of encrypted off-machine backup and a restore drill was not found; external arrangements are unknown. | Store retention probe + SPEC; `server/diary-store.mjs:125`; `app/local-nutrition-state.ts:1018`; SPEC §7/§9 |
| D07 | P2 | **Deleted profiles are treated as an offline server forever.** Three successive 404 pull/push attempts remain local-only. The page retries every ten seconds without moving off the missing profile. | Client probes + source; `app/diary-sync.ts:110`, `:168`; `app/page.tsx:2039`, `:2064` |
| D08 | P2 | **Broken response bodies bypass retry.** Return 200 with truncated JSON: pull and push throw instead of returning retryable status. Timeout ends at headers, not body completion; UI can remain “syncing”. | Response-body failure probes; `app/diary-sync.ts:41`, `:113`, `:145` |
| D09 | P2 | **A re-entered deleted weigh-in disappears.** Save 80 kg, delete its date, enter 79 kg on that date, merge: its tombstone still wins. | Helper/source probe; `app/page.tsx:2230`; `app/local-nutrition-state.ts:925` |
| D10 | P2 | **Restore skips missing entries on an already-present date.** Current date has breakfast; backup has breakfast plus lunch. Restore skips the whole date rather than recovering lunch. Backups also lack profile identity and can be imported into the wrong person without warning. | Restore/export probes; `app/local-nutrition-state.ts:784`, `:1018`; `app/page.tsx:1720` |
| D11 | P2 | **Sync capacity limits silently evict data.** Merge 500 local foods and one different remote food: one local food disappears with rejected=0. An old deletion decision can also fall off the 1,000-slot cap, allowing its stale log to return. | Capacity probes; `app/local-nutrition-state.ts:846`, `:923` |
| D12 | P2 | **Valid-looking corruption bypasses recovery.** With live `{}` and a good backup, storage chooses `{}` and loads empty. The server also accepts a correct-revision `state: {}` write. | Storage/handler probes; `app/local-nutrition-state.ts:983`; `server/diary-service.mjs:236` |
| D13 | P2 | **“Saved on the Mac Mini” can be premature.** Pulling a new profile with local logs returns synced while its SQLite document is still null. Merged local changes have not yet been acknowledged by a push. | Client/store probe; `app/diary-sync.ts:116`, `:175`; browser status also remained saved immediately after editing |
| D14 | P2 | **Photo replacement is not atomic, and valid IDs can collide.** Simulated failed replacement destroys the old file; food `x` and log `food__x` resolve to the same disk filename. Profile deletion also removes history before the profile in separate operations, so a later failure can remove recovery history while leaving the diary. | Failure injection + store probes; `server/diary-store.mjs:185`, `:247`, `:298` |

An independent push-effect probe found that an edit followed by effect cleanup correctly suppresses a later stale response. The untested interval before React cleanup is **not** reported as another proven push-loss defect.

Successful-state sync has no ongoing refresh for a trainer leaving a page open. A second device's changes may remain unseen until reopening or another retry-triggering event (`app/page.tsx:2029`).

## Nutrition and everyday-use findings

| ID | Priority | Finding and reproduction | Evidence |
|---|---|---|---|
| H01 | P1 | **Egg pack shortcuts interpret piece counts as grams.** Nutri Hatch “6-piece pack” selects 6 g and displays 39 kcal; “30-piece pack” selects 30 g. The product itself uses 647 kcal/100 g with a discrepancy marker; that uncertain basis needs rechecking, not an invented replacement value. An asterisk cannot make a piece/gram conversion correct. | Browser + helper probe; `app/nutrition-data.ts:561`; `app/page.tsx:1642` |
| H02 | P1 | **7D/30D/90D selects records, not calendar days.** January and September logs both enter the September 7D average. Probe expected one recent 60-kcal day; got two days averaging 90. Charts use the same record slicing. | Helper probe rerun by main agent; `app/day-history.ts:159`; `app/page.tsx:629` |
| H03 | P1 | **Saved meals cannot be added to the plan successfully.** “Audit saved meal” was saved at 100 kcal. Plan this produced a success toast, but the draft stayed at the banana-only 105 kcal. Saved meal IDs are absent from the restoring food catalogue. | Browser + lookup probe; `app/page.tsx:145`, `:980`, `:1949` |
| H04 | P1 | **Most old months are unreachable.** History constructs only the current month's buttons and has no month navigation/date picker/day list. A newest older day may appear by default, but other older days cannot be selected. | Source review; `app/page.tsx:535`, `:572` |
| H05 | P1 | **Yesterday cannot be corrected or backfilled.** History offers removal, not edit/add; logging handlers target today. Deleting an incorrect past entry does not provide a way to replace it on that date. | Source review; `app/page.tsx:594`, `:2188` |
| H06 | P1 | **One-off foods or deleted saved meals cannot be edited from their surviving logs.** A snapshot survives, but the dialog searches only reusable catalogue IDs; controlled selection returns null for a snapshot-only food. Deleted meal IDs have the same lookup dependency. | Actual dialog-expression probe rerun by main agent; `app/page.tsx:1513`, `:1524` |
| H07 | P1 | **Grouping erases uncertainty.** Skyr alone records one unknown-fibre entry; the same Skyr inside a meal records none and presents 0 g without qualification. Component energy-mismatch flags also disappear from the aggregate. | Helper probe rerun by main agent; `app/logging-session.ts:280`; `app/day-history.ts:112` |
| H08 | P1 | **Chicken template wording counts purchased bone as meat.** It says weigh raw chicken “as it is bought” while using a meat composition for curry-cut chicken, with no edible-yield conversion. Weighing 150 g bone-in purchase would assign meat macros to all 150 g. | Source review, not a physical-food measurement; `app/composite-foods.ts:45`; `app/nutrition-data.ts:349` |
| H09 | P1 evidence gap | **Some reference matches add unsupported form details.** “Fresho Chicken Leg Boneless 450 g” automatically selects a skinless record, though its title only establishes bonelessness. This does not establish that the actual product has skin; exact merchant evidence must settle the form. Romaine also maps to a generic lettuce basis without a specific supporting food record. | Matcher probe + evidence review; `app/cardiq-food.ts:289`, `:329`; `app/nutrition-data.ts:280`, `:344` |
| H10 | P2 | **Meal quantity input silently raises small amounts.** Typing 2 g into the synthetic 100-kcal/100-g ingredient produced 5 kcal, i.e. 5 g. Oil similarly changes 18 to 45 kcal; fractional pieces are forced to at least one. Step size is incorrectly used as minimum. | Browser + helper probe; `app/page.tsx:1005`, `:1363` |
| H11 | P2 | **Recipe cooking amount and prominent nutrition lack a clear serving relationship.** Brownie ingredients make a tray but macros represent a quarter; drawer/logger omit the stored serving description. Method text alone is insufficient at the logging decision. | Source review; `app/nutrition-data.ts:634`; `app/page.tsx:126`, `:1672` |
| H12 | P2 | **Dietary filters leave saved/ordered meals outside their scope.** Vegan/Vegetarian filters apply to curated recipes only. A saved chicken meal can remain visible in the same filtered screen. This must be clearly separated or consistently classified; no allergy safety is claimed. | Source review; `app/page.tsx:945`, `:951` |
| H13 | P2 | **Weight ranges end at the last weigh-in, not today.** January weigh-ins remain in September's 1W view. If deliberate, label it “week ending at last weigh-in”; otherwise filter against today. The inclusive cutoff also spans an extra boundary day. | Range-expression probe; `app/page.tsx:299` |
| H14 | P2 | **Progress judgments lack target/completeness context.** Today labels defaults placeholders; History/Trends score them as personal targets. Changing targets re-scores old days. A single snack can represent a whole logged day; no “day complete” distinction or target history exists. | Source review; `app/page.tsx:452`, `:2450` |
| H15 | P2 | **Dialog and phone-accessibility gaps remain.** There is no focus trap, Escape-close or focus restoration. Logger search lacks an explicit label. A later meal-remove grid rule overwrites the intended 44 px phone column with 28 px. Phone surfaces were browsed, but computed hit testing could not be obtained from this inspector; the size finding is source-level. | CSS/JS review; `app/page.tsx:1627`, `:1630`; `app/globals.css:836`, `:881` |

### Screenshot: piece count incorrectly treated as grams

The action was inspected but **not logged**. This is disposable synthetic-profile evidence, not a household diary.

![Six-piece egg shortcut fills six grams](egg-pack-basis.png)

### Larger health-workflow gaps

Nourish is a calorie/macro diary and recipe library, not yet a complete health-coaching app. These are product decisions, not permission to build every conceivable feature:

- The persistent “Today's draft” is an ID list, without dated plans, planned quantities, meal slots, target comparison or a plan-to-actual logging transition. It stays “today's” across days (`app/page.tsx:780`, `:2191`).
- There is no guided goal/target-source workflow, dietary/allergy constraint setup, or reviewed condition-specific support. Medical/micronutrient scope is explicitly deferred in SPEC.
- There is no selective trainer report, read-only shared diary, private friend account or limited target-edit role.
- Food purchases remain household-global. “Ordered” Items filtering does not represent every imported purchased product; exact matches and Reference matches require different visible expectations.
- Weight and intake are not integrated into a smoothed progress review. No body-outcome prediction or health benefit is validated here.

## Architecture/test assessment

The lead-review workflow changed this audit by requiring failure probes and mixed-state checks beyond the green happy-path suite. Concrete failures appeared in sync/refetch ordering, collision identity, aggregation provenance, silent capacity loss, external deletions and comments that promise stronger behaviour than code provides.

`app/page.tsx` is 2,482 lines; `app/local-nutrition-state.ts` is 1,041. Legacy paths lack a sunset. Stable log IDs and guarded profile switching are useful foundations, but file size and dispersed state ownership make a single monolithic repair risky. Do not combine a broad refactor with the first data-safety corrections.

Reproductions used synthetic inputs and no guessed nutrition. The four health probes were rerun using:

```sh
TSX_DISABLE_CACHE=1 node --import /Users/kanwar/Code/Nourish/node_modules/tsx/dist/loader.mjs /private/tmp/nourish-audit-repro.mjs
```

That temporary probe exits 0 when the **reported failures reproduce**, not when Nourish is correct. The report retains the scenario/expected/observed detail even if the temporary directory is later cleaned.

No cross-project lesson was promoted from a single audit. Relevant existing principles: TEST-01/02/07/11/12, EDGE-03/05 and ARCH-04/11. Project-specific findings remain in this report with current priorities linked from SPEC.

## Recommended repair sequence and acceptance gates

1. **Protect the diary first:** delayed pull, correction ordering, reset intent, weigh-in restore, parse/timeouts, truthful acknowledgment and capacity warnings. Each defect needs a permanent regression that fails current behaviour before repair. Drive delayed sync in a mounted browser with two isolated clients.
2. **Repair intake and plan reliability:** remove invalid egg shortcuts until evidence establishes mass, recheck its panel basis, preserve uncertainty in meal totals, support snapshot editing, respect small/fractional amounts, restore saved meal planning and make historical navigation/edit/backfill work.
3. **Make review truthful:** calendar-based windows, target/default/completeness context, explicit recipe serving and filter scope. Test sparse dates and partial days.
4. **Define sharing before granting access:** recommend private ownership for friends and explicit read-only trainer access, optionally separately allowed target editing. Household-only trust is a different acceptable scope, but must be understood explicitly. Authentication was previously parked; changing this is new design/security scope, not an audit side effect.
5. **Recovery and usability:** atomic photo replacement/namespacing/deletion, person-aware exports, same-day additive restore, encrypted independent backup with a restore drill, focus/phone hit tests. Cover real iOS/Android devices and insecure HTTP limitations.
6. **Release only after all blockers pass:** rerun full tests/lint, perform failure injection, obtain release approval, use `npm run release` on the Mac Mini, then repeat live browser acceptance. A passing local build cannot certify an older frozen production snapshot.

**Observable done:** no lost or reversed edits across two devices; no false saved status; correct units and serving math; past records reachable/correctable; uncertainty survives grouping; recent views use calendar dates; a trainer cannot mutate unrelated records; a friend cannot access another person's data; independent recovery recreates diary plus photos; phone and keyboard flows work on the actual deployed build.
