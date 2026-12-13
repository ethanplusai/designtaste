const preview = document.querySelector("script[data-sponsor-preview]") !== null;
const local = ["localhost", "127.0.0.1"].includes(location.hostname);
const endpoint =
  (local ? "http://localhost:3000" : "https://ethanplus.ai") +
  "/api/designtaste/sponsors";
const gallery = document.querySelector(".gallery");
const page = document.querySelector(".sp-shell");
const byId = (id) => document.getElementById("sp-" + id);
const date = (t) =>
  new Date(t).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
const asset = (id) =>
  preview ? "/og.jpg" : endpoint + "?image=" + encodeURIComponent(id);
const production = location.origin === "https://designtaste.wtf";
async function request(body) {
  if (preview) {
    if (body)
      throw Error("Preview only. No application or payment was submitted.");
    const now = Date.now();
    return {
      open: true,
      now,
      round: {
        id: "preview",
        start: now + 604800000,
        close: now + 518400000,
        next: 20,
        bids: [],
      },
      campaigns:
        location.search === "?sponsor=paid"
          ? [
              {
                id: "preview",
                name: "DesignTaste · Preview",
                image: "preview",
                url: location.origin + "/sponsor/",
                start: now - 1000,
                end: now + 604800000,
              },
            ]
          : [],
    };
  }
  const result = await fetch(endpoint, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          keepalive: true,
        }
      : {}),
  });
  const data = await result.json();
  if (!result.ok) throw Error(data.error || "Unable to reach sponsorships.");
  return data;
}
function placement() {
  let node,
    active,
    inviteUntil = 0,
    expiry,
    seen = false,
    clicked = false,
    loading = false,
    recheck = 0,
    viewTimer;
  const visible = () => gallery.dataset.sponsor === "on" && !document.hidden;
  const record = (action) => {
    if ((production || local) && !preview)
      request({ action, id: active.id }).catch(() => {});
  };
  const watch = new IntersectionObserver(
    ([entry]) => {
      clearTimeout(viewTimer);
      if (entry.isIntersecting && entry.intersectionRatio >= 0.5 && !seen)
        viewTimer = setTimeout(() => {
          if (
            !seen &&
            visible() &&
            node?.isConnected &&
            active?.end > Date.now()
          ) {
            seen = true;
            record("view");
          }
        }, 1000);
    },
    { threshold: 0.5 },
  );
  function clear() {
    watch.disconnect();
    clearTimeout(viewTimer);
    node?.remove();
    node = null;
  }
  function sync() {
    if (!visible()) {
      clear();
      return;
    }
    if (Date.now() >= (active?.end ?? inviteUntil)) {
      clear();
      if (!loading && Date.now() >= recheck) load();
      return;
    }
    const fifth = gallery.querySelectorAll(".site-card:not([hidden])")[4];
    if (!fifth) {
      clear();
      return;
    }
    if (!node && !active) {
      node = document.createElement("a");
      node.className = "sponsor-card sponsor-invite";
      node.href = "/sponsor/";
      node.innerHTML = `
      <span class="invite-art">
        <strong>Sponsor <br>this spot</strong>
        <span class="invite-action">See availability</span>
      </span>
      <span class="card-caption">One sponsor per week</span>`;
    } else if (!node) {
      node = document.createElement("article");
      node.className = "sponsor-card";
      node.innerHTML =
        '<div class="preview-wrap"><a class="preview" target="_blank" rel="sponsored noopener noreferrer"><img width="640" height="400" alt=""></a></div><div class="card-caption"><a class="site-name" target="_blank" rel="sponsored noopener noreferrer"></a><a href="/sponsor/" class="sponsor-tag">Sponsored</a></div>';
      const img = node.querySelector("img");
      img.src = asset(active.image);
      img.alt = active.name + " sponsored website";
      img.onerror = () => {
        if (node?.contains(img)) {
          clear();
          active = null;
        }
      };
      node.querySelector(".site-name").textContent = active.name;
      for (const link of node.querySelectorAll("[rel]")) {
        link.href = active.url;
        link.onclick = () => {
          if (!clicked && active.end > Date.now()) {
            clicked = true;
            record("click");
          }
        };
      }
      img.onload = () => {
        if (node?.contains(img)) watch.observe(node);
      };
    }
    if (node.nextElementSibling !== fifth) gallery.insertBefore(node, fifth);
  }
  async function load() {
    loading = true;
    recheck = Date.now() + 60000;
    try {
      const { campaigns, open } = await request(),
        now = Date.now();
      const item = campaigns.find((c) => c.start <= now && now < c.end);
      if (item && new URL(item.url).protocol === "https:" && item.image) {
        if (item.id !== active?.id) seen = clicked = false;
        active = item;
        clearTimeout(expiry);
        expiry = setTimeout(() => {
          clear();
          recheck = 0;
          sync();
        }, item.end - now);
        sync();
      } else {
        active = null;
        const next = campaigns.find((c) => c.start > now);
        inviteUntil =
          open === true && !item
            ? Math.min(next?.start ?? Infinity, recheck)
            : 0;
        if (inviteUntil) sync();
        if (next) {
          clearTimeout(expiry);
          expiry = setTimeout(
            () => {
              clear();
              inviteUntil = 0;
              recheck = 0;
              sync();
            },
            next.start - now + 100,
          );
        }
      }
    } catch {
      /* Leave the organic grid intact. */
    } finally {
      loading = false;
    }
  }
  document.addEventListener("dt-grid", sync);
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pageshow", sync);
  sync();
}
function auction() {
  const accessFromURL = new URLSearchParams(location.hash.slice(1)).get(
    "invite",
  );
  if (accessFromURL) history.replaceState(null, "", location.pathname);
  let access = accessFromURL;
  try {
    if (access) sessionStorage.setItem("dt.sponsor", access);
    access = sessionStorage.getItem("dt.sponsor");
  } catch {}
  let timer,
    round,
    offset = 0;
  const feedback = byId("feedback");
  function render(data) {
    const { open, account } = data;
    byId("setup").hidden = false;
    if (account?.card && location.search === "?card=added") {
      feedback.textContent = "Card saved. Confirm a bid when you’re ready.";
      history.replaceState(null, "", location.pathname);
    }
    round = data.round;
    offset = data.now - Date.now();
    const bids = round?.bids || [];
    byId("history").hidden = !data.history?.length;
    byId("history")
      .querySelector("div")
      .replaceChildren(
        ...(data.history || []).map((c) => {
          const p = document.createElement("p");
          p.textContent =
            c.name +
            " · " +
            date(c.start) +
            " · " +
            c.views +
            " views · " +
            c.clicks +
            " clicks";
          return p;
        }),
      );
    const live = open && round && round.close > data.now;
    byId("state").textContent = live
      ? "Next placement"
      : open
        ? "Settling this week’s auction"
        : "Bidding is closed";
    byId("price").firstChild.textContent =
      "$" + (bids.at(-1)?.amount ?? 20) + " ";
    byId("price").querySelector("small").textContent = bids.length
      ? "current bid"
      : "opening bid";
    byId("apply").hidden = byId("cta").hidden = !open || !!account;
    byId("bidder").hidden = !account;
    byId("log").hidden = !bids.length;
    byId("log").querySelector("summary").textContent =
      bids.length + " bid" + (bids.length === 1 ? "" : "s");
    byId("log")
      .querySelector("ol")
      .replaceChildren(
        ...bids
          .slice()
          .reverse()
          .map((b) => {
            const li = document.createElement("li");
            li.textContent = "$" + b.amount + " · " + date(b.time);
            return li;
          }),
      );
    if (round) {
      byId("dates").textContent =
        "Scheduled for " +
        date(round.start) +
        " through " +
        date(round.start + 604800000) +
        ".";
      clearInterval(timer);
      function countdown() {
        const seconds = Math.floor((round.close - Date.now() - offset) / 1000);
        byId("deadline").textContent =
          seconds > 0
            ? "Closes in " +
              Math.floor(seconds / 86400) +
              "d " +
              Math.floor((seconds / 3600) % 24) +
              "h " +
              Math.floor((seconds / 60) % 60) +
              "m " +
              (seconds % 60) +
              "s · Next bid $" +
              round.next
            : "Bidding has ended.";
        if (seconds <= 0) byId("offer").hidden = true;
      }
      countdown();
      timer = setInterval(countdown, 1000);
    }
    if (account) {
      byId("buyer").textContent =
        account.name + (account.leading ? " · You lead this auction" : "");
      const img = document.createElement("img");
      img.src = asset(account.image);
      img.alt = account.name;
      byId("card").replaceChildren(img);
      byId("setup").textContent = account.card
        ? "Update payment card"
        : "Add payment card";
      byId("offer").hidden = !account.card || !live || account.leading;
      byId("offer").reset();
      if (live) {
        byId("agree").textContent =
          "I authorize a one-time charge of $" +
          round.next +
          " USD to my saved card if my bid wins, including if higher bidders fail to pay. My bid is binding. The start may move to protect a full week.";
        byId("offer").querySelector("button").textContent =
          "Place $" + round.next + " bid";
      }
      byId("results").hidden = !account.campaigns.length;
      byId("results")
        .querySelector("div")
        .replaceChildren(
          ...account.campaigns.map((c) => {
            const p = document.createElement("p");
            p.textContent =
              date(c.start) +
              " to " +
              date(c.end) +
              " · $" +
              c.amount +
              " · " +
              (c.views || 0) +
              " views · " +
              (c.clicks || 0) +
              " clicks";
            return p;
          }),
        );
    }
  }
  if (preview) {
    byId("form").querySelector("button").disabled = true;
    byId("result").textContent =
      "Preview only. Applications and payments are disabled.";
    byId("cta").textContent = "Preview application";
    feedback.textContent = "Preview only. No live bids.";
  }
  async function refresh() {
    try {
      render(await request(access ? { action: "account", access } : undefined));
    } catch {
      byId("state").textContent = access
        ? "Invitation unavailable. Check your latest email."
        : "Bidding is unavailable.";
      if (access) byId("bidder").hidden = false;
      byId("setup").hidden = true;
    }
  }
  const application = byId("form");
  const code = application.elements.namedItem("code");
  const email = application.elements.namedItem("email");
  function resetCode() {
    byId("code").hidden = byId("resend").hidden = code.disabled = true;
    code.value = "";
    application.querySelector("button").textContent = "Email me a code";
    byId("result").textContent = "";
  }
  email.oninput = resetCode;
  byId("resend").onclick = () => {
    resetCode();
    application.requestSubmit();
  };
  byId("form").onsubmit = async (event) => {
    event.preventDefault();
    const form = event.target,
      btn = form.querySelector("button");
    btn.disabled = true;
    try {
      if (code.disabled) {
        const mailbox = email.value;
        await request({ action: "verify", email: mailbox });
        if (email.value === mailbox) {
          byId("code").hidden = byId("resend").hidden = code.disabled = false;
          btn.textContent = "Request review";
          byId("result").textContent =
            "Check your inbox. Paste the code within 15 minutes to send your application.";
          code.focus();
        }
        btn.disabled = false;
        return;
      }
      await request({
        action: "apply",
        ...Object.fromEntries(new FormData(form)),
      });
      byId("result").textContent =
        "Request received. We’ll email you if your site is approved.";
      form.hidden = true;
    } catch (e) {
      byId("result").textContent = e.message;
      btn.disabled = false;
    }
  };
  byId("leave").onclick = () => {
    sessionStorage.removeItem("dt.sponsor");
    location.replace("/sponsor/");
  };
  byId("setup").onclick = async (e) => {
    e.target.disabled = true;
    try {
      const { url } = await request({ action: "setup", access });
      if (new URL(url).origin !== "https://checkout.stripe.com")
        throw Error("Checkout unavailable.");
      location.assign(url);
    } catch (err) {
      feedback.textContent = err.message;
      e.target.disabled = false;
    }
  };
  byId("offer").onsubmit = async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("button");
    btn.disabled = true;
    try {
      render(
        await request({
          action: "bid",
          access,
          amount: round.next,
          round: round.id,
          consent: true,
        }),
      );
      feedback.textContent = "Bid confirmed.";
    } catch (err) {
      feedback.textContent = err.message;
      await refresh();
    } finally {
      btn.disabled = false;
    }
  };
  if (location.search === "?card=added") {
    feedback.textContent =
      "Checking your card. Refresh if it takes more than a few seconds.";
    setTimeout(() => {
      if (location.search === "?card=added") refresh();
    }, 3500);
  }
  refresh();
  // Do not reset consent while a bidder is reviewing the amount.
  setInterval(() => {
    if (
      !document.hidden &&
      !byId("offer").querySelector("input").checked &&
      !preview &&
      !byId("offer").querySelector("button").disabled
    )
      refresh();
  }, 60000);
}
if (gallery && typeof IntersectionObserver !== "undefined") placement();
if (page) auction();
