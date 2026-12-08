# Sale-based land budget

The owner requested a land budget of 15–20% of the finished home's gross sale value, with 20% as the maximum. The primary gold box now follows that rule in Quick Look, Full Underwrite and All-in Budget.

## Calculation

- Finished sale value = heated square footage × sale price per sqft.
- Low end of target range = finished sale value × 15%.
- Maximum lot price = finished sale value × 20%.
- A lot below 15% is allowed; the range does not impose a minimum purchase price.

For 2,525 sqft at $300/sqft, the finished sale is $757,500. The lot target range is **$113,625–$151,500**, with **$151,500 maximum**. The entered $100,000 lot is 13.2013% of sale and fits under the cap.

The percentage slider starts at 20% and allows comparisons from 0–50% in 0.5-point steps. The main dollar amount updates while dragging, with the selected percentage in its heading. At 15%, the example shows $113,625; at 17.5%, $132,563 (rounded from $132,562.50); at 20%, $151,500; at 30%, $227,250; at 40%, $303,000; and at 50%, $378,750. The 15–20% reference range remains visible, and comparisons above 20% show how much they exceed the guideline maximum. Keyboard arrows change the slider by half a point; Home and End choose 0% and 50%.

The selection is shared across Quick Look, Full Underwrite and All-in Budget. It is retained in autosave, saved deals, JSON exports/imports and copied summaries. Reset and older deals without a selection start at 20%. Invalid stored selections use 20%; valid values are bounded to 0–50% and rounded to half-point steps. The slider does not edit the actual lot price, profit target, project profit, loan, GC estimate or offer letter.

This is the owner's allocation rule. It is independent of project expenses, financing, selling costs and profit targets. Changing those assumptions cannot change the sale-based cap. Changing square footage or sale price does. A missing/zero sale price displays an input prompt instead of a usable cap.

## Profit stays based on the entered deal

The optional profit-based lot ceiling and annual cash-return ceiling panels have been removed at the owner's request. Their controls and copied-summary text are also removed. The 0–50% land slider remains the lot-budget comparison in all three modes.

Project profit still uses the actual entered costs and sale value. The owner's $185/sqft all-in project budget produces $244,925 profit after 6% selling costs. Quick Look and Full Underwrite still calculate cash needed and annualized cash return from their detailed funding schedules. Full Underwrite's target net margin still controls the actual deal verdict and sensitivity colors.

The tutorial and screenshots show the land slider without the removed panels. Earlier release notes below describe the UI as it existed at those releases.

## Verification

Engine checks cover the independent formula, decimals, zero sale, normalized boundaries and unchanged profit math. DOM checks cover all three modes, target independence, recalculation, copied summaries, and LOI thresholds. The isolated Chrome runner checks responsive layouts, persistence, export/import, linked tools and the reported example without submitting external POST requests. Evidence is recorded separately in `audit-evidence/land-guide-local.json` and, after release, `audit-evidence/land-guide-live.json`.

## Release verification — December 8, 2026

