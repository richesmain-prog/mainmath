# Land down payment and construction funding

The calculator separates three things: the price of the project, how much a lender funds, and when the borrower needs cash. A down payment is part of the funding calculation. It never replaces the full land purchase price in project costs.

## Funding choices

Quick Look retains its visible sample assumptions. Use Full Underwrite for actual funding terms.

- **Overall LTC** applies one loan-to-cost percentage to the eligible project budget. This preserves existing calculations and older saved deals.
- **Land + construction funding** lets the user enter a land down payment in dollars or percent, a construction funding percentage, and a holding/carrying-cost funding percentage. These are allocations within one acquisition-and-construction loan, with one rate and points schedule.

Switching to the allocation method initially uses the existing LTC percentage for each component. In Combined construction, selecting the method alone therefore leaves the loan unchanged. Changing the down payment or a funding percentage changes the loan, financing expense and cash requirement. A fixed-dollar down payment stays fixed when land price changes; a percentage scales with the land price. Itemized construction also applies loan caps and monthly draw timing, which can affect the result.

Separate land notes with different rates or payment terms are not represented as a second loan. The standalone Lender comparison uses its own loan-product assumptions and is identified separately.

## Combined construction formulas

Let P be land price, C construction, D demolition, H holding and purchase-closing costs, S sale value, d the land down payment, b the construction funding fraction and h the holding/closing funding fraction.

```text
Land funding = P − d
Construction funding = (C + D) × b
Holding/closing funding = H × h
Loan = land funding + construction funding + holding/closing funding
Base cost = P + C + D + H
Points = loan × points percentage
Interest = loan × annual interest rate × project months ÷ 12
Profit = sale − base cost − points − interest − selling costs
Cash before sale = base cost + points + interest − loan
Sale shortfall = max(0, loan − (sale − selling costs))
Total project cash = cash before sale + sale shortfall
Cash returned at sale = max(0, sale − selling costs − loan)
Cash returned at sale − total project cash = profit
```

The full land price is included once. Loan principal is a funding source and payoff, not an additional expense. Cash-on-cash return uses total project cash, including interest paid during the project and any sale shortfall. Setting all financing rates and points to zero makes profit independent of the down payment.

## Closing cash is a separate estimate

The combined holding/closing figure includes costs paid at different times. An optional **included purchase-closing costs** amount identifies the acquisition-closing portion of that existing budget. It does not add another expense. The allocation cannot exceed the holding/closing budget.

```text
Cash for land acquisition closing
  = land down payment + unfunded purchase-closing costs + loan points
```

Without that allocation, the calculator shows the known land-down-payment-plus-points subtotal and leaves complete closing cash unavailable. Subsequent demolition, construction, holding and interest require additional cash. This is an estimate based on the entered cost allocation, not a lender or escrow closing statement.

## Itemized construction and other tools

Itemized construction retains its monthly cash-flow model. Its split construction funding includes the itemized build total and demolition. Its carrying-cost funding applies to all modeled carry; purchase-closing costs remain cash-funded. Existing overall LTC and loan-to-value limits constrain the requested loan. When a limit binds, funding components scale proportionally and the displayed actual land down payment increases. Cash at the start includes that model's upfront demolition and closing-month carry, so it is not labeled as land-only closing cash.

The Lender comparison retains its own land-advance, loan-cap, construction-holdback and reserve rules. All-in Budget already includes project financing in the entered budget; it does not add the new financing costs again. GC agreements and the land-offer tool retain their separate purposes.

## Illustrative reconciliation

This is a calculator fixture, not a statement of an actual lender's terms. Land $100,000, construction $454,500, holding/closing $27,725, sale $757,500, selling 6%, 14 months, 11% interest, two points. Down payment $20,000, construction and holding/closing each 85% funded:

| Amount | Result |
|---|---:|
| Land down payment | $20,000.00 |
| Land funding | $80,000.00 |
| Construction funding | $386,325.00 |
| Holding/closing funding | $23,566.25 |
| Total loan | $489,891.25 |
| Points | $9,797.825 |
| Interest | $62,869.377083 |
| Total project cash | $165,000.952083 |
| Projected profit | $57,157.797917 |

If $5,000 of the existing holding/closing budget is allocated to acquisition closing, $750 of it is cash-funded. Land acquisition closing cash is then $20,000 + $750 + $9,797.825 = **$30,547.825**. Later project cash is **$134,453.127083**. The allocation does not change profit or total project cash.

Calculations retain precision. Independently rounded display rows can differ by a dollar when added.

## Regression verification

The full suite passes **199 test groups and 60 numeric-field workflow checks**, including 36 new funding tests. Independent accounting tests cover both construction models, loan caps, zero financing, loss at sale, funded versus unfunded cost components, closing-cost allocation and decimal budgets. UI tests cover dollar/percentage conversion, valid and invalid inputs, mode switches, older saved deals, save/load/export/import, partner summary scope and linked tools. Fully funded projects with no financing charges show zero cash and an unavailable cash return; numerical rounding must not manufacture an investment or a negative later-cash amount.

[Native Chrome checks](audit-evidence/funding-local.json) exercise the complete funding workflow and persistence at 375, 768 and 1440 pixels. Screenshots are manually reviewed; no automated image-baseline comparison is claimed. All browser checks use isolated storage and block external POST requests.

## Published verification — December 8, 2026 (Arizona)

[PR 15](https://github.com/richesmain-prog/mainmath/pull/15) merged as `9413a3bf1ee01207a4bd2117a83bec797513487c`. [Production regression tests](https://github.com/richesmain-prog/mainmath/actions/runs/48192313124) and [GitHub Pages deployment](https://github.com/richesmain-prog/mainmath/actions/runs/48192311393) passed. The live calculator matches tested SHA-256 `8c18f5648027405ce1eb1269363afc1b5e046b82849c2e7ab240966faafe8b17`; the tutorial matches `0c6eeb828ce16bd259c990a1ef942218dd9dd6b826e7e894faf1ce65a10f83f6`.

[Live Chrome verification](audit-evidence/funding-live.json) passed the full funding, saved-data, unit and scope sequence with zero page errors and no POST requests. Both construction models fit at 375, 768 and 1440 pixels. The original Quick/Full reference examples also pass the [existing workflow sequence on the final implementation](audit-evidence/funding-legacy-workflow-local.json). Old saved deals retain their original funding interpretation.
