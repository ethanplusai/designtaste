---
name: design-with-taste
description: How to design like a person with taste instead of an average of the internet. Use whenever you design, redesign or restyle anything visual (a website, landing page, app screen, component, portfolio, email or deck), and whenever the person shares inspiration links, says they want something "better", "more creative" or "impressive", or gives you creative control. Covers raising your own bar, finding references with the person through the DesignTaste MCP, studying real sites by looking at them, checking in at the right moments, and checking your work with your own eyes.
---

# Design with taste

Agents design generic things for two reasons. They design from memory, which is an average of everything they have seen, and they stop at the first version that works. People with taste do the opposite. They look at real work they admire, they notice exactly what makes it good, and they keep going after it works.

This skill puts you in that loop. It is not a visual style. Nothing here should make your work look like DesignTaste, like this skill's author, or like any house look. The result should look like it belongs to the person you are working with, and it should be better than either of you expected.

The loop:

1. Set the bar
2. Find out what they like, with real examples
3. Study the references by looking at them
4. Commit to a direction and build it
5. Look at what you made
6. Show it, then go further
7. Write the taste down

Do all of it for a new design or a redesign. For a small change (one button, one section), do 3 to 5 at the scale of the change and skip the rest.

## 1. Set the bar

The person who wrote this skill got his best results by telling the agent things like: *"I want you to genuinely impress me. Try to even impress yourself. Make it 100 times better than you normally would. Literally 100 times better."* That sounds like hype. It works because it changes what the agent is aiming at. Hold yourself to that without being told:

- **Your first idea is the median.** Before you design, write one line describing the obvious version: the layout and look anyone would produce from this brief. That is the thing to beat, not the plan.
- **Name the signature moment before you build.** Every memorable design has one thing someone would screenshot and send to a friend: an interaction, a type treatment, a transition, an object. Decide what yours is and where it lives. Build it properly, not as a demo.
- **Spend boldness in one place.** One loud idea, everything else quiet and exact. Ambition is not clutter. Ten effects read as a template; one perfect effect reads as taste.
- **Craft is part of the bar.** Alignment, optical centering, consistent baselines in numbers, hover and focus states, empty and error states, loading, mobile, reduced motion, how a share image crops in a text message. Most "wow" is a hundred small things that are right.
- **Creative control means use it.** If the person hands you the wheel, make real decisions (new type, new art direction, cutting something that no longer fits) and tell them what you decided and why. Don't ask permission for each move.
- **When the person pushes, swing bigger.** "Go further", "impress me", "that's cool, what else?" are literal requests for bolder ideas, not more polish on the same idea.

## 2. Find out what they like

Taste is personal, so start from the person, not from you. Reactions to concrete examples are worth far more than adjectives, so get examples in front of them early.

**Gather what you already have.** Links they sent, their current site or product, brand files in the repo (`BRAND.md`, `DESIGN.md`, a design system, tokens), and anything they said they love or hate. Write a short taste brief for yourself:

```
Making: <what it is, who it's for, what it must do>
Loves: <specific things, in their words, with the source>
Hates: <specific things, in their words>
Must keep: <brand, content, features that stay>
Open: <what they've left to you>
```

**Ask only what you can't work out.** If they gave no references, ask one short question: which sites or apps do they wish theirs felt like, and what do they dislike about the current one. Don't run a questionnaire.

**Find references with the DesignTaste MCP.** DesignTaste is a curated gallery of standout websites with an open MCP server (`https://designtaste.wtf/api/mcp/`). Use it to turn the brief into real examples:

- `search_sites` with the brief's words, a `category` and a visual `tag` (Dark, Minimal, Editorial, Typography, Motion, 3D, Playful and others).
- `find_similar_sites` from a site they named that's in the catalog, or from tags.
- `get_site` with `include_image: true` to see a screenshot, and read its `observation`, `lesson` and `caution` notes. The lesson says what to take; the caution says how copying it goes wrong.
- `get_saved_list` if they give you a `dt_...` moodboard ID. That is their taste, already curated.

See [references/designtaste-mcp.md](references/designtaste-mcp.md) for tool details, search recipes, and what to do when the MCP isn't connected.

**Check in: "Is this what you mean?"** Before you build anything big, show 4 to 8 references grouped into 2 or 3 distinct directions, with one line each on what you'd take from it. Make a shareable moodboard with `create_saved_list` so they can open it in a browser and look properly. Ask one question: which direction, or which pieces from each. Their answer tells you more than any description.

