# Profit and financing result scope

MainMath calculates projections from entered assumptions. It does not verify bids, sale comps, paid expenses or lender commitments.

**Current model distinction:** [Combined construction](COMBINED-WORKFLOW.md) includes hard and soft construction costs together and shows total project cash with simple cash-on-cash/annualized returns. The monthly draw and peak-cash descriptions below apply to **Itemized construction**. The historical release evidence below records the earlier scope-label correction; it does not describe the later combined-model implementation.

- **Projected profit** is before income taxes and after entered project/selling costs. All-in Budget includes land, construction, design, permits, contingency, finance and carry in the entered aggregate; it adds selling separately. Detailed modes add the separately entered cost categories.
- **Spec cash and annualized return** use even monthly construction spending and loan draws. Real reimbursement delays, deposits, retainage and procurement timing can change cash needs.
- **Lender cost basis** is the modeled lot plus construction plus any financed interest reserve. It is not total project cost.
- **Cash for this financing scenario** covers modeled closing, construction gap and cash-paid interest. Its adjacent note identifies carrying costs, separate diligence and other costs outside the loan budget, and a possible sale shortfall as exclusions.
- **GC/lender/LOI comparisons** have separate settings. Their edits do not automatically apply to Spec underwriting. Reconcile included costs before transferring a quote, and do not add loan principal or a reserve twice as an expense.

The result-scope correction changes labels, help, summaries and tutorial material only. The engine script remains byte-for-byte unchanged. The land slider remains 0–50%, default 20%, and the removed profit/annual-return ceiling sections remain absent.

## Regression evidence

A focused case reconciles financing cash $180,278.46905 plus $12,000 carry with Spec peak cash $192,278.46905. Doubling carry changes Spec cash without changing the separate financing estimate. Other assertions cover pretax profit labels, partner results, copied summaries, lender cost basis and exclusions. The complete suite passes 132 test groups and 60 numeric-field workflow checks.

Native-browser and deployment evidence is recorded separately for this release. Private project-source research is not part of this public repository.

## Published verification — December 8, 2026

[PR 13](https://github.com/richesmain-prog/mainmath/pull/13) merged as `57e9731577b13d01f68e890eb41eddfa734ab3fd`. [Regression tests](https://github.com/richesmain-prog/mainmath/actions/runs/48180417429) and [GitHub Pages deployment](https://github.com/richesmain-prog/mainmath/actions/runs/48180415790) passed.

The live `https://math.therichmain.com/` HTML matches the tested SHA-256 `d6852c74659206c2ad72dd6728db446d9254a72c8d96ce8a401e56738ce5c7ec`. [Native live evidence](audit-evidence/profit-scope-labels-live.json) confirms the detailed and aggregate budget examples, copied profit labels, lender-cash reconciliation and adjacent exclusions, unchanged 0–50% slider, and removed ceiling panels. Quick, Budget and Lender views fit 375/768/1440 widths with no page errors; mobile views were visually inspected. All three refreshed tutorial images match the published files. This verifies implementation and presentation, not a particular project's bids or sale value.
