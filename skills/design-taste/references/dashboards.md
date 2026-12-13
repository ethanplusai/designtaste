# Dashboard studies

## Choose a comparable view

Start with the question someone can answer from this screen. Inspect real screenshots at a readable scale. Find at least two distinct products showing a complete comparable dashboard, plus other studies for chart language, type, navigation or annotation. If the initial set shows marketing pages, standalone graphs or clipped windows, search again. If access or the user's source limits leave too little evidence, disclose the gap. Do not count a list of domains as a study.

Save tight crops and record the product, URL, viewport and boundaries. Separate the outside frame, the plot inside its axes and the decisive region a visitor must see. Exclude drop shadows and page margins. A partial crop can teach line work but cannot tell you how tall a whole window is. Compare like with like. Do not average a report, phone, single chart and dashboard. Measure width divided by height separately for each layer. Record the fraction of the frame used by the plot. Trace the baseline grid, number alignment, tick spacing, type sizes and gaps between rows.

For example, two desktop analytics gallery crops measured approximately 544 × 425 with a 477 × 150 plot (Plausible) and 440 × 500 with a 392 × 102 plot (Fathom). Their frame ratios were 1.28 and 0.88. A 1080 × 313 frame at 3.45 is far outside both, even if the entire thing fits above the fold. These examples illustrate the method. Measure the current references afresh. Never hard-code these ratios for other products.

## Construct the scene

- Pick one real task. A traffic comparison should let someone read the same date and unit on two series, identify a difference and see how it affects a decision. A decorative pair of waves cannot do that.
- Establish the product or site context, date range, primary metric and comparison. Use tabular figures, deliberate weight changes and consistent number formatting. Derive summary, series, tooltip and detail rows from the same example. Show the arithmetic. Label synthetic data inside the visual and avoid suggesting a verified customer outcome, causal attribution or unsupported product capability.
- Give the comparison enough height for meaningful changes. Use a common scale, explicit units, quiet reference lines, distinct strokes and an anchored reading at the important point. Avoid arbitrary smoothing, fake controls and ornamental browser chrome. If showing a subset, make its relationship to the total clear. Check the graphic with the legend hidden and in grayscale.
- Use the remaining area for explanatory detail such as an aligned breakdown or comparison of the selected interval. Avoid padding a shallow plot with generic metrics. Choose a narrower window, change the page composition or let secondary material continue beyond the first viewport before squeezing the object. Never stretch a screenshot. When redrawing SVG for a new size, recompute the plot, ticks and label positions.
- On a phone, preserve the question, units, selected values and visible result. Reduce tick count, stack related rows and move secondary context below. Keep text and data marks at reading size. Use phone examples for phone ratios when available. A desktop ratio applied blindly to a phone can destroy the chart.

## Verify twice

For a self-contained static study run the following from a project with Playwright and Chromium. Use local trusted HTML with inline CSS and SVG. The checker blocks network requests and disables page scripts. For dynamic applications, capture the settled UI with your browser and use the same measurements directly. Record any untested state.

```sh
node <skill-dir>/scripts/check-dashboard.mjs study.html measurements.json evidence/study
node <skill-dir>/scripts/check-dashboard.mjs final.html measurements.json evidence/final
```

Example measurements file (pixels). Supply actual selectors for a tight full frame and inner plot. Select the marks area, excluding legends and text gutters. Mark the smallest region that still shows both the change and its result as the focus. Do not mark a single number. Replace the sample observations with your own.

```json
{
  "frame": "[data-dashboard]",
  "plot": "[data-plot]",
  "focus": "[data-insight]",
  "references": [
    {"source":"Plausible", "frame":[544,425], "plot":[477,150]},
    {"source":"Fathom", "frame":[440,500], "plot":[392,102]}
  ]
}
```

The desktop review threshold extends each observed range by 15% at either end for frame ratio, plot ratio and plot share of frame height. This is a heuristic to catch obvious drift. Use an optional phoneReferences array with the same structure for phone comparisons. Without it, inspect the phone crops manually and report that ratio comparison is missing. At every width check containment, clipping, label size and first-screen visibility of the focus. Inspect the generated screenshots for overlays, tiny SVG labels, ambiguous series and wasted space even when the numbers pass.

