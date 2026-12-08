# Sale-based land budget

The owner requested a land budget of 15–20% of the finished home's gross sale value, with 20% as the maximum. The primary gold box now follows that rule in Quick Look, Full Underwrite and All-in Budget.

## Calculation

- Finished sale value = heated square footage × sale price per sqft.
- Low end of target range = finished sale value × 15%.
- Maximum lot price = finished sale value × 20%.
- A lot below 15% is allowed; the range does not impose a minimum purchase price.

For 2,525 sqft at $300/sqft, the finished sale is $757,500. The lot target range is **$113,625–$151,500**, with **$151,500 maximum**. The entered $100,000 lot is 13.2013% of sale and fits under the cap.

This is the owner's allocation rule. It is independent of project expenses, financing, selling costs and profit targets. Changing those assumptions cannot change the sale-based cap. Changing square footage or sale price does. A missing/zero sale price displays an input prompt instead of a usable cap.

## Separate profit check

The former primary result solved for the land price that meets a profit-margin target after expenses. It remains available inside **Check the separate profit-based ceiling**. Use the lower eligible limit when applying both constraints. Neither result automatically changes the actual entered land price, budget, profit or offer letter.

In the reported example, the construction-only model's separate 10% margin ceiling remains $23,409.30. In All-in Budget, the separate 10% ceiling is $269,175, holding other budget costs fixed. Both modes show the same $151,500 sale-based cap. The owner's $185/sqft all-in project budget still produces $244,925 profit after 6% selling costs.

Copied summaries, glossary, LOI land-to-value commentary and tutorial now distinguish the land allocation from the profit check. Tutorial screenshots show the new panel and its expanded profit check.

## Verification

Engine checks cover the independent formula, decimals, zero sale, normalized boundaries and unchanged profit math. DOM checks cover all three modes, target independence, recalculation, copied summaries, and LOI thresholds. The isolated Chrome runner checks responsive layouts, persistence, export/import, linked tools and the reported example without submitting external POST requests. Evidence is recorded separately in `audit-evidence/land-guide-local.json` and, after release, `audit-evidence/land-guide-live.json`.
