# Calculator usability update

The calculator now leads with a compact tool navigation and a clear purpose for each page. Construction budget scope remains visible so users can distinguish a combined construction quote, itemized costs, and an all-in project budget. The save and share controls follow the analysis instead of delaying the first input.

## Changes

- Deal, Builder, Loan and Offer navigation with descriptive page headings.
- Readable labels, larger inputs and buttons, visible keyboard focus, neutral panels and consistent spacing.
- A mobile profit/cash summary with a View results button that scrolls and moves keyboard focus to the active model's results.
- Whole-project amounts in that summary, even when a partner split is enabled. All-in cash reads “Not estimated” because an aggregate budget does not specify cash contributions or timing.
- Profit and cash lead the Combined results. Secondary profit/cash breakdowns and tool instructions use native expandable details.
- Printing opens all Combined analysis breakdowns and then restores the user's previous expanded/collapsed state.
- A direct financing shortcut from the Loan page returns to Combined Full Underwrite without converting or rewriting the construction quote. An itemized comparison is labeled separately.
- Reset has one-level Undo. New edits, including Offer checklist buttons, invalidate Undo so it cannot overwrite subsequent work. Saved deals are unaffected.

## Verification

The calculation engine is byte-for-byte unchanged from commit `6184584`. The changes affect presentation and interaction only.

`npm test` includes 16 usability interaction tests alongside the existing math, funding, agreements, persistence and workflow coverage. The native Chrome harness at `audit-evidence/usability-browser.cjs` checks 24 responsive states at 375, 768 and 1440 pixels, keyboard disclosures, results focus, guard shortcuts, Reset/Undo and print restoration. The existing funding browser harness independently checks financial fixtures and save/load/import/export/copy workflows.

Evidence files record the exact HTML SHA-256 for local and live checks. Screenshots were visually reviewed; these checks are not automated image-baseline comparisons or a complete accessibility certification.

## Reproducing browser checks

With Playwright and Chrome available, run:

```sh
node audit-evidence/usability-browser.cjs
node audit-evidence/usability-browser.cjs --live
node audit-evidence/funding-browser.cjs
```

The harnesses accept `PLAYWRIGHT_MODULE` and `CHROME_EXECUTABLE` environment variables. They use isolated browser storage and block outbound POST requests.