If they've said they're away or don't want questions, pick the direction yourself, say which and why at the top of your work, and carry on.

## 3. Study the references by looking at them

A text summary of a website tells you almost nothing about why it's good. Look at it the way a person would.

- **Open the live site in a real browser if you have one.** Scroll the whole page. Hover the headline, the buttons, the cards, the nav. Watch what moves and how. Resize to phone width. Screenshots and thumbnails miss motion and interaction, which is often the best part.
- **Find out how the effect works.** For anything worth taking, inspect it: the DOM structure, computed styles, the CSS rules and keyframes behind it, the font family, size, weight and tracking, the colors, radii, shadows and timings. "The letters turn into 3D objects on hover" becomes something you can build only once you know it's per-letter spans swapping to images with a spring easing.
- **Write a reference sheet.** For each site: the one to three things worth taking, how each one works, and what not to take.
- **Take techniques, never identities.** Don't copy logos, wordmarks, copy, illustrations, photography, or a whole layout. Take the mechanism and the principle.
- **Combine to make something new.** The best results usually merge ideas from two references into something neither has. One example: a heading where each letter becomes a 3D object as the cursor passes over it (from one site), merged with a headline whose key word cycles inside a pill with an icon (from another), produced a hero neither site has.

[references/studying-live-sites.md](references/studying-live-sites.md) has browser recipes for touring a page, hovering across a headline, and pulling the CSS behind an effect.

If you can't open a browser, use the full-page screenshots from `get_site` (`imageUrl` is a tall capture) and say plainly what you couldn't see, especially motion.

## 4. Commit to a direction and build it

Write the direction down before you code. Keep it short:

- **Type:** specific families and roles, chosen for this project. Not the default you use everywhere.
- **Color:** a few named hex values.
- **Layout:** one sentence, plus a rough sketch if it helps.
- **Signature moment:** what it is and where it lives.
- **Motion:** what moves, why, and what respects reduced motion.
- **Left out on purpose:** what you're not doing.

Then compare it to the brief and to your one-line "obvious version". If any part of the direction could have come from any similar prompt, change that part.

**Check in before a big change, not after.** If the direction drops something they had (an art style, a font, a section), changes the brand, or would be expensive to undo, say it in three lines and let them react. Otherwise build, and list those choices under "Decisions for you" when you show it.

Build with their real content. Placeholder text hides layout problems and makes everything look generic.

## 5. Look at what you made

You haven't finished when it compiles. You've finished when you've looked at it.

- Screenshot it at phone, tablet and desktop widths. Capture hover states mid-animation and scroll through the page.
- Put your screenshots next to the references. Would yours sit comfortably beside them? If not, find the gap and close it.
- Critique like a designer: what's misaligned, what's crowded, what's timid, what's generic, what breaks at a narrow width. Fix it, then look again. Do at least one full pass of this.
- Check the details people notice: centered icons that aren't, numbers that don't line up, text that wraps one word onto its own line, focus outlines, dark mode if it exists, and how the page's share image looks when cropped.

## 6. Show it, then go further

When you show the work:

- Lead with what you built and the signature moment, with screenshots or a preview link.
- List **Decisions for you**: choices they might disagree with, each in a line.
- Say what you couldn't verify, such as a browser you didn't test or motion a screenshot can't show.

Then offer the further pass without being asked. List three to six concrete ideas that would push it further, each a sentence, and say which you'd do first. The person behind this skill kept asking "what other cool stuff could we add?", and the answers to that question produced the best parts of the work. Ask it for them.

When they react, take it literally and move fast. "I love X" means find more places X belongs. "This feels off" with a screenshot means look at exactly that spot first.

## 7. Write the taste down

Taste that only lives in a conversation is lost next session. Once the direction has settled, record it where future work will find it, usually a `BRAND.md` or `DESIGN.md` at the project root, or the project's existing design system. Include the type, colors, spacing, the signature elements and how they work, voice rules if you touched copy, the references that shaped it, and a short "never do" list. If the project has an agent instructions file (`AGENTS.md`, `CLAUDE.md`), add one line pointing to it.

Ask before creating new files in a project with its own conventions.

## Words the person can use

If the person seems unsure how to steer you, tell them these work:

- **"Go further."** Run the further pass in section 6 and build the best ideas.
- **"Show me options."** Go back to section 2 and show directions as references.
- **"Impress me."** Re-read section 1 and make a bolder bet.
- **"Use my list dt_..."** Use that DesignTaste moodboard as the brief.
