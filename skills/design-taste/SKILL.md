---
name: design-taste
description: Inspiration-led design. Every font, color, size, theme and layout decision comes from real reference sites, never from the agent's own defaults. If the project already has a design system, match that system instead of gathering new references. Use for a new design or a redesign when there is no system to follow (a website, landing page, app screen, portfolio, email, or deck), when the person shares an inspiration link or says "make it look like X", "I like the hero from this", or "in the style of X", when they want it "better" or "impressive", or give you creative control. Covers finding references through the DesignTaste MCP, extracting a live site's real styles with a script, cloning a whole page or just one piece of it, turning the clone into a page about their actual product, and writing the brand standard (BRAND.md) the rest of the work follows.
---

# Design taste

Agents design generic things because they design from memory, an average of everything they have seen. Designers with taste start from work they admire, get very close to it, and then make it about their own product.

**The rule: every design decision comes from a reference.** That covers light or dark theme, fonts, colors, type sizes, spacing, radii, buttons, imagery and layout. Each one comes from a reference the person chose or approved, or from their own brand. If you can't point to where a value came from, don't use it. Your own taste in fonts and colors is exactly the average this skill exists to avoid.

Pick the job:

- **A whole page or site** (new or redesign): do every step below.
- **A piece** ("I like the hero from this", "their pricing table", "that nav"): see [Pieces](#pieces).
- **A small change, or a project that already has a design system:** that system is the reference. Extract it (step 2) and match it. Do not gather a new moodboard.

## 1. Find the inspiration, and check in

**Start from what they gave you:** links, a site they named, a `dt_...` DesignTaste moodboard (`get_saved_list`), or what they said about their current site. For a redesign, run the extractor on their current site too (step 2). Note what must survive (logo, product names, content, features) and what they dislike. Their current look is not a source unless they say they like it.

**Otherwise find references with the DesignTaste MCP** (`https://designtaste.wtf/api/mcp/`):

- `search_sites` and `find_similar_sites` in the category that matches their product: AI tools, developer tools, SaaS, product and so on. Then `get_site` with `include_image: true` on the best, reading the `observation`, `lesson` and `caution` notes.
- Look at what the best sites of their kind do and follow the majority. Are they dark or light? Serif or sans? Product UI or photography in the hero? That is how you decide the theme and the feel, not by preference.

See [references/designtaste-mcp.md](references/designtaste-mcp.md) for search recipes.

**Pick the system anchor.** One reference supplies the whole system: type, color, spacing, components. Others can each supply one named piece (a hero layout, a pricing table), rebuilt in the anchor's system. If the person gave several references, decide which one should drive the system and say which piece you'll take from each.

**Check in.** For a new design or a redesign, show 3 to 6 candidates or your plan for the ones they gave, as a moodboard (`create_saved_list`). Say which you'd use as the anchor and what you'd take from each. Then end your turn and wait. If they're away or said not to ask, decide, say what you decided at the top of your report, and carry on.

## 2. Extract the design system

Read the real values from the live site. Don't guess them from a screenshot.

```bash
node <skill-dir>/scripts/extract-style.mjs https://anchor.example --out refs/anchor
```

It writes `style.md` and `style.json`:

- fonts, with their weights, files and whether each is free;
- the full type scale;
- colors by share of the visible page;
- buttons, radii, shadows and content width;
- CSS variables;
- a numbered table of sections.

It also saves `full.png`, one-screen crops and `phone.png`. Add `--section N` or `--select <css>` to extract one part. The script needs Playwright. See [references/recreating-a-design.md](references/recreating-a-design.md) for reading the output, the routes without the script, and font matching.

Look at every crop, then write the spec:

```
Anchor: <site>; pieces: <piece from site, piece from site>
Theme: <light or dark, and which references set it>
Fonts: <family and weights per role> (original, or the free match and why)
Type scale: <each role: size / weight / line height / tracking / case>
Colors: <hex per role: page, surface, ink, muted, border, accent, button>
Layout: <content width, margins, grid, section spacing, radii, shadows>
Components: <nav, buttons, cards, inputs, tags: exact styles>
Imagery: <kind, size, crop, share of each screen>
Motion: <what moves, how, when>
```

Every line names its source. Use the anchor's fonts when they're free or licensed; otherwise use the closest free match, chosen by comparing them side by side.

## 3. Clone it

Rebuild the anchor's page with the person's content: same section order, same layout inside each section, exact type scale, colors, spacing and components, set up as CSS variables first. Build each borrowed piece from its own extraction, in the anchor's system.

Then make sure you got it right. Run the extractor on your page and compare:

```bash
node <skill-dir>/scripts/extract-style.mjs index.html --out refs/build
node <skill-dir>/scripts/extract-style.mjs --compare refs/anchor/style.json refs/build/style.json
```

Fix the gaps it lists, then put your screens next to the anchor's crops and fix what still differs by eye. The clone is done when someone who knows the anchor would say it's built on the same system.

Never copy the anchor's logo, wordmark, written copy, photos, illustrations or font files you have no license for.

## 4. Make it theirs

For a whole page or site, the clone is scaffolding, not the deliverable. Keep the system and rebuild the page around what their product actually is:

- **Story.** Re-plan the sections around what their visitor needs to understand and do, in order. Keep the anchor's sections that serve that, drop the ones that don't, and add what's missing, built from the anchor's components.
- **Their product as the imagery.** Real screenshots, real product shots or their photography, presented the way the anchor presents its own. For software, build the real interface at the anchor's fidelity. Otherwise generate images (for example with the `generate-image` skill) or use labeled stock.
- **One signature moment from their product.** Something only this product could have, built in the anchor's language.
- **Their brand.** Their logo and name. Their color replaces the anchor's accent only if they have one, in the same places and amounts.

Check: put the page next to the anchor. The system should read as the same family, but nobody should mistake one for the other with the names swapped. If they would, it isn't theirs yet.

**Check in before a big change** that drops something they had or changes their brand.

## 5. Write the brand standard

For a whole page or site, this step is required. Write `BRAND.md` at the project root: the system you built, written for the agents and people who'll touch it next. Include:

- who it's for and the idea in one line;
- voice;
- color tokens with hex and use;
- type;
- layout;
- the signature element;
- components;
- motion;
- imagery;
- accessibility;
- a checklist;
- where each thing lives in the code;
- the references it came from.

For a website, also serve the file at `/brand.md` and add a `/brand` page that draws it: swatches, the type specimen and live components. Add one line to `AGENTS.md` or `CLAUDE.md`: read `BRAND.md` before you design, build or write anything. See [references/brand-standard.md](references/brand-standard.md) for the outline and what makes a good one.

## 6. Show it, then go further

- Lead with the anchor and pieces you used, and the page next to the anchor.
- List **Decisions for you**: substituted fonts, stand-in images, invented details, every departure from the references.
- Say what you couldn't verify.
- Offer three to six concrete ideas for a further pass, and say which you'd do first.

Take reactions literally. "Closer to the reference" means another compare pass. "I love X" means use X in more places.

## Pieces

When they want one part of a site ("the hero from this", "that pricing table"):

1. Run the extractor on the whole page to find the part's section number, then again with `--section N` (or `--select <css>`). That gives the part's own fonts, scale, colors and a `part.png`.
2. Rebuild the piece to match: layout, proportions, type, spacing, every state (hover, open, mobile) and its motion. Read its rules and keyframes as in [references/studying-live-sites.md](references/studying-live-sites.md).
3. Fit it into the host. On an existing site, translate the piece's layout and mechanics into the host's own fonts and colors, unless they asked for the piece's look too. On a new page, the piece's system can become the anchor.
4. Compare the piece and the original side by side, at desktop and phone widths, until they match.

## Words the person can use

- **"Make it look like <site>."** That site is the anchor.
- **"I like the <part> from <site>."** Build that piece.
- **"Use my list dt_..."** Choose the references from that moodboard.
- **"Closer."** Another compare pass.
- **"Go further."** Build the best ideas from step 6.
