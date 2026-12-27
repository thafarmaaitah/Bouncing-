# Sky Rush Adventure — RC9 arrow-control repair

Review date: 27 December 2026. Status: **Separate public review candidate. Arrow-control regressions pass; public Start/Resume stability and physical iPad acceptance remain open.**

## Direct links and source identity

- Review game: https://thafarmaaitah.github.io/Bouncing-/review/v29-rc9/index.html
- Previous RC8: https://thafarmaaitah.github.io/Bouncing-/review/v29-rc8/index.html
- Candidate source: `f9c40622a28108c789504985b38970817e283e8f`.
- Publication commit: `f5e01762bb786e3ff21db856767a6756249bdfaa`.
- Baseline main/RC8 commit: `a068bf8515ce1c6db9788ded5423acae69fea217`.

The publication contains exactly the **17 application blobs tested in the candidate**. It adds `review/v29-rc9/` and preserves all **137 previously tracked files** byte for byte, including RC8, V28, the shared engine assets and original homepages. The main landing page does not redirect to this candidate.

## Reported problem and reproduced defect

The user reported that the arrows did not work. The exact duration of the press and current device/browser were not confirmed in this turn. The previous RC8 screen showed arrow glyphs on a drag circle; the original direction buttons were hidden. Direct presses at the glyph coordinates did reach the circle's input handler.

The comparison reproduced a specific defect: when a press and release both occurred before the next simulation update, RC8 cleared the direction before movement could use it. In each engine, all **16 short directional taps** across the four baseline cases produced zero displacement. The corresponding RC9 taps each produced one fixed simulation step, approximately **0.108333 world units**, and then stopped.

RC8's direct sustained arrow presses also passed these browser tests. This evidence establishes dropped short taps; it does **not** prove the cause of every possible sustained-touch failure on the user's iPad.

## Repair

- The four visible arrows are real labelled buttons in the lower-left game overlay. The measured hit targets were approximately **58.7 × 58.7 CSS pixels** at 390 × 844 and **78.7 × 78.7** at 1024 × 650.
- The centre still supports dragging and diagonal movement. Returning to the neutral area clears that gesture's pending direction.
- Each active contact owns its direction independently. Releasing a second arrow or an action finger does not release the first movement contact.
- An otherwise unconsumed short press is retained for **one fixed simulation update**. The existing simulation reads it, then `touchStick.step()` consumes it. There is no delayed timer or minimum-duration movement that keeps a held direction active after release.
- Cancellation, Pause and reset clear pending input. Normal touch-generated clicks do not produce duplicate steps. Focused arrow buttons support Enter/Space without triggering Jump.

The character loader and both full simulation bodies match RC8 after version-label normalization. Scene/course construction, Lava Rush, Storm Circuit, Practice, Time Challenge, guide rules and result separation are preserved. No new levels, private model file, external service or music were added.

## Executed browser comparison

