# Sky Rush Adventure — RC8 on-screen controls review

26 December 2026, Asia/Dubai. Requested change: place movement and jump controls over the game scene, following the interaction arrangement in the user's reference image. This is a separate review build; physical-device and child acceptance remain open.

## Application and scope

- Preserved RC7/main baseline: `8000be541227e1c0d568526588ef1d14ed774cff`.
- Frozen RC8 application first saved in review commit: `39b883ca1b1f6ddb979606bdc7007fbfe7041adf`.
- Application contains 17 files under `review/v29-rc8/`; test-only corrections do not change those application bytes.
- New movement circle with four directional indicators at the lower left; large round Jump at the lower right; Dash directly above Jump. Releasing the movement finger clears its direction source.
- Controls are descendants of the game canvas container. The stage iframe and canvas occupy the full browser viewport. Parent information and End session remain accessible as compact top-right overlays; Pause remains top-left.
- Character selection, mode, Restart, checkpoint retry and import status remain available in the scrollable Start/Pause screen.
- The circle adds a separate direction source to the existing input aggregator. Existing speeds, jump, Dash and diagonal normalization are retained.
- No new level, character asset, music, account, chat, payment or analytics code was added.

Public review URL: https://thafarmaaitah.github.io/Bouncing-/review/v29-rc8/index.html

## Preservation

The hosted source check hashed all 120 tracked baseline files against the pinned Git tree: no changed or missing baseline files. The new application is additive. Old versions and the original homepages retain their bytes.

Independent source comparison found the following unchanged: both scene/course blocks; complete approved-character loader; local GLB validation; guide logic; physical movement, jump, Dash and fixed 1/60-second simulation; and progress eligibility. Version-specific storage keys and the session message channel change from RC7 to RC8. The session shell additionally toggles the full-screen layout class.

The full model-loader source block SHA-256 is `1a4ad94717bad0d13d06a5b268bf7cb371414c7393aa115b84e697ad15a75c87`. This is a source-preservation observation, not a new verification of original V4.1 model bytes or appearance. No original private GLB was loaded or published in this work.

Review materials:

- `rc8-screen-controls-comparison.diff`: readable comparison from each RC7 source file to RC8; not instructions to overwrite an older release.
- `rc8-application-sha256.json`: exact 17-file application manifest.
- `rc8-evidence/`: raw JSON outcomes and exact executed test programs, retained in Git so that artifact expiry does not remove the textual evidence.

## Executed browser environment

Official `mcr.microsoft.com/playwright:v1.56.1-noble` container with Playwright 1.56.1 on GitHub-hosted Linux runners. Chromium 141.0.7390.37 and WebKit 26.0 actually booted WebGL and ran the game.

Viewports were 390×844, 844×390, 768×1024 and 1024×650, for both stages. These are emulated browser dimensions, not physical phone/iPad models.

The focused input runner appends a read-only observer to local module responses. Production files contain no test API. A controlled Playwright clock is installed only after actual engine boot, to isolate short input sequences on the initial platform. This is not a hardware performance benchmark. Chromium simultaneous contacts use native CDP touch input; WebKit uses explicitly synthetic DOM PointerEvents for simultaneous contacts. Native simultaneous WebKit touch and capture are not established.

## Attempts and results

1. Run `51932276549`, source `39b883c`: runner setup stopped at the Git ownership check before driver installation or browser execution. It is not a gameplay failure or pass. The read-only Git invocation was scoped to the fresh checkout and full history was fetched. Application bytes were unchanged.

2. Run `51932398642`, source `5bea79aa6ba70096c56543b67fe47d546a4e933e`:
   - WebKit: **9 passed, 0 failed** — eight stage/viewport scenarios plus one synthetic-character session.
   - Chromium: **1 passed, 8 failed** at a shared capture-loss assertion. The preceding layout, combined Jump/Dash, secondary Pause/Resume, ownership/deadzone, keyboard-release and cancel checks passed before each stop. The separate synthetic-character session passed. The Lava phone-landscape case also passed a native touch-pan check of the scrollable Start/Pause menu.
   - The original failed outcomes are retained and are not relabeled a clean full-suite pass.

3. Run `51932813590`, source `90a1e6a3426d0370bfddde99bf41e4a910cdb1da`:
   - Targeted Chromium capture/resize only: **7 passed, 1 failed**.
   - All eight capture probes passed with explicit event evidence. After capture release, the original same-coordinate move produced no capture-loss event and left the direction held. A distinct nearby move delivered a trusted `lostpointercapture` for the active ID, and the direction set cleared. This establishes that the original probe checked before event delivery. No application patch was needed.
   - The remaining Storm 1024×650 resize assertion sampled while the drawing buffer was still 1024×650 after a request for 650×1024. The original failure is retained; a single targeted check records native child resize delivery before evaluating the same cleared-input condition.

