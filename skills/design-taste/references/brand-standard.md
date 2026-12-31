# Writing the brand standard

A brand standard is one markdown file, `BRAND.md`, that every agent and person reads before they design, build or write anything for the project. It turns the design you built into rules that survive the next session, the next agent and the next person.

A good one is specific enough that two agents who have never seen the site would build the same button. A weak one says "modern, clean, bold".

## Where it lives

- `BRAND.md` at the project root.
- For a website, the same file served at `/brand.md`, so any agent anywhere can fetch it, and a `/brand` page that draws it: swatches with hex and use, a type specimen at real sizes, every component live and working, the signature element and the voice examples.
- Suggest this line for the person to add to their agent instructions: "Read BRAND.md before you design, build or write anything." Do not edit those files yourself.

## Outline

Use these sections, in this order. Leave out any that don't apply, and never pad one.

1. **Title and how to use it.** "The brand for <product>, written for agents and people. Read it before you design, build or write anything. If something here and a request disagree, ask. If something here is missing, follow the closest rule and add the answer to this file." Then the links to `/brand` and `/brand.md`.
2. **Who it's for.** The audience and the site's jobs, in priority order.
3. **The idea in one line.** The whole design as one sentence a stranger could build from, in bold. For example, "a dark, dense workspace where the product UI is the only color" or "warm paper, big serif headlines, one photo per screen".
4. **Voice.** How the copy sounds, in a few bullets: person, sentence length, words to avoid, case rules, how buttons and errors are worded. Then three or four real lines that are on brand.
5. **Color.** A table of tokens: name, hex, use. Then where color is allowed and where it never goes ("the accent is for one action per screen, never for decoration").
6. **Type.** Each family and why. Each role (display, section heading, body, small, mono) with size, weight, line height and tracking. Then a short "don't" list.
7. **Layout.** Content width, reading measure, spacing scale, how things are grouped, radii by size, and what every page ends with.
8. **The signature element.** The one thing that makes it recognizable: what it is, how it's made, where it's used, and the rules for using it.
9. **Components.** Each component by its class or component name: what it looks like, its variants, its states and when to use each. Include limits like "two buttons side by side at most".
10. **Motion.** What moves and why, the easing and durations, how much ambient motion there is, and what reduced motion does.
11. **Imagery.** Document one product example, the framing and cues that explain it, the phone and reduced-motion treatments, permitted assets and unsupported claims to avoid.
12. **Accessibility.** Contrast, focus style, keyboard and reduced motion.
13. **Checklist before you ship.** Six to ten checkboxes that catch the common ways work drifts off brand.
14. **Where things live.** A table from each part (tokens, fonts, components, motion) to its file in the code.
15. **References.** The sites the system came from and what each supplied, so a later redesign can go back to the source.

## What makes it good

- **Values, not adjectives.** Hex codes, pixel sizes, weights, easing curves, file paths.
- **Rules with reasons and limits.** "One dark panel per page at most, for the closing call to action" is a rule. "Use dark panels sparingly" is not.
- **Don't lists.** The mistakes a new agent would make, named up front.
- **Real examples.** Copy that's on brand. Components named the way the code names them.
- **Kept current.** When a decision changes, the file changes in the same commit.
- **Short sentences, plain words.** It's read by agents in a hurry.
