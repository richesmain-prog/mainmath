# All-in project budgets

The reported negative-profit case was a cost-scope mismatch, not an arithmetic error. Quick Look interpreted $185/sf as hard construction and added land, soft costs, contingency, permits, financing and carrying costs. The owner confirmed $185/sf already included all project costs except selling.

## Reproduction and corrected interpretation

For 2,525 heated sqft, a $300/sf sale, a $100,000 lot already included in the budget, and 6% selling costs:

| Item | All-in budget |
| --- | ---: |
| Sale | $757,500 |
| Entire project budget: 2,525 × $185 | $467,125 |
| Selling: 6% of sale | $45,450 |
| Total cost including selling | $512,575 |
| Project profit | $244,925 |
| Margin: profit / sale | 32.333333% |
| Break-even sale / sqft | $196.8085106 |

The original detailed scenario (six construction months, three sale months, Quick Look assumptions) remains −$8,040.22905. Its $720,090.22905 project cost excludes $45,450 of selling costs. Total cost is $765,540.22905. Detailed underwriting now shows total cost including selling and an explicit profit reconciliation.

## Behavior

- Choose **All-in Budget** when the quote includes land, construction, design, permits, contingency, financing and carrying costs. Selling is always entered separately.
- First use copies the entered construction $/sf into a separate budget input. Subsequent mode changes preserve both values, including an explicit zero.
- The entered land amount is already part of the budget, not another expense. Changing that allocation alone does not change the total project budget.
- Budget mode does not estimate cash needed, annualized cash IRR, partner distributions or a deal score from an unsplit total.
- GC and lender workflows require a detailed cost breakdown. Budget mode displays a clear handoff instead of generating contracts or loan estimates from an invented construction cost. LOI continues to use the actual entered land price and sale value.
- The primary land guide uses 15–20% of the finished sale value in every mode. For this example, the range is $113,625–$151,500 and the 20% maximum is $151,500. A price below 15% is allowed. This guide is independent of costs and profit targets; it does not change the entered land price or guarantee profit.
- The land percentage slider compares 0–50% in half-point steps, starting at 20%. It updates the displayed lot budget while keeping the 20% guideline visible, and labels comparisons above it. The selection persists with the deal; actual land, project costs and profit stay unchanged.
- The separate profit-based ceiling holds all nonland budget costs fixed. At a 10% margin target, this example's ceiling is $269,175. Use the lower of that ceiling and the $151,500 land cap. Recheck financing and other allowances before using a changed land price. This is not the detailed financing-aware solver.
- Saved deals, reload, JSON import/export and copied summaries retain the chosen interpretation. Loaded/imported deals open Spec Build so stale GC/lender results cannot remain visible.
- A budget below its included land amount is flagged; no profit-based ceiling is returned. The sale-based land guide still displays the 15–20% range.

## Validation

`npm test` covers the historical detailed calculations plus independent all-in arithmetic, input boundaries and DOM workflows. `audit-evidence/all-in-budget-browser.cjs` provides isolated Chrome checks and responsive screenshots; `--live` additionally checks the served HTML hash. Test browsers block external POST requests.

Graphify was built and refreshed as requested. Its code graph indexes tests but omits the inline HTML application scripts; targeted source inspection and executable tests were used for those calculations. Its existing SQL parser dependency warning does not affect this frontend change.

## Release verification — December 8, 2026

[PR #7](https://github.com/richesmain-prog/mainmath/pull/7) merged as `45a18ae28fa0b527ab8bfddd2f4f5d8c674fd5a9`. The [Pages deployment](https://github.com/richesmain-prog/mainmath/actions/runs/48153628589) succeeded. Live Chrome confirmed the served HTML SHA-256 `6248de17597418aa4cd5755710698d4d53405b8050616c3ea2f09ff8b17b0821` matches the verified source.

115 automated test groups and 63 numeric-control DOM checks passed. Local and live Chrome checked 375/768/1440 widths, the reported scenario, mode/target/selling changes, saved deals, actual JSON download/import, copied summaries, GC/lender guards and LOI. No page exceptions, POST requests or horizontal overflow. An independent Chrome print check produced one page of budget results with no stale detailed-tool values. New visual baseline screenshots were manually inspected; no historical All-in Budget baseline exists.

The PR regression and security checks passed. The two advisory Cursor approval/Bugbot checks were still running at merge; no required branch checks were bypassed. Independent review found a saved-mode stale-tab issue, which was fixed and covered by a regression before merge.
