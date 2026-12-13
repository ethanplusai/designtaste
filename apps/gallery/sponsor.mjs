import { shell } from "./render.mjs";

export function sponsorPage(sites) {
  const posters = sites
    .slice(0, 8)
    .map(
      (s) =>
        `<img width="320" height="200" alt="" src="/images/${s.id}-thumb.jpg">`,
    );
  posters.splice(
    4,
    0,
    '<div class="sp-placement" id="sp-card">Your site<small>Sponsored</small></div>',
  );
  return shell(
    `<div class="sp-shell">
 <h1>Sponsor DesignTaste.</h1>
 <p class="sp-lede">One card in the gallery. Seven days in the fifth spot.</p>
 <div class="sp-layout">
 <div><div class="sp-preview" aria-label="Example homepage placement">${posters.join("")}</div>
 <p class="sp-caption">Placement preview · Default homepage only</p></div>
 <div class="sp-auction">
 <p id="sp-state">Checking availability</p>
 <h2 id="sp-price">$20 <small>opening bid</small></h2>
 <p id="sp-dates">One exclusive placement for 168 hours.</p>
 <p id="sp-deadline"></p>
 <details id="sp-log" hidden><summary>Bid history</summary><ol></ol></details>
 <a class="btn btn-primary" id="sp-cta" href="#sp-apply" hidden>Apply to sponsor</a>
 <div id="sp-bidder" hidden>
 <p id="sp-buyer"></p><button id="sp-setup" class="btn btn-ghost">Add payment card</button>
 <form id="sp-offer" hidden><label><input type="checkbox" required> <span id="sp-agree"></span></label>
 <button class="btn btn-primary" type="submit">Confirm bid</button></form>
 <button type="button" id="sp-leave">Exit sponsor session</button>
 </div>
 <p id="sp-feedback" role="status"></p>
 </div>
 </div>
 <div class="sp-steps">
 <div><h2>Editorial review</h2><p>Send your website for review. We choose the screenshot and email approved sponsors a private bidding link.</p></div>
 <div><h2>Open bidding</h2><p>Bids start at $20, then $30, $50, $75 and $100. Each step after that adds $25. A bid in the final five minutes adds five minutes.</p></div>
 <div><h2>A full week</h2><p>Stripe charges the winning bidder. If payment fails, they have 12 hours to update their card before the next highest bidder gets the spot. A delayed start still gets seven days.</p></div>
 </div>
 <section id="sp-apply" hidden>
 <h2>Apply to sponsor</h2>
 <form id="sp-form">
 <label>Product name<input name="name" required minlength="2" maxlength="60" autocomplete="organization"></label>
 <label>Website<input name="url" type="url" pattern="https://.*" placeholder="https://" required maxlength="350"></label>
 <label>Work email<input name="email" type="email" required maxlength="254" autocomplete="email"></label>
 <button class="btn btn-primary" type="submit">Email me a code</button>
 <label id="sp-code" hidden>Verification code<input name="code" required disabled autocomplete="one-time-code" spellcheck="false" maxlength="24" minlength="24"></label>
 <button id="sp-resend" type="button" class="btn btn-ghost" hidden>Resend code</button>
 </form><p role="status" id="sp-result"></p>
 <p>We use this information to review your site and send sponsorship updates. Applying is free.</p>
 </section>
 <section id="sp-history" hidden><h2>Past sponsors</h2><div></div></section>
 <section id="sp-results" hidden><h2>Campaigns</h2><div></div></section>
 <section><h2>What’s included</h2><p>A labeled card links directly to your site. Sponsorship never changes organic rankings, search results, saved collections or agent recommendations. We publish aggregate views and clicks after each campaign. A view counts when at least half the card is visible for a second. Traffic is not guaranteed. If the placement goes offline, we restore missed time. Contact <a href="mailto:e@ethanplus.ai">e@ethanplus.ai</a> for help.</p></section>
 </div>`,
    {
      title: "Sponsor DesignTaste",
      path: "/sponsor/",
      description:
        "Bid on an exclusive week in the DesignTaste gallery. One sponsored card, starting at $20.",
    },
  );
}
