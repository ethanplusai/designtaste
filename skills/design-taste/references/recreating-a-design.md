# Recreating a design

How to get a reference site's real design system out of it, rebuild it, and check how close you got.

## The extractor

`scripts/extract-style.mjs` runs in Node with Playwright.

| Command | What it does |
| --- | --- |
| `node extract-style.mjs <url or file> --out refs/name` | Scrolls the page at 1440px wide (change with `--width`), reads computed styles, and writes `style.md`, `style.json`, `full.png`, `screen-NN.png` and `phone.png`. |
| `node extract-style.mjs <url> --section N --out refs/hero` | Only section N of the page (numbers from the section table of a full run). Adds `part.png`. |
| `node extract-style.mjs <url> --select 'header' --out refs/nav` | Only the first element matching a CSS selector. |
| `node extract-style.mjs --compare a/style.json b/style.json` | Lines up two extractions and lists the gaps. The first is the reference. |
| `node extract-style.mjs --image capture.jpg --out refs/name` | Lists the colors in a screenshot by share of area, for when you only have an image. |

If Playwright isn't installed, run `npm i playwright` in a scratch folder (and `npx playwright install chromium` if no browser is present). Ask first if that would change the person's project.

For a remote URL, the output leaves out the page title, headings, button labels and text samples, since they are third-party content. Use the screenshots to see what each row refers to. Local files keep them.

Reading the output:

- **Fonts** marked "not on Google Fonts" are commercial or custom. See font matching below.
- **Type scale** is every distinct text style, largest first. The top rows are the display sizes; the most common 15 to 18px row is the body.
- **Colors** are weighted by area (backgrounds) and by amount of text (text colors). A color with a small share that appears on buttons and links is the accent.
- **Sections** is the page split into full-width bands, top to bottom. Use it as the skeleton of your page. If it shows one huge section, the site wraps everything in one block; read the screenshots instead.
- **CSS variables** often name the system outright (`--color-accent`, `--radius-md`). Prefer them when present.

## Without the script

In any browser tool (Claude in Chrome, a built-in browser, devtools), these give the core values:

```js
(() => {
  const s = (sel) => { const el = document.querySelector(sel); if (!el) return sel + ': none'
    const c = getComputedStyle(el)
    return `${sel}: ${c.fontFamily.split(',')[0]} ${c.fontSize}/${c.lineHeight} w${c.fontWeight} ls ${c.letterSpacing} ${c.color} on ${c.backgroundColor}` }
  return ['h1', 'h2', 'h3', 'p', 'nav a', 'button', 'a[class*=btn], a[class*=button]', 'footer'].map(s).join('\n')
    + '\nbody bg: ' + getComputedStyle(document.body).backgroundColor
    + '\nfonts: ' + [...document.fonts].map((f) => f.family + ' ' + f.weight).filter((v, i, a) => a.indexOf(v) === i).join(', ')
})()
```

For effects, motion and hover states, see [studying-live-sites.md](studying-live-sites.md).

## From a screenshot only

When the live site is down or blocks automation, use the full-page capture (DesignTaste's `imageUrl`, opened in a browser):

1. Read it in crops one screen tall, top to bottom.
2. Get the palette with `--image`.
3. Measure type from the pixels. A capture taken at 1280px wide is at 1:1 scale, so a capital letter about 0.7 times the font size tall gives you the size. Measure the space between sections and the content margins the same way.
4. Identify fonts by their letterforms (the shapes of a, g, R, the terminals) and confirm by setting candidates next to the crop.

## Font matching

Use the original font when it's free or licensed. Otherwise:

1. Shortlist three free fonts of the same kind: grotesque, neo-grotesque, humanist, geometric, transitional serif, didone, slab or mono.
2. Render the anchor's headline in each, at the anchor's size, weight and tracking, next to a crop of the original.
3. Pick the one whose width, x-height and weight match best. Then adjust tracking and weight until the line length matches the original within a few percent.
4. Write the substitution in the spec and under "Decisions for you".

## Comparing the build

For a requested close match, map each relevant section to its crop. Compare the grid, proportions, spacing and behavior on desktop and mobile. For an original page, compare only the shared style rules and the particular technique learned from each crop. Follow [Studying product visuals](product-visuals.md) to test the result.

Record deliberate differences. Preserve the person's identity and content. Leave out every reference's proprietary copy, marks, assets and unlicensed fonts.