4. Run `51933198010`, source `af0cd25e0275014606a6f782ceb2142d31909f75`:
   - Only the pending Storm 1024×650 resize case ran: **1 passed, 0 failed**.
   - The read-only trace recorded a trusted child resize to 650×1024, an actual 650×1024 drawing buffer, cleared movement, and correctly positioned controls. In this follow-up the event had arrived by the original 100ms sample. The earlier run did not trace resize events, so its exact event timing cannot be reconstructed. The original failure and its old-size canvas snapshot remain available; no application defect was established and no application code was changed.

Final coverage is complete across these separate attempts; it is not a new clean 9/9 Chromium full-suite run. All eight Chromium capture probes passed in the second browser attempt, and both tablet resize cases now have passing evidence. Passed WebKit/input/session paths were not repeated to hide earlier failures.

The checks establish full-viewport layout, visible hit targets inside the canvas, stick movement with Jump and Dash, secondary-finger Pause, frozen position/time, clean Resume, input ownership/release/cancellation, native Chromium capture loss and the stated viewport-resize behavior. A synthetic three-vertex GLB demonstrated selection once, Lava → stage chooser → Storm continuity, Restart retention, and release at End session. It was not V4.1 and did not test the finish-panel Next route.

## Public website verification

Published application commit: `a068bf8515ce1c6db9788ded5423acae69fea217`. The publication tree adds exactly the frozen 17 RC8 application files, and changes/deletes none of the 120 pre-existing files. Pages deployment run `51933410133` succeeded.

Run `51933498177` used WebKit 26.0 against the actual public HTTPS hub, with no module interception, test API, fixtures, controlled clock or model upload:

- **26/26 HTTP and byte checks passed:** all 17 RC8 application files, five shared engine/style dependencies and four preserved homepages.
- **4/4 public sessions passed:** both stages at 390×844 and 1024×650.
- The canvas/iframe filled the viewport; movement, Jump, Dash and Pause were visible, hit-testable and inside the canvas. Native single taps started the game, jumped, entered Dash cooldown, paused, resumed, opened parent information with the game paused, and ended the session.
- Displayed game time froze during Pause/parent information and advanced after explicit Resume. No page/HTTP/request errors were recorded. Observed requests were same-origin GETs.
- The public tablet screenshot was visually inspected. Earlier phone/tablet screenshots from the focused WebKit suite were also inspected.

These public sessions verify startup, layout and the listed controls, not complete route playthroughs or simultaneous native WebKit input.

## Evidence references

- Initial full browser run: https://github.com/thafarmaaitah/Bouncing-/actions/runs/51932398642
- Initial Chromium artifact: https://github.com/thafarmaaitah/Bouncing-/actions/runs/51932398642/artifacts/17906107383 — ZIP SHA-256 `3af523c8145351a6e81ca734d1c29441596b8dd73786351bd54a9c940f93d4a5`.
- Initial WebKit artifact: https://github.com/thafarmaaitah/Bouncing-/actions/runs/51932398642/artifacts/17905946768 — ZIP SHA-256 `00eb35bef30cc46232befa8cd9182b24a038c7ad7ea7067c66a73c2af08c6408`.
- Capture/resize follow-up: https://github.com/thafarmaaitah/Bouncing-/actions/runs/51932813590/artifacts/17905564116 — ZIP SHA-256 `ca0c3919d8cefafe80c753a31dc006d0b6b80eb9c3d6471c2d65b53cba8eb2aa`.

- Single Storm resize follow-up: https://github.com/thafarmaaitah/Bouncing-/actions/runs/51933198010/artifacts/17905942437 — ZIP SHA-256 `541231ff35a2a804ee701c8b96341f9cc7e5b2d5e77424b745f423f2b73a0179`.

- Public WebKit verification: https://github.com/thafarmaaitah/Bouncing-/actions/runs/51933498177/artifacts/17906053709 — ZIP SHA-256 `848b8a70a73f9e964327fb0023afa731243fd23b8e3df0e4e1a150abfeff6dcf`.

Artifacts have 90-day retention. The report, source comparison, application hashes and raw JSON in this review branch remain the durable textual record.

## Limits and one owner check

Not executed here: physical iPad/iPhone Safari; native simultaneous WebKit multi-touch; original V4.1 appearance/performance; thermal/battery/long-session checks; child enjoyment; complete RC8 route playthroughs or new low-FPS matrices. The unchanged physics and guide source are preservation evidence, not substitutes for those tests. No final device acceptance is claimed.

Open the RC8 hub in Safari on the actual iPad, choose Lava and select the original V4.1 file locally. Move a finger around the left circle while tapping Jump/Dash with the other hand, then tap Pause with the second finger, lift both fingers and Resume. Rotate once and check that controls remain inside the scene and movement stops until a new gesture. Report whether the placement is comfortable and the first failed step, if any. The original file remains private and is not needed on GitHub.

## Return to the previous version

Open https://thafarmaaitah.github.io/Bouncing-/review/v29-rc7/index.html to return immediately to RC7. No rollback of shared files is necessary. RC8 uses separate progress/best-time keys and does not delete older records. The local character remains a per-tab in-memory selection, so choose it again after opening a fresh version or reloading the hub.