[PR #8](https://github.com/richesmain-prog/mainmath/pull/8) merged as `639b317b82e3e3caf596a5c819495aaa72f15f03`. The [Pages deployment](https://github.com/richesmain-prog/mainmath/actions/runs/48155109147) and regression checks succeeded. Live Chrome confirmed HTML SHA-256 `6cfd76b064d7e5257dddc3da11b0219f6aa899ef7f1ca48f824e4f1e0b1dfc4e` matches the tested source. Both updated tutorial images also match the published files.

124 automated test groups and the 63-field workflow check passed. Live Chrome passed the land/profit scenarios, target independence, zero-sale handling, saving/reload, actual JSON download/import, copied summaries, GC/lender guards and unchanged LOI amounts. No browser errors, external POST requests or horizontal overflow at 375/768/1440 widths. Mobile and desktop screenshots were manually inspected.

Independent review found the stale LOI 12% commentary, which was fixed and covered across all three modes before publication. GitHub regression checks passed before merge; the security reviewer also passed. Advisory approval/Bugbot checks remained pending at verification. No required branch checks were bypassed.

## Slider release verification — December 8, 2026

[PR #9](https://github.com/richesmain-prog/mainmath/pull/9) added the percentage slider and merged as `07cb13f71f803c655537630cccdcb8182a3e0369`. The [Pages deployment](https://github.com/richesmain-prog/mainmath/actions/runs/48156886156) succeeded. Live HTML matches source SHA-256 `94635867a2f7a3e0aadc404cce90ac13f62f944d2a925f2efd4f1ed89a631ae6`; both published tutorial images match the verified local files.

131 automated test groups and the 63-field workflow check passed locally and in GitHub CI. Independent code review found no blockers. Native Chrome verified keyboard arrows/Home/End, dragging before mouse release, 0/15/17.5/20% prices, mode synchronization, reload, saved deals, actual JSON export/import and copied summaries. Actual purchase price and profit stayed unchanged. No page errors, external POST requests or overflow at 375/768/1440 widths. New mobile and desktop screenshots were manually inspected; no automated visual-baseline comparison was performed.

The dedicated runner is `audit-evidence/land-slider-browser.cjs`; local and production results are in `land-slider-local.json` and `land-slider-live.json`. The security reviewer passed; advisory approval/Bugbot checks remained pending at verification. No required checks were bypassed.

## Extended 40% range — December 8, 2026

[PR #10](https://github.com/richesmain-prog/mainmath/pull/10) extends the comparison slider to 40%, retaining the 20% default and guideline. Merge `a6937dde668466bbae3aa5103ba0cd49d15a35b6` was published by the successful [Pages deployment](https://github.com/richesmain-prog/mainmath/actions/runs/48158509087). All PR checks passed, including regression, approval, Bugbot and security checks.

131 automated groups and the 63-field workflow check pass. Live Chrome confirmed 30% = $227,250 and 40% = $303,000, keyboard endpoints, dragging, cross-mode synchronization, saving/reload, actual JSON export/import, copied summaries and unchanged entered price/profit. No page errors, external POSTs or overflow at 375/768/1440. Live and source HTML match SHA-256 `bd789122f41fedd35c45dd211bd56a49ffe8c5e691ac521c54da8e4f1f768ff3`. Evidence is preserved separately in `audit-evidence/land-slider-40-local.json` and `audit-evidence/land-slider-40-live.json`.

## Extended 50% range — December 8, 2026

[PR #11](https://github.com/richesmain-prog/mainmath/pull/11) raises the slider maximum to 50%, retaining half-point steps and the 20% default. Merge `a05f16430f065138357fcd661c9ea2734699fca1` was published by the successful [Pages deployment](https://github.com/richesmain-prog/mainmath/actions/runs/48159181308). All 131 test groups and the 63-field workflow check pass; GitHub regression checks passed. Advisory approval, Bugbot and security checks were still pending at live verification; no required checks were bypassed.

Live Chrome verified 50% = $378,750, keyboard limits, dragging, selections above 40% retained across modes/save/reload/JSON export/import, copied summaries, and unchanged entered purchase price/profit. No page errors, external POSTs or overflow at 375/768/1440. Live/source HTML matches SHA-256 `9a25b50878bc7c8c5558e015b77001e01fe33331883e2f3c4ba42ad56f0463d9`. Evidence: `audit-evidence/land-slider-50-local.json` and `audit-evidence/land-slider-50-live.json`.


## Removed optional ceiling panels — December 8, 2026

[PR #12](https://github.com/richesmain-prog/mainmath/pull/12) removes the profit-based lot ceiling, its annual-return subsection, their controls, hypothetical free-land warnings and copied-summary text. Merge `3c7bde8111998e30e1898c35855800dedb943605` was published by the successful [Pages deployment](https://github.com/richesmain-prog/mainmath/actions/runs/48161682444). The 0–50% land slider, actual project profit/cash-return calculations, Full Underwrite margin goal, saved-deal compatibility and engine APIs remain intact. Tutorial instructions and both gold-panel screenshots now show the simplified UI.

All 131 automated test groups and the 60-field workflow check pass locally and in GitHub CI. Independent source review found no blockers. Live Chrome passed all three browser audits: removed sections/controls and copied ceiling text are absent; slider keyboard/dragging, budget arithmetic, GC/lender/LOI, save/reload and actual JSON download/import work. No browser errors, external POSTs or overflow at 375/768/1440 widths. Mobile/desktop screenshots were manually inspected; no automated visual-baseline comparison was performed.

Live/source HTML matches SHA-256 `0c9738ee771ad589a6fe5f18cca5e2b50c4e8916f7e93b67f04fc501a36f76da`; both published tutorial images match local bytes at 1074 × 624. Evidence is preserved in `audit-evidence/profit-ceiling-removed-live.json`, `profit-ceiling-removed-budget-live.json` and `profit-ceiling-removed-workflows-live.json`, with matching `-local.json` records. Regression, approval and Bugbot checks passed; the advisory security check was still pending at verification. No required checks were bypassed.
