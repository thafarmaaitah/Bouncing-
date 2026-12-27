# Sky Rush Adventure — RC10 continuous thumb review

27 December 2026. **Review candidate; physical iPad comfort has not been accepted.**

## Play and compare

- [RC10 game](https://thafarmaaitah.github.io/Bouncing-/review/v29-rc10/index.html).
- [Preserved RC9](https://thafarmaaitah.github.io/Bouncing-/review/v29-rc9/index.html).
- Baseline/public RC9: `f5e01762bb786e3ff21db856767a6756249bdfaa`.
- Tested RC10 candidate: `f6effa00820342b7f312d84e582f2ea485a4170c`.
- Publication: `42823c7167a8562ccb4859d41aae716d8c69a40b`.

The user reported that RC9 still did not feel comfortable. This change addresses a concrete interaction gap found in that version; it does not infer the user's exact hand position, browser latency or physical-device experience.

## Confirmed interaction gap

An RC9 gesture beginning on a real arrow button remained tied to that initial direction until the finger lifted. Moving the same finger right, left or back to the centre did not steer or stop it. Earlier tests of dragging began in the centre and did not cover this transition. The visual thumb remained centred, and the original button stayed highlighted.

The browser comparison reproduced this in all four baseline cases in each engine. For a gesture starting on forward, RC9 still emitted only `forward` at the diagonal, right, centre and left sample positions.

## What RC10 changes

1. A direct arrow press still immediately selects its labelled direction and preserves the previous short-tap repair.
2. Motion below 8 CSS pixels stays with the initial button direction to tolerate finger jitter. At 8 pixels or more, that same finger uses the existing spatial steering calculation without lifting.
3. The user can move through forward, diagonal, right, centre and left in one contact. Returning to the centre clears both held and unconsumed movement.
4. The thumb follows the current contact, and the arrows highlight the current directions. The thumb is drawn above the buttons while remaining transparent to hit testing.
5. Separate contacts, Jump, Dash, Pause, cancellation and keyboard input retain their existing ownership rules.

Movement speed, diagonal normalization, jumping, dash launch behavior, simulation timing and the interruption guard are unchanged. Button sizes and placement are unchanged. This is a continuous-steering repair, not a claim that the existing layout now fits every hand or device.

## Preservation

The public commit adds exactly **17 tested application blobs** under `review/v29-rc10/`. All **154 pre-existing tracked files** remain byte-identical, including RC9, RC8, V28 and the original landing pages.

Both complete stage JavaScript files match RC9 after version identity normalization. The character loader, scene/course construction, Lava Rush, Storm Circuit, Practice, Time Challenge, guide and results logic are therefore preserved. No new levels or private model files were added. The private V4.1 file was not loaded for these tests; the existing marker was used.

## Executed candidate tests

[Workflow run 52086192153](https://github.com/thafarmaaitah/Bouncing-/actions/runs/52086192153), Playwright 1.56.1 in the official Noble container:

| Engine | RC9 baseline cases | RC10 candidate cases | Input |
|---|---:|---:|---|
| Chromium 141.0.7390.37 | 4 passed; direction lock observed in all 4 | 4 passed, 0 failed | Native trusted CDP touch events |
| WebKit 26.0 | 4 passed; direction lock observed in all 4 | 4 passed, 0 failed | Synthetic PointerEvents for held/multiple contacts |

Each engine covered both stages at **390 × 844** and **1024 × 650**. The eight passing cases per engine include four baseline observations; they are not eight RC10 cases.

The actual engine and WebGL renderer booted before controlled-clock testing. The initial held press used normal elapsed time. Later input checks used a read-only game snapshot appended only by the local HTTP test server; no player coordinates or game state were set by the harness. Published source contains no observer.

The RC10 cases verified actual player displacement and current visual feedback for the continuous arrow-origin gesture. They also verified small-jitter tolerance; neutral cancellation before the next simulation update; direct holds and quick taps; steering while a second finger operates Jump/Dash/Pause; Resume followed by a fresh steering gesture; two independent direction contacts; outside release; cancellation; keyboard coexistence; and Enter/Space activation without Jump.

All source hashes stayed unchanged during execution. No page errors or failed requests were recorded. WebKit's multi-contact input here is synthetic and is not a physical Safari/iPad test.

## Published link verification

[Public verification run 52086736650](https://github.com/thafarmaaitah/Bouncing-/actions/runs/52086736650) completed successfully on the real HTTPS game link:

| Public engine | Executed sessions | Result |
|---|---|---|
| WebKit 26.0 | Lava and Storm at 390 × 844 and 1024 × 650 | 4 passed, 0 failed |
| Chromium 141.0.7390.37 | Lava at 390 × 844 and 1024 × 650 | 2 passed, 0 failed |

Both jobs checked **28 unique public file paths**, including all 17 RC10 application files and 11 preserved shared/landing files. Every response was HTTP 200 and byte-identical to the checkout.

These sessions used normal wall time and unmodified public application responses, with no game hooks, controlled clock or direct game-state writes. Native single taps advanced route progress and exercised Jump, Dash, Pause, Resume, parent-information pause and End session. All six complete sessions passed with no recorded page/request errors.

Chromium additionally sent one native held contact through **forward arrow → right → centre → release** on the public page. The current arrow highlights and thumb moved to the new direction and returned to neutral; forward route progress advanced. This public check observes DOM feedback/progress, while actual world-coordinate assertions for each direction are in the separate candidate harness. A planned ordinary UI Restart after the successful glide prepared the later action tests; failed gestures would not reach that restart.

WebKit's public tests used native single taps only. Held and multi-contact WebKit coverage remains synthetic in the candidate harness. No physical iPad was used.

The earlier interruption did not occur in these six attempts. The unchanged interruption guard and limited sample mean the separate historical stability finding is not declared fixed.

Both Pages deployment workflows succeeded for `42823c7167a8562ccb4859d41aae716d8c69a40b`; [deployment 52086588429](https://github.com/thafarmaaitah/Bouncing-/actions/runs/52086588429) is retained.


## Evidence

- [17-file SHA-256 manifest](rc10-application-sha256.json).
- [Focused source comparison](rc10-control-comparison.diff). Version labels and HTML tag line breaks are normalized for readability. This is not a patch to apply over RC9.
- [Chromium raw observations](rc10-evidence/chromium-glide.json).
- [WebKit raw observations](rc10-evidence/webkit-glide.json).
- [Exact executed comparison harness](rc10-evidence/executed-glide-harness.cjs).
- [Public WebKit raw results](rc10-evidence/public-webkit.json).
- [Public Chromium raw results](rc10-evidence/public-chromium.json).
- [Exact executed public verifier](rc10-evidence/executed-public-verifier.cjs).

The retained comparison harness is the exact committed version copied from both matching execution artifacts.

| Downloaded artifact | ZIP SHA-256 |
|---|---|
| Chromium 17966269163 | `f8425386415a1969390e54ce27e750a3dd7e870cc2cca5246f86e44bcbba67bf` |
| WebKit 17966628132 | `e3deb244a30d49c6f9bf27e7daa18199f647e22aca6324b5544e55df12646334` |
| Public WebKit 17967350379 | `e262ed6b0f0906fb65ec10207444cbec7018193e81a291f3e5a25ae86880f3f5` |
| Public Chromium 17966113852 | `5420c4f6a1f7b9424b77b3c4d365c95ceed8fd6657a86747dfe5f33d6841bba0` |

Raw results and executed code are retained in this review branch, beyond the workflow artifacts' 90-day retention period.

## Remaining limits and one device check

Physical iPad comfort, real touch latency, native simultaneous WebKit delivery, the private V4.1 model's present appearance/performance, a full low-FPS matrix, complete route playthroughs and child enjoyment were not tested in this change. The legacy TouchEvents path and unexpected capture revocation were not separately exercised. Source preservation is not equivalent to rerunning every guide/result/model-session flow.

The earlier RC9 public Start/Resume interruption remains a separate open finding: five of seven complete public attempts passed; one failure entered the unchanged 0.75-second interruption guard, while the first failure's precise trigger was not captured. Its underlying cause was not established. [Preserved RC9 evidence](https://github.com/thafarmaaitah/Bouncing-/blob/e00e496043b2a4edf7dafecba9947db64ef73d31/verification/rc9-arrow-fix-20261227.md). This RC10 control repair does not claim to fix that behavior.

One short physical test: start RC10 on the iPad, keep one finger down on the forward arrow, slide to the right and then into the centre without lifting, and confirm that the character changes direction and stops. During the same attempt, use the other finger for Jump, then Pause/Resume and try steering again. Report whether movement follows the thumb comfortably and whether Resume reopens automatically. The original private V4.1 file can be selected locally from the Start/Pause menu.

## Return to the previous version

Use the preserved [RC9 link](https://thafarmaaitah.github.io/Bouncing-/review/v29-rc9/index.html). No migration, source replacement or deletion is needed. RC9 retains its known arrow-origin direction lock. This release remains a review candidate until the user's device experience confirms acceptable control.
