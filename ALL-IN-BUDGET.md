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
- The budget land ceiling holds all nonland budget costs fixed. At 10% target, the example ceiling is $269,175. Recheck financing and other allowances before using a changed land price. This is not the detailed financing-aware solver.
- Saved deals, reload, JSON import/export and copied summaries retain the chosen interpretation. Loaded/imported deals open Spec Build so stale GC/lender results cannot remain visible.
- A budget below its included land amount is flagged; no land ceiling is returned.

## Validation

`npm test` covers the historical detailed calculations plus independent all-in arithmetic, input boundaries and DOM workflows. `audit-evidence/all-in-budget-browser.cjs` provides isolated Chrome checks and responsive screenshots; `--live` additionally checks the served HTML hash. Test browsers block external POST requests.

Graphify was built and refreshed as requested. Its code graph indexes tests but omits the inline HTML application scripts; targeted source inspection and executable tests were used for those calculations. Its existing SQL parser dependency warning does not affect this frontend change.