Place the output and references side by side at equal widths. Record each mismatch, action and remeasurement. Recheck against the actual shipped layout after embedding. If the geometry needs an intentional exception, present the failed check with the visual reason for review. Never change measurements after seeing the result just to pass. Keep the design unverified if material problems remain.

## Common failures after the first render

Compare the reading experience at normal size. Treat labels below 11 CSS pixels as a review failure, including SVG text after scaling. Aim larger where space allows. If a narrow text column forces a brand or headline into a stack of isolated words, rebalance the page grid. Align the text with a meaningful edge of the dashboard. Remove redundant headings, explanatory bars, repeated totals and empty boxes before shrinking type. A few points connected by straight lines can look like placeholder data. Study the reference's time resolution and level of detail. Where the evidence permits it, choose enough samples to show an identifiable pattern and retain accurate totals. Never fabricate observations to add texture.

Mark the selected value at the data point. Let the comparison itself teach the reader, with clear endpoints, restrained depth and intentional emphasis. Keep figures, dates, units and the explanation of the difference together at the narrowest width. Check that line weights, text and markers stay consistent as the viewport changes. When only the plot needs to resize, keep markers and text in screen coordinates. Document the most important remaining gap even after the automated checks pass.

## Match the level of detail

Count meaningful samples, series and independently useful rows in the reference crops. Compare how much the reader can learn per screen. If the references demonstrate a month of variation and drill-down but the study contains a few straight segments and prose, passing geometry is insufficient. Return to the evidence. For a real dataset, preserve its observations and choose a better view. For an explicitly illustrative prototype with no supplied measurements, construct one coherent synthetic dataset at the time resolution needed to show a pattern. For example, four weeks of daily observations can show a weekly rhythm and an unusual day. Clearly identify the entire example as illustrative at the point of use. Never invent figures for a real account.

Use those same observations in every layer. Pair the overview with one selected reading and a compact aligned breakdown that answers a second question, such as which week contributed most to the difference. Make the whole plot readable first. Use a small attached callout, hairline leader, aligned dots, restrained highlight or direct labels to connect the reader to the event. Study the reference treatment of strokes, fills and edge spacing at actual size. Keep the point and numeric explanation visibly connected. A second prose explanation, a row of repeated values or a floating tooltip obscuring the series cannot substitute for detail. Remove redundant chrome. Compare the original study and the revision with the source crops, keep the stronger result and record the tradeoff.

## Check the dashboard against its own brand source

Before building or requesting any revisions, attach the original desktop, phone and component crops alongside the candidate. Record the evidence independently of the generated HTML. Preserve this record through follow-up passes. Confirm active and resting states. A chart stroke, its legend swatch, the fill under it and a selected point can legitimately have different values. Inspect each separately. For canvas output inspect source tokens or rendered pixels in solid regions, away from edges and overlays. Distinguish samples from confirmed values. Never infer a stroke from the legend or a chart accent from the site's main button.

Add a `colorRoles` array to the measurement file for each identifiable brand role. For example, with illustrative selectors and values:

```json
[
  {"role":"Observed line","source":"Original chart SVG stroke","selector":"path.observed","property":"stroke","expected":"#63d8f5"},
  {"role":"Legend key","source":"Original legend computed fill","selector":".legend .observed","property":"background-color","expected":"#63d8f5"}
]
```

Use one visible element per selector inside the frame. Check solid computed colors as six-digit hex. Supported properties are color, background-color, individual border colors, outline-color, stroke and fill. A missing or ambiguous match requires review. For new roles record the proposed treatment separately from observed evidence. Inspect the isolated dashboard next to the original without the surrounding page. Check that the visible emphasis still reads as the brand. The script only compares specified roles. It cannot prove completeness, token provenance, contrast or visual identity. Without source evidence, or with unexamined canvas, gradients or opacity effects, report the relevant roles as unverified.