[GitHub Actions run 52078266786](https://github.com/thafarmaaitah/Bouncing-/actions/runs/52078266786) used Playwright 1.56.1 in its official Noble container.

| Engine | RC8 comparison cases | RC9 candidate cases | Input used |
|---|---:|---:|---|
| Chromium 141.0.7390.37 | 4 passed, with lost short taps observed | 4 passed, 0 failed | Native trusted Chromium CDP touch sequences |
| WebKit 26.0 | 4 passed, with lost short taps observed | 4 passed, 0 failed | Synthetic DOM PointerEvents for held/multiple contacts; real browser/WebGL execution |

Each engine covered Lava Rush and Storm Circuit at **390 × 844** and **1024 × 650**. This is four candidate scenarios per engine, not eight candidate scenarios. The four RC8 cases are deliberate baseline observations and are not acceptance of the old defect.

The actual renderer and game booted before clock isolation. The first direct hold used normal elapsed time. Later cases used a controlled clock and a **read-only** snapshot appended by the local test server; no player coordinates or game state were set by the harness. That observer is absent from the published application.

All four candidate cases in each engine passed:

1. All four direct arrow holds move the player in the correct direction; releasing a consumed hold stops horizontal movement.
2. All four short between-frame taps move once, then stop without drift.
3. Centre drag, diagonal movement and centre deadzone.
4. Independent ownership of two direction contacts.
5. Short tap followed by Pause before the next update: no pending movement reappears on Resume.
6. Movement with second-finger Jump and Dash.
7. Second-finger Pause, frozen position/time and Resume without unintended movement.
8. Release outside the control and cancellation of an unconsumed press.
9. Keyboard release preserves an independently held touch; Enter/Space activate a focused arrow without jumping.

No page errors or failed requests were recorded. All candidate source hashes remained unchanged during the tests. Chromium pointer event traces were trusted; the WebKit multi-contact sequences were explicitly synthetic.

## Published HTTPS verification

The same application bytes were checked on the real public HTTPS URL, with normal elapsed time and native single-touch WebKit taps. No application hooks, response interception, controlled clock, model injection or player-state writes were used.

| Public run | File checks | Complete sessions | Observed limit |
|---|---:|---:|---|
| [52078747833 — initial](https://github.com/thafarmaaitah/Bouncing-/actions/runs/52078747833) | 27/27 passed | 3/4 passed | Lava 390 × 844 accepted Start, then showed Resume before the first timer advance. This case did not reach the arrow test. |
| [52079121079 — targeted follow-up](https://github.com/thafarmaaitah/Bouncing-/actions/runs/52079121079) | 27/27 passed | 2/3 passed | Three fresh WebKit browsers repeated only Lava 390 × 844. One passed the arrow, Jump and Pause checks, then paused again after Resume. |

**The native forward-arrow tap advanced visible route progress in all six public sessions that reached that check**, from 0 to 0.3 percent. The complete public journey passed in **five of seven attempts** across these two runs. These results must not be described as a clean 4/4 public acceptance.

In the follow-up failure, the read-only DOM snapshot recorded `Paused after an interruption. Tap Resume when you are ready.`, with the document visible and focused. This message identifies the existing long-frame pause branch (`MAX_FRAME = 0.75` seconds), which is unchanged from RC8. The source of the delayed frame was not established; no GPU or physical-device trace was collected. The initial run did not capture the pause message, so the first failure's exact trigger cannot be reconstructed from its screenshot alone.

The diagnostic follow-up preserved the 5-second timer assertion, used a fresh browser and context for every repeat, and did not automatically Resume or retry inside a failed case. It added read-only startup state snapshots; no production code changed and there was no rerun merely to obtain a green result.

**Open finding:** intermittent automatic pause during public WebKit Start/Resume prevents a final stability claim. The published link is retained as a review candidate. No speculative change to the existing interruption guard was made. Physical iPad confirmation is the next acceptance step; a repeated stop on that device needs a targeted follow-up before any new levels or features.

Both GitHub Pages deployment workflows completed successfully for publication commit `f5e01762bb786e3ff21db856767a6756249bdfaa`; [deployment run 52078608184](https://github.com/thafarmaaitah/Bouncing-/actions/runs/52078608184) is retained.


## Evidence retained in this branch

- [Application SHA-256 manifest](rc9-application-sha256.json).
- [RC8 → RC9 source comparison](rc9-arrow-comparison.diff). This is a review comparison, **not a patch to apply over RC8**. Deploy the separate RC9 directory.
- [Chromium raw observations](rc9-evidence/chromium-arrows.json).
- [WebKit raw observations](rc9-evidence/webkit-arrows.json).
- [Exact executed arrow harness](rc9-evidence/executed-arrow-harness.cjs).
- [Initial public verification, including the failure](rc9-evidence/public-initial.json).
- [Exact initial public verifier](rc9-evidence/executed-public-initial.cjs).
- [Targeted public startup follow-up, including the failure](rc9-evidence/public-startup-followup.json).
- [Exact follow-up public verifier](rc9-evidence/executed-public-followup.cjs).

Downloaded workflow artifact checksums:

| Artifact | SHA-256 of downloaded ZIP |
|---|---|
| Chromium, artifact 17962958966 | `996bef2db89a66a22807d84e43ef43700411152d2670999da986b185f428e163` |
| WebKit, artifact 17963182222 | `55c3360b462037b380a3da1abae113830eb38d0e3501b5e72a9074ee4d72839b` |
| Initial public check, artifact 17963262580 | `6df0ca6eb1b85ac062b1be6bebfb67c1f09ff4682ddabe9f29baf54c6ebfa5a1` |
| Public follow-up, artifact 17963372663 | `731f8b89700b06b87d8a1554a791b4c4fd901bf0f31b2bb5bf11ebf450fd50ea` |

The raw reports and executed harness are committed here so the essential evidence is not dependent on the 90-day workflow artifact retention period. Temporary signed artifact URLs are not used as review links.

## Limits and next acceptance step

**Not executed:** physical iPad/iPhone Safari, native held/multiple-contact WebKit delivery, the private V4.1 model's current appearance/performance, a complete low-frame-rate matrix, full route completion, and a new child-enjoyment assessment. This focused test also did not exercise the legacy TouchEvents fallback or unexpected pointer-capture revocation. Existing guide/results/model-session behavior is source-preserved; those full flows were not rerun here.

The private V4.1 file was not loaded or published. The tests used the existing course marker. Preserving its loader source does not replace a visual/performance check with the original file on the user's device.

One short device check: open the RC9 link on the iPad, start either existing stage, tap the forward arrow, then hold a direction while pressing Jump with a second finger; try Dash and Pause during movement, release both fingers, and Resume. Confirm that movement responds and does not remain stuck after release or Resume. The user can select the existing private V4.1 file locally from the Start/Pause menu for that same check.

## Rollback

Open the preserved [RC8 review link](https://thafarmaaitah.github.io/Bouncing-/review/v29-rc8/index.html) to return immediately. No migration, file deletion or edit to an earlier release is needed. If an earlier control layout is wanted, [RC7 remains available](https://thafarmaaitah.github.io/Bouncing-/review/v29-rc7/index.html). RC8 retains its known short-tap issue. RC9 remains a review candidate until the user's physical-device check confirms the reported failure is resolved.
