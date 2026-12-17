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
    if (body) throw Error("Preview only. No payment or bid was submitted.");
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
                name: "DesignTaste",
                template: true,
                url: "https://designtaste.wtf/",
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
function paintCard(target, name, host) {
  target.classList.add("sponsor-art");
  target.replaceChildren();
  for (const [kind, text] of [
    ["label", "Sponsored"],
    ["title", name],
    ["host", host],
  ]) {
    const line = document.createElement("span");
    line.className = "art-" + kind;
    if (kind === "title" && name.length > 12)
      line.classList.add(name.length > 19 ? "long" : "medium");
    line.textContent = text;
    target.append(line);
  }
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
      if (active.template) {
        paintCard(
          node.querySelector(".preview"),
          active.name,
          new URL(active.url).hostname,
        );
        watch.observe(node);
      } else {
        img.src = asset(active.image);
        img.alt = active.name + " sponsored website";
        img.onerror = () => {
          if (node?.contains(img)) {
            clear();
            active = null;
          }
        };
        img.onload = () => {
          if (node?.contains(img)) watch.observe(node);
        };
      }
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
      if (
        item &&
        new URL(item.url).protocol === "https:" &&
        (item.image || item.template)
      ) {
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
  let demo,
    timer,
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
    byId("apply").hidden = (!live && !checkoutId) || !!account;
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
        if (seconds <= 0) {
          byId("offer").hidden = true;
          if (!checkoutId) byId("apply").hidden = true;
        }
      }
      countdown();
      timer = setInterval(countdown, 1000);
    }
    if (account) {
      byId("buyer").textContent =
        account.name + (account.leading ? " · You lead this auction" : "");
      if (account.template) {
        paintCard(byId("card"), account.name, new URL(account.url).hostname);
      } else {
        const img = document.createElement("img");
        img.src = asset(account.image);
        img.alt = account.name;
        byId("card").replaceChildren(img);
      }
      byId("setup").hidden = preview;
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
  const form = byId("form"),
    verify = byId("confirm"),
    result = byId("result"),
    cta = byId("cta");
  const title = form.elements.namedItem("name"),
    website = form.elements.namedItem("url");
  function destination() {
    const raw = website.value.trim();
    try {
      const url = new URL(/^https?:/i.test(raw) ? raw : "https://" + raw);
      if (
        url.protocol === "https:" &&
        !url.username &&
        !url.password &&
        !url.port &&
        url.pathname === "/" &&
        !url.search &&
        !url.hash &&
        url.hostname.length <= 52 &&
        /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(
          url.hostname,
        ) &&
        !/\.(local|localhost|internal|test|invalid|example|onion|lan)$/.test(
          url.hostname,
        )
      )
        return url;
    } catch {}
  }
  function compose() {
    website.setCustomValidity("");
    title.setCustomValidity("");
    paintCard(
      byId("card"),
      title.value.trim() || "Your product",
      destination()?.hostname || "yourdomain.com",
    );
  }
  form.oninput = compose;
  compose();
  if (preview) {
    cta.textContent = "Preview checkout";
    form.elements.namedItem("email").required = false;
    form.elements.namedItem("email").placeholder = "Optional in this demo";
    byId("terms").textContent =
      "Try the card and bid flow. This preview skips Stripe, email verification and review.";
    feedback.textContent = "";
  }
  let checkoutId;
  try {
    const draft = JSON.parse(sessionStorage.getItem("dt.checkout") || "null");
    if (draft && !access && !preview) {
      title.value = draft.name;
      website.value = draft.url;
      compose();
      if (location.search === "?card=saved") checkoutId = draft.session;
    }
  } catch {}
  async function finish(code) {
    const button = verify.querySelector("button");
    button.disabled = byId("resend").disabled = true;
    form.hidden = true;
    verify.hidden = false;
    result.textContent = "Checking with Stripe…";
    try {
      const data = await request({
        action: "finish",
        session: checkoutId,
        code,
      });
      if (data.verify) {
        result.textContent =
          "Card saved. Enter the code we emailed you within 15 minutes.";
        return;
      }
      if (!data.pending && !data.returning && !data.access)
        throw Error("Could not verify this checkout.");
      sessionStorage.removeItem("dt.checkout");
      history.replaceState(null, "", location.pathname);
      verify.hidden = true;
      if (data.returning) {
        result.textContent =
          "You already have a sponsor card. Check your email for a new private link to manage billing and bid. Your existing payment method is unchanged.";
        return;
      }
      if (data.pending) {
        result.textContent =
          "Card saved. We'll check your title and homepage and email your bidding link. No bid or charge yet.";
        return;
      }
      access = data.access;
      sessionStorage.setItem("dt.sponsor", access);
      feedback.textContent = "Card saved. Confirm your bid below.";
      await refresh();
    } catch (error) {
      result.textContent = error.message;
    } finally {
      button.disabled = byId("resend").disabled = false;
    }
  }
  verify.onsubmit = (event) => {
    event.preventDefault();
    finish(verify.elements.namedItem("code").value.trim());
  };
  byId("resend").onclick = () => finish();
  byId("reset").onclick = () => {
    sessionStorage.removeItem("dt.checkout");
    location.replace("/sponsor/");
  };
  const billing = byId("billing"),
    saveCard = byId("save-card"),
    back = byId("back"),
    mount = byId("payment");
  let payment, actions, stripeLoad;
  function loadStripe() {
    if (window.Stripe) return Promise.resolve();
    if (!stripeLoad)
      stripeLoad = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://js.stripe.com/endive/stripe.js";
        script.onload = resolve;
        script.onerror = () => {
          stripeLoad = null;
          script.remove();
          reject(
            Error(
              "Stripe could not load. Check your connection and try again.",
            ),
          );
        };
        document.head.append(script);
      });
    return stripeLoad;
  }
  function closeBilling() {
    payment?.destroy();
    payment = actions = null;
    mount.replaceChildren();
    billing.hidden = true;
    byId("apply").hidden = !!access;
    byId("bidder").hidden = !access;
    cta.disabled = byId("setup").disabled = false;
    feedback.textContent = "";
  }
  back.onclick = () => {
    closeBilling();
    (access ? byId("setup") : cta).focus();
  };
  async function showBilling(data, draft) {
    feedback.textContent = "";
    saveCard.disabled = true;
    back.disabled = true;
    byId("apply").hidden = byId("bidder").hidden = true;
    billing.hidden = false;
    byId("billing-name").textContent = draft?.name || byId("buyer").textContent;
    if (preview) {
      demo = {
        ...draft,
        template: true,
        card: true,
        leading: false,
        campaigns: [],
      };
      mount.innerHTML =
        '<div class="sp-test-card"><strong>Test Visa</strong><span>•••• 4242</span></div>';
      saveCard.textContent = "Save demo card";
      feedback.textContent = "Preview only. No payment details are collected.";
      back.disabled = saveCard.disabled = false;
      return;
    }
    try {
      if (!data.session || !data.clientSecret || !data.publishableKey)
        throw Error("Card setup unavailable.");
      if (draft)
        sessionStorage.setItem(
          "dt.checkout",
          JSON.stringify({ ...draft, session: data.session }),
        );
      await loadStripe();
      const sdk = window.Stripe(data.publishableKey).initCheckoutElementsSdk({
        clientSecret: data.clientSecret,
        elementsOptions: {
          appearance: {
            theme: "night",
            variables: {
              colorPrimary: "#ffffff",
              colorBackground: "#18181a",
              colorText: "#f5f5f5",
              colorTextSecondary: "#aaaab0",
              colorDanger: "#ff9090",
              fontFamily: "Arial, sans-serif",
              borderRadius: "10px",
              spacingUnit: "4px",
            },
            rules: {
              ".Input": { boxShadow: "none", border: "1px solid #39393c" },
              ".Input:focus": { borderColor: "#fff", boxShadow: "none" },
            },
          },
        },
      });
      const loaded = await sdk.loadActions();
      if (loaded.type === "error") throw Error(loaded.error.message);
      actions = loaded.actions;
      payment = sdk.createPaymentElement({
        layout: { type: "accordion", defaultCollapsed: false },
        wallets: { link: "never" },
      });
      payment.on("ready", () => {
        saveCard.disabled = false;
      });
      payment.on("loaderror", () => {
        feedback.textContent =
          "Unable to load card fields. Go back and try again.";
      });
      payment.mount(mount);
      billing.dataset.session = data.session;
    } catch (err) {
      closeBilling();
      throw err;
    } finally {
      back.disabled = false;
    }
  }
  billing.onsubmit = async (e) => {
    e.preventDefault();
    if (saveCard.disabled) return;
    if (preview) {
      closeBilling();
      render({ ...(await request()), account: demo });
      feedback.textContent = "Demo card saved. Confirm your test bid below.";
      return;
    }
    saveCard.disabled = back.disabled = true;
    feedback.textContent = "Saving your card…";
    try {
      const response = await actions.confirm({ redirect: "if_required" });
      if (response.type === "error") throw Error(response.error.message);
      const session = billing.dataset.session;
      closeBilling();
      if (access) {
        location.replace("/sponsor/?card=added");
      } else {
        checkoutId = session;
        history.replaceState(null, "", "/sponsor/?card=saved");
        await finish();
      }
    } catch (error) {
      feedback.textContent = error.message;
    } finally {
      saveCard.disabled = back.disabled = false;
    }
  };
  form.onsubmit = async (event) => {
    event.preventDefault();
    const url = destination();
    if (!url)
      website.setCustomValidity(
        "Use a public HTTPS homepage without a path or tracking parameters.",
      );
    if (title.value.trim().length < 2 || /[<>\p{C}]/u.test(title.value))
      title.setCustomValidity("Enter a short product title.");
    if (!form.reportValidity()) return;
    const draft = { name: title.value.trim(), url: url.href };
    if (preview) return showBilling(null, draft);
    result.textContent = "";
    cta.disabled = true;
    try {
      sessionStorage.setItem("dt.checkout", JSON.stringify(draft));
      const data = await request({
        action: "checkout",
        ...draft,
        email: form.elements.namedItem("email").value,
      });
      await showBilling(data, draft);
    } catch (error) {
      result.textContent = error.message;
      cta.disabled = false;
    }
  };
  if (checkoutId) finish();
  else if (location.search === "?card=saved")
    feedback.textContent =
      "Return in the same tab you used to start checkout. No bid was placed.";
  else if (location.search === "?card=cancelled")
    feedback.textContent = "Checkout cancelled. No bid was placed.";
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
  byId("leave").onclick = () => {
    sessionStorage.removeItem("dt.sponsor");
    location.replace("/sponsor/");
  };
  byId("setup").onclick = async (e) => {
    e.target.disabled = true;
    try {
      await showBilling(await request({ action: "setup", access }));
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
      if (demo) {
        const data = await request();
        render({
          ...data,
          account: { ...demo, leading: true },
          round: {
            ...round,
            bids: [{ amount: round.next, time: Date.now() }],
            next: 30,
          },
        });
        feedback.textContent =
          "Demo bid confirmed. No payment or live bid was made.";
        return;
      }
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
      billing.hidden &&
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
