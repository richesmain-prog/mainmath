# Profit and financing result scope

MainMath calculates projections from entered assumptions. It does not verify bids, sale comps, paid expenses or lender commitments.

- **Projected profit** is before income taxes and after entered project/selling costs. All-in Budget includes land, construction, design, permits, contingency, finance and carry in the entered aggregate; it adds selling separately. Detailed modes add the separately entered cost categories.
- **Spec cash and annualized return** use even monthly construction spending and loan draws. Real reimbursement delays, deposits, retainage and procurement timing can change cash needs.
- **Lender cost basis** is the modeled lot plus construction plus any financed interest reserve. It is not total project cost.
- **Cash for this financing scenario** covers modeled closing, construction gap and cash-paid interest. Its adjacent note identifies carrying costs, separate diligence and other costs outside the loan budget, and a possible sale shortfall as exclusions.
- **GC/lender/LOI comparisons** have separate settings. Their edits do not automatically apply to Spec underwriting. Reconcile included costs before transferring a quote, and do not add loan principal or a reserve twice as an expense.

The result-scope correction changes labels, help, summaries and tutorial material only. The engine script remains byte-for-byte unchanged. The land slider remains 0–50%, default 20%, and the removed profit/annual-return ceiling sections remain absent.

## Regression evidence

A focused case reconciles financing cash $180,278.46905 plus $12,000 carry with Spec peak cash $192,278.46905. Doubling carry changes Spec cash without changing the separate financing estimate. Other assertions cover pretax profit labels, partner results, copied summaries, lender cost basis and exclusions. The complete suite passes 132 test groups and 60 numeric-field workflow checks.

Native-browser and deployment evidence is recorded separately for this release. Private project-source research is not part of this public repository.
