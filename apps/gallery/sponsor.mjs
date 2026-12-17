import { shell } from "./render.mjs";

export function sponsorPage() {
  return shell(
    `<div class="sp-shell">
 <h1>Sponsor DesignTaste.</h1>
 <p class="sp-lede">One homepage card. Seven days in the fifth spot.</p>
 <div class="sp-layout">
 <div class="sp-studio">
 <div id="sp-card" class="sponsor-art" aria-label="Live card preview"></div>
 <p class="sp-caption">Card preview · Homepage only</p></div>
 <div class="sp-auction">
 <p id="sp-state">Checking availability</p>
 <h2 id="sp-price">$20 <small>opening bid</small></h2>
 <p id="sp-dates">One exclusive placement for 168 hours.</p>
 <p id="sp-deadline"></p>
 <details id="sp-log" hidden><summary>Bid history</summary><ol></ol></details>
 <div id="sp-apply" hidden>
 <form id="sp-form">
 <label>Website<input name="url" type="text" inputmode="url" required placeholder="yourdomain.com" maxlength="180" autocomplete="url" autocapitalize="none" spellcheck="false"></label>
 <label>Card title<input name="name" required minlength="2" maxlength="28" placeholder="Your product" autocomplete="organization"></label>
 <label>Email<input name="email" type="email" required maxlength="254" autocomplete="email" placeholder="you@company.com"></label>
 <button id="sp-cta" class="btn btn-primary" type="submit">Continue to billing</button>
 <p id="sp-terms">Save your card now. Confirm your bid separately. We review new sites, custom titles and unmatched email domains before bidding.</p>
 </form>
 <form id="sp-confirm" hidden>
 <label>Check your inbox<input name="code" required autocomplete="one-time-code" spellcheck="false" maxlength="24" minlength="24" placeholder="Verification code"></label>
 <button type="submit" class="btn btn-primary">Verify email</button>
 <button id="sp-resend" type="button" class="btn btn-ghost">Resend code</button>
 <button id="sp-reset" type="button" class="btn btn-ghost">Start over</button>
 </form><p role="status" id="sp-result"></p>
 </div>
 <div id="sp-bidder" hidden>
 <p id="sp-buyer"></p><button id="sp-setup" class="btn btn-ghost">Add payment card</button>
 <form id="sp-offer" hidden><label><input type="checkbox" required> <span id="sp-agree"></span></label>
 <button class="btn btn-primary" type="submit">Confirm bid</button></form>
 <button type="button" id="sp-leave">Exit sponsor session</button>
 </div>
 <form id="sp-billing" hidden>
 <div class="sp-billing-head"><h3>Billing details</h3><button type="button" id="sp-back">Back</button></div>
 <div class="sp-billing-summary"><span id="sp-billing-name"></span><strong>$0 today</strong></div>
 <div id="sp-payment"></div>
 <p>Stripe securely saves your card for DesignTaste. You’ll confirm your bid separately. We charge only if you win, including if a higher bidder fails to pay.</p>
 <button class="btn btn-primary" type="submit" id="sp-save-card" disabled>Save card</button>
 </form>
 <p id="sp-feedback" role="status"></p>
 </div>
 </div>
 <div class="sp-steps">
 <div><h2>Your card</h2><p>Preview your title and homepage. Save your billing details with Stripe and verify your email. An exact library title and homepage with a matching company email can bid immediately. We email a private link after reviewing other cards.</p></div>
 <div><h2>Open bidding</h2><p>Bids start at $20, then $30, $50, $75 and $100. Each step after that adds $25. A bid in the final five minutes adds five minutes.</p></div>
 <div><h2>A full week</h2><p>Your week starts only after Stripe confirms the winning payment. If payment fails, they have 12 hours to update their card before the next highest bidder gets the spot. A delayed start still gets seven days.</p></div>
 </div>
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
