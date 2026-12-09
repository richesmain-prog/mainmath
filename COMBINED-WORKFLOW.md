# Combined construction workflow

The combined construction workflow follows the public Quick Look / Full Underwrite process observed at [DealMatch](https://deal.builderaccelerator.com/) on December 8, 2026. MainMath implements the calculations independently, with explicit cost scope and corrected cash/return labels. No reference application code or brand assets are included.

## Choose the correct budget scope

- **Combined construction:** construction hard and soft costs together, including permits, contingency and the applicable GC fee in the quote. Land, demolition, holding/closing, financing and selling are separate. Do not enter a whole-project budget here.
- **Itemized construction:** construction-only hard costs, with separate soft costs, permits, contingency and financing. Older deals without a model identifier retain this interpretation.
- **All-in Budget:** the entered project budget already includes land and all expenses other than selling. Only selling costs are added.

Quick Look uses a combined construction budget and sale value, each entered per square foot or as a total. Switching units converts the current value. Full Underwrite exposes holding/closing costs, total project months, financing terms, selling percentage and profit sharing. Full settings are preserved while Quick Look displays its sample assumptions.

## Formulas

Let land be P, construction C, sale S, demolition D, holding/closing H, loan L, financing F and selling X. Demolition is zero for an empty lot. Construction and sale are entered totals or square footage multiplied by the corresponding per-square-foot amount.

| Calculation | Quick Look | Full Underwrite |
|---|---|---|
| Holding and acquisition closing | H = 5% × (P + C) | Entered total; initial estimate uses the Quick formula |
| Cost basis | B = P + C + D + H | Same |
| Loan | L = 85% × B | Overall LTC: L = LTC% × B; allocation method: land funding + construction funding + holding/closing funding; zero with financing off |
| Financing | F = 10% × L, including a 2% points allowance | Points% × L + L × annual rate% × months ÷ 12 |
| Cost before selling | B + F | Same |
| Selling | X = 6% × S | X = entered selling% × S |
| Total project cost | B + F + X | Same |
| Projected profit before income taxes | S − B − F − X | Same |
| Net margin | Profit ÷ S | Same |
| Total project cash before sale | B + F − L | Same |
| Cash shortfall at sale | max(0, L − (S − X)) | Same |
| Total project cash | Before-sale cash + cash shortfall at sale | Same |
| Cash-on-cash return | Profit ÷ total project cash | Same |
| Simple annual return | Not estimated without a project duration | Cash-on-cash × 12 ÷ months |
| My share of profit | Profit × my share% | Same |

Loan principal is a funding source, not an extra project expense. Points are not charged twice in Quick Look. Loan-to-value is an informational ratio; this model has no hidden ARV cap. Full Underwrite assumes interest on the entire loan for the full timeline. This is conservative compared with a gradually drawn loan but does not model deposits, reimbursement delays or an interest reserve.

Full Underwrite also supports **Land + construction funding**, with a dollar or percentage land down payment and independent construction and holding/closing funding percentages within one loan. Identifying the purchase-closing portion of the existing holding/closing budget enables a separate land-acquisition closing-cash estimate. The full land cost remains an expense; down payment is funding. [Detailed funding formulas and a reconciled example](LAND-FUNDING.md).

Cash is a project-level estimate, not one partner's contribution and not an actual closing statement. Selling costs are deducted from sale proceeds. When net sale proceeds cannot repay the loan, the additional sale shortfall is included in total project cash and the return denominator. Profit share does not establish how partners contribute capital. Undefined returns must display as unavailable rather than a genuine 0%.

## Reconciled screenshot example

Land $100,000; 2,525 square feet; construction $180/sqft; sale $300/sqft; empty lot; my profit share 20%. Full Underwrite uses 14 months, 85% LTC, 11% interest, 2 points and 6% selling.

| Amount | Quick Look | Full Underwrite |
|---|---:|---:|
| Construction | $454,500.00 | $454,500.00 |
| Projected sale | $757,500.00 | $757,500.00 |
| Holding and closing | $27,725.00 | $27,725.00 |
| Loan basis | $582,225.00 | $582,225.00 |
| Loan | $494,891.25 | $494,891.25 |
| Points within financing | $9,897.825 | $9,897.825 |
| Full interest | Included in Quick allowance | $63,511.04375 |
| Total financing | $49,489.125 | $73,408.86875 |
| Cost before selling | $631,714.125 | $655,633.86875 |
| Selling costs | $45,450.00 | $45,450.00 |
| Total cost including selling | $677,164.125 | $701,083.86875 |
| Projected profit | **$80,335.875** | **$56,416.13125** |
| Total project cash before sale | **$136,822.875** | **$160,742.61875** |
| Cash-on-cash | 58.715237% | 35.097183% |
| Simple annual return | — | 30.083300% |
| My 20% profit share | $16,067.175 | $11,283.22625 |
| Partner 80% profit share | $64,268.70 | $45,132.905 |

Calculations retain precision; displayed whole-dollar rows can differ by $1 when rounded independently.

## Corrections relative to the reference

The reference's $97,232 cash figure is the equity gap plus points. It excludes $39,591.30 of further financing cash in Quick Look and $63,511.04375 of interest in Full Underwrite. MainMath includes that financing cash in the return denominator. Therefore profit matches the reference while MainMath's return percentages are lower and reflect the fuller cash requirement. Simple annualization is not cash-flow IRR.

The reference's “All-In Cost” excludes selling costs. MainMath distinguishes cost before selling from total cost including selling. Unit switches convert the current amount, custom holding costs remain intact when other inputs change, and Full settings survive a visit to Quick Look. LTC is limited to 0–100%.

The independent 0–50% land-budget slider remains a percentage of the projected sale. It does not change the entered purchase price, promise a profit, or replace project underwriting.

## Evidence and limits

Reference behavior was examined in isolated native Chrome sessions: 56 UI states, including modes, unit toggles, tear-down, loan/partner controls, save/load/delete, help and zero-input cases. The reference had no horizontal overflow at 375, 768 and 1440 pixels in those checks. MainMath implementation tests and deployment verification are recorded in the release evidence. Neither sample assumptions nor a matching calculation verifies construction bids or a property's market value.

The complete regression suite passes **163 test groups and 60 numeric-field workflow checks**, including 31 new combined-model tests. [Native Chrome evidence](audit-evidence/combined-workflow-local.json) verifies the screenshot fixtures, complete financing cash, unit conversions, preserved Full overrides, save/load/export/import/reload, linked offer values, aggregate-cost guards, and responsive layouts at 375/768/1440 pixels. Independent review also exercised repeated conversions and transitions between budget models without monetary drift. Existing itemized tests explicitly select their original model; fresh combined initialization is covered separately.

The tested HTML SHA-256 is `960969514ee8446dd528eae56493fae2672e97679c145f6099bccf379393329e`. Screenshots receive manual review; no automated visual-baseline comparison is claimed. Browser runs use isolated storage and block external POST requests.

## Published verification — December 8, 2026

[PR 14](https://github.com/richesmain-prog/mainmath/pull/14) merged as `65aac82171eae5021a2cabed5bcf2242cdd7c2b7`. [Production-branch regression tests](https://github.com/richesmain-prog/mainmath/actions/runs/48184117799) and [GitHub Pages deployment](https://github.com/richesmain-prog/mainmath/actions/runs/48184113906) passed. The live calculator matches the tested HTML hash above.

[Native live verification](audit-evidence/combined-workflow-live.json) passed the complete browser sequence, including both profit/cash fixtures, saved data and unit choices, Full overrides, partner allocation, the land slider, scope guards and LOI links. All six Quick/Full layouts at 375/768/1440 pixels fit without horizontal overflow, with zero page errors and zero POST requests. Desktop and phone form screenshots were manually inspected. The published tutorial also matches its local SHA-256 `91afa2f6bb7e99ab99126a33cd8d63e5ae11ac6813d3018e37dd6fba35b0833f`.
