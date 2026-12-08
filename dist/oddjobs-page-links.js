const pages = new Set(["/", "/about", "/search", "/sona", "/research", "/staking", "/ai-market"]);
const pagePath = location.pathname.replace(/\/$/, "") || "/";
const unavailable = "#feature-unavailable";
const walletAction = /^(trade|stake|unstake|governance)$/i;
const providers = [
  { name: "Google", logo: "google", strategy: "oauth_google", providers: ["google"] },
  { name: "X", logo: "x", strategy: "oauth_x", providers: ["x", "twitter", "twitter_v2"] },
  { name: "MetaMask", logo: "metamask" },
  { name: "Email" },
  { name: "GitHub", logo: "github", strategy: "oauth_github", providers: ["github"] },
];
const clerkDomain = "capital-vulture-8609.clerk.accounts.dev";
const clerkSignUp = "https://capital-vulture-8609.accounts.dev/sign-up";
const clerkAccount = "https://capital-vulture-8609.accounts.dev/user";
const returnMarker = "oddjobs_sign_in";
const enrollmentKey = "oddjobs:sign-in-methods";
const enrollmentAge = 30 * 60 * 1000;
let clerkReady;
let accountState = "checking";

function loadClerkScript(path, publishableKey) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://" + clerkDomain + path;
    script.crossOrigin = "anonymous";
    if (publishableKey) script.dataset.clerkPublishableKey = publishableKey;
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      reject(new Error("Clerk could not load"));
    };
    document.head.append(script);
  });
}

function loadClerk() {
  if (!clerkReady) {
    clerkReady = (async () => {
      const publishableKey = "pk_test_" + btoa(clerkDomain + "$");
      if (!window.__internal_ClerkUICtor) await loadClerkScript("/npm/@clerk/ui@1/dist/ui.browser.js");
      if (!window.Clerk) await loadClerkScript("/npm/@clerk/clerk-js@6/dist/clerk.browser.js", publishableKey);
      await window.Clerk.load({ ui: { ClerkUI: window.__internal_ClerkUICtor } });
      return window.Clerk;
    })().catch((error) => {
      clerkReady = null;
      throw error;
    });
  }
  return clerkReady;
}

function clerkReturnUrl() {
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set(returnMarker, "1");
  return url.href;
}

function readEnrollment() {
  try {
    const plan = JSON.parse(sessionStorage.getItem(enrollmentKey));
    if (!plan || !Number.isFinite(plan.started) || Date.now() - plan.started > enrollmentAge) return null;
    if (!Array.isArray(plan.methods) || plan.methods.length < 1 || plan.methods.length > 3) return null;
    if (new Set(plan.methods).size !== plan.methods.length || plan.methods.some((name) => !providers.some((provider) => provider.name === name))) return null;
    return plan;
  } catch {
    return null;
  }
}

function saveEnrollment(plan) {
  try {
    sessionStorage.setItem(enrollmentKey, JSON.stringify(plan));
    return true;
  } catch {
    return false;
  }
}

function providerLinked(user, method) {
  if (method.name === "Email") {
    return user.emailAddresses.some((email) => email.verification?.status === "verified");
  }
  if (method.name === "MetaMask") {
    return user.web3Wallets.some((wallet) =>
      wallet.verification?.status === "verified" && wallet.verification.strategy === "web3_metamask_signature"
    );
  }
  return user.externalAccounts.some((account) =>
    method.providers.includes(account.provider.replace(/^oauth_/, "")) && account.verification?.status === "verified"
  );
}

function showLinkSteps(clerk, plan) {
  if (!clerk.user || (plan.userId && plan.userId !== clerk.user.id)) return false;
  if (document.querySelector("#oddjobs-link-steps")) return true;

  plan.userId = clerk.user.id;
  saveEnrollment(plan);
  const methods = plan.methods.map((name) => providers.find((provider) => provider.name === name));
  const dialog = document.createElement("dialog");
  dialog.id = "oddjobs-link-steps";
  dialog.setAttribute("aria-labelledby", "oddjobs-link-title");
  dialog.innerHTML = `
    <form method="dialog"><button class="oddjobs-signup-close" aria-label="Close linking steps">×</button></form>
    <h2 id="oddjobs-link-title">Link sign-in methods</h2>
    <p class="oddjobs-link-intro">Add more ways to sign in to this Oddjobs account.</p>
    <ol class="oddjobs-link-list"></ol>
    <p class="oddjobs-link-status" role="status"></p>
    <button type="button" class="oddjobs-signup-continue"></button>
    <a class="oddjobs-link-profile" href="${clerkAccount}" target="_blank" rel="noopener">Open Clerk profile</a>
  `;

  const list = dialog.querySelector(".oddjobs-link-list");
  const status = dialog.querySelector(".oddjobs-link-status");
  const action = dialog.querySelector("button.oddjobs-signup-continue");
  const profile = dialog.querySelector(".oddjobs-link-profile");
  let next;
  let refreshPending = false;
  let profilePending = false;

  function render(user) {
    const linked = methods.map((method) => providerLinked(user, method));
    const current = linked.indexOf(false);
    next = methods[current];
    list.replaceChildren(...methods.map((method, index) => {
      const row = document.createElement("li");
      const name = document.createElement("strong");
      const label = document.createElement("span");
      row.dataset.state = linked[index] ? "linked" : index === current ? "next" : "waiting";
      name.textContent = method.name;
      label.textContent = linked[index] ? "Linked" : index === current ? "Next" : "Pending";
      row.append(name, label);
      return row;
    }));
    profile.hidden = !next;
    action.textContent = !next ? "Done" : profilePending || !next.strategy ? "Check " + next.name : "Link " + next.name;
    if (!next) status.textContent = "All selected methods are linked.";
    else if (!profilePending) status.textContent = next.strategy
      ? "Continue with " + next.name + " to link it."
      : "Add " + next.name + " in your Clerk profile, then return here.";
  }

  async function refresh() {
    if (!dialog.open || refreshPending || !clerk.user || clerk.user.id !== plan.userId) return;
    refreshPending = true;
    try {
      const previous = next;
      const user = await clerk.user.reload();
      if (!dialog.open || clerk.user?.id !== plan.userId) return;
      if (previous && providerLinked(user, previous)) profilePending = false;
      render(user);
    } catch {
      status.textContent = "Could not check your links. Try again.";
    } finally {
      refreshPending = false;
    }
  }

  action.addEventListener("click", async () => {
    if (!next) {
      dialog.close();
      return;
    }
    if (!clerk.isSignedIn || clerk.user?.id !== plan.userId) {
      dialog.close();
      showStatus("Account changed", "Sign in to the account that started these steps.");
      return;
    }
    if (profilePending || !next.strategy) {
      await refresh();
      return;
    }
    action.disabled = true;
    try {
      const account = await clerk.user.createExternalAccount({
        strategy: next.strategy,
        redirectUrl: clerkReturnUrl(),
      });
      const destination = account.verification?.externalVerificationRedirectURL;
      if (destination && new URL(destination).protocol === "https:") {
        location.assign(destination);
        return;
      }
      await refresh();
    } catch {
      profilePending = true;
      render(clerk.user);
      status.textContent = "Open your Clerk profile to complete this link.";
    } finally {
      action.disabled = false;
    }
  });

  profile.addEventListener("click", (event) => {
    if (!clerk.isSignedIn || clerk.user?.id !== plan.userId) {
      event.preventDefault();
      dialog.close();
      showStatus("Account changed", "Sign in to the account that started these steps.");
      return;
    }
    profilePending = true;
    render(clerk.user);
    status.textContent = "Complete the link in Clerk, then return here.";
  });
  const refreshOnReturn = () => {
    if (profilePending && !document.hidden) refresh();
  };
  document.addEventListener("visibilitychange", refreshOnReturn);
  window.addEventListener("focus", refreshOnReturn);
  dialog.addEventListener("close", () => {
    document.removeEventListener("visibilitychange", refreshOnReturn);
    window.removeEventListener("focus", refreshOnReturn);
    dialog.remove();
  }, { once: true });

  render(clerk.user);
  document.body.append(dialog);
  dialog.showModal();
  refresh();
  return true;
}

const signupControl = "a[href], button";

function decorateSignup(control) {
  if (!control.hasAttribute("data-oddjobs-signup") && !/^connect wallet$/i.test(control.textContent.trim())) return;
  control.dataset.oddjobsSignup = "true";
  control.setAttribute("aria-haspopup", "dialog");
  if (accountState === "checking") control.setAttribute("aria-busy", "true");
  else control.removeAttribute("aria-busy");

  const label = accountState === "guest" ? "Sign up" : "Account";
  const walker = document.createTreeWalker(control, NodeFilter.SHOW_TEXT);
  for (let text = walker.nextNode(); text; text = walker.nextNode()) {
    const updated = text.data.replace(/^(\s*)(?:connect wallet|sign up|account)(\s*)$/i, "$1" + label + "$2");
    if (updated !== text.data) text.data = updated;
  }
  control.querySelectorAll('img[alt]:not([alt=""])').forEach((image) => { image.alt = ""; });
}

function setAccountState(state) {
  if (accountState === state) return;
  accountState = state;
  document.querySelectorAll("[data-oddjobs-signup]").forEach(decorateSignup);
}

function showSignup() {
  let dialog = document.querySelector("#oddjobs-signup");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "oddjobs-signup";
    dialog.setAttribute("aria-labelledby", "oddjobs-signup-title");
    dialog.innerHTML = `
      <form method="dialog"><button class="oddjobs-signup-close" aria-label="Close sign-up options">×</button></form>
      <h2 id="oddjobs-signup-title">Choose your sign-in</h2>
      <div class="oddjobs-reel-cabinet">
        <div class="oddjobs-reels" role="group" aria-label="Sign-in slots"></div>
        <p class="oddjobs-reel-status" aria-live="polite"></p>
      </div>
      <div class="oddjobs-provider-choices" role="group" aria-label="Choose a sign-in provider"></div>
      <div class="oddjobs-protection">
        <div><strong>Takeover checks</strong><span>Live sign-in: 1 required</span></div>
        <div class="oddjobs-projection">
          <span class="oddjobs-check-bars" aria-hidden="true"><i></i><i></i><i></i></span>
          <span class="oddjobs-check-count" aria-live="polite"></span>
        </div>
      </div>
      <button class="oddjobs-reel-submit" type="button" disabled>Submit</button>
      <a class="oddjobs-signup-continue" hidden></a>
    `;

    const cabinet = dialog.querySelector(".oddjobs-reel-cabinet");
    const reels = dialog.querySelector(".oddjobs-reels");
    const choices = dialog.querySelector(".oddjobs-provider-choices");
    const status = dialog.querySelector(".oddjobs-reel-status");
    const submit = dialog.querySelector(".oddjobs-reel-submit");
    const continueLink = dialog.querySelector(".oddjobs-signup-continue");
    const checkCount = dialog.querySelector(".oddjobs-check-count");
    const checkBars = [...dialog.querySelectorAll(".oddjobs-check-bars i")];
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const picks = [null, null, null];
    let active = 0;
    let state = "choosing";

    function providerTile(provider) {
      const tile = document.createElement("span");
      tile.className = "oddjobs-reel-symbol";
      if (provider) {
        const logo = provider.logo ? new Image(34, 34) : document.createElement("span");
        if (provider.logo) {
          logo.alt = "";
          logo.src = "/auth-logos/" + provider.logo + ".png";
        } else {
          logo.className = "oddjobs-email-mark";
          logo.setAttribute("aria-hidden", "true");
          logo.textContent = "✉";
        }
        const label = document.createElement("span");
        label.textContent = provider.name;
        tile.append(logo, label);
      } else {
        tile.textContent = "＋";
        tile.classList.add("oddjobs-reel-empty");
      }
      return tile;
    }

    const slots = picks.map((_, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "oddjobs-reel-slot";
      button.innerHTML = '<span class="oddjobs-reel-label">Slot ' + (index + 1) + '</span><span class="oddjobs-reel-window" aria-hidden="true"></span>';
      button.addEventListener("click", () => {
        active = index;
        state = "choosing";
        render();
      });
      reels.append(button);
      return button;
    });

    const options = providers.map((provider) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "oddjobs-provider-choice";
      button.append(providerTile(provider));
      button.addEventListener("click", async (event) => {
        if (state !== "choosing" || active < 0) return;
        const slot = active;
        picks[slot] = provider;
        state = "spinning";
        render();

        if (!reducedMotion.matches) await spinSlot(slots[slot], slot).catch(() => {});

        active = picks.indexOf(null);
        state = "choosing";
        render();
        if (!dialog.open) return;
        if (active < 0) submit.focus();
        else if (event.detail === 0) options.find((option) => !option.button.disabled)?.button.focus();
        else slots[active].focus();
      });
      choices.append(button);
      return { button, provider };
    });

    function render() {
      const spinning = state === "spinning";
      const settled = state === "settled";
      cabinet.dataset.state = state;
      const selectedCount = picks.filter(Boolean).length;
      checkCount.textContent = selectedCount > 0 ? selectedCount + " if all required" : "Select a provider";
      checkBars.forEach((bar, index) => { bar.dataset.filled = String(index < selectedCount); });
      slots.forEach((button, index) => {
        const pick = picks[index];
        button.setAttribute("aria-label", "Slot " + (index + 1) + (pick ? ": " + pick.name : ": empty"));
        button.setAttribute("aria-pressed", String(index === active && state === "choosing"));
        button.disabled = spinning;
        button.dataset.filled = String(Boolean(pick) && !(spinning && index === active));
        if (!spinning) button.querySelector(".oddjobs-reel-window").replaceChildren(providerTile(pick));
      });
      for (const { button, provider } of options) {
        const assignedSlot = picks.indexOf(provider);
        button.disabled = state !== "choosing" || active < 0 || (assignedSlot >= 0 && assignedSlot !== active);
        button.setAttribute("aria-pressed", String(picks[active] === provider));
      }
      submit.hidden = settled;
      submit.disabled = spinning || !picks.some(Boolean);
      continueLink.hidden = !settled;
      if (spinning) status.textContent = "Spinning slot " + (active + 1);
      else if (settled) status.textContent = "Ready to sign in";
      else if (active < 0) status.textContent = "Ready to submit";
      else status.textContent = "Choose slot " + (active + 1) + (picks.some(Boolean) ? " · Optional" : "");
    }

    function spinSlot(button, index) {
      const reel = button.querySelector(".oddjobs-reel-window");
      const track = document.createElement("span");
      track.className = "oddjobs-reel-strip";
      const cycles = 2;
      for (let step = 0; step < providers.length * cycles; step++) {
        track.append(providerTile(providers[(step + index) % providers.length]));
      }
      track.append(providerTile(picks[index]));
      reel.replaceChildren(track);
      const distance = reel.clientHeight * (track.childElementCount - 1);
      return track.animate(
        [{ transform: "translateY(0)" }, { transform: "translateY(-" + distance + "px)" }],
        { duration: 500, easing: "cubic-bezier(.15,.63,.21,1)", fill: "forwards" },
      ).finished;
    }

    submit.addEventListener("click", () => {
      if (state !== "choosing" || !picks.some(Boolean)) return;
      const selected = picks.find(Boolean);
      continueLink.textContent = "Continue with " + selected.name;
      const portal = new URL(clerkSignUp);
      portal.searchParams.set("redirect_url", clerkReturnUrl());
      continueLink.href = portal.href;
      continueLink.referrerPolicy = "origin";
      state = "settled";
      render();
      if (dialog.open) continueLink.focus();
    });

    continueLink.addEventListener("click", async (event) => {
      event.preventDefault();
      if (continueLink.getAttribute("aria-busy") === "true") return;
      continueLink.setAttribute("aria-busy", "true");
      const title = continueLink.textContent;
      continueLink.textContent = "Opening sign-in…";
      try {
        const clerk = await loadClerk();
        const methods = picks.filter(Boolean).map((provider) => provider.name);
        const plan = { methods, userId: clerk.user?.id ?? null, started: Date.now() };
        if (!saveEnrollment(plan) && (clerk.isSignedIn || methods.length > 1)) {
          status.textContent = "Allow browser session storage to keep your linking steps.";
          return;
        }
        if (clerk.isSignedIn) {
          dialog.close();
          showLinkSteps(clerk, plan);
        } else {
          const redirectUrl = clerkReturnUrl();
          await clerk.redirectToSignUp({
            signInForceRedirectUrl: redirectUrl,
            signUpForceRedirectUrl: redirectUrl,
          });
        }
      } catch {
        status.textContent = "Clerk could not open. Try again.";
      } finally {
        continueLink.removeAttribute("aria-busy");
        continueLink.textContent = title;
      }
    });

    render();
    document.body.append(dialog);
  }
  if (!dialog.open) dialog.showModal();
}

function showStatus(title, message, accountUrl) {
  let dialog = document.querySelector("#oddjobs-status");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "oddjobs-status";
    dialog.setAttribute("aria-labelledby", "oddjobs-status-title");
    dialog.style.cssText = "max-width: min(92vw, 25rem); border: 1px solid #ded5eb; border-radius: 12px; padding: 1.5rem; margin: auto; background: white;";
    dialog.innerHTML = '<h2 id="oddjobs-status-title"></h2><p style="margin: .5rem 0 1rem"></p><a class="button-primary-xs oddjobs-manage-account" hidden>Manage account</a><button type="button" class="button-primary-xs oddjobs-start-links" hidden>Link sign-in methods</button><form method="dialog"><button class="button-primary-xs">Close</button></form>';
    document.body.append(dialog);
  }
  dialog.querySelector("h2").textContent = title;
  dialog.querySelector("p").textContent = message;
  const accountLink = dialog.querySelector(".oddjobs-manage-account");
  accountLink.hidden = !accountUrl;
  if (accountUrl) accountLink.href = accountUrl;
  else accountLink.removeAttribute("href");
  const linkSetup = dialog.querySelector(".oddjobs-start-links");
  linkSetup.hidden = !accountUrl;
  linkSetup.onclick = async () => {
    const clerk = await loadClerk();
    const plan = readEnrollment();
    dialog.close();
    if (plan && plan.userId === clerk.user?.id &&
        plan.methods.some((name) => !providerLinked(clerk.user, providers.find((provider) => provider.name === name))) &&
        showLinkSteps(clerk, plan)) return;
    showSignup();
  };
  if (!dialog.open) dialog.showModal();
}

function showUnavailable() {
  showStatus("Coming soon", "This feature is unavailable in the Oddjobs preview.");
}

if (new URLSearchParams(location.search).get(returnMarker) === "1") {
  loadClerk().then((clerk) => {
    if (!clerk.isSignedIn) {
      showStatus("Sign-in incomplete", "Open Sign up to try again.");
      return;
    }
    const url = new URL(location.href);
    url.searchParams.delete(returnMarker);
    history.replaceState(history.state, "", url);
    const plan = readEnrollment();
    if (plan && (plan.userId || plan.methods.length > 1) && showLinkSteps(clerk, plan)) return;
    showStatus("Signed in", "Your Clerk session is active.");
  }).catch(() => showStatus("Sign-in unavailable", "Open Sign up to try again."));
}

function stop(event) {
  event.preventDefault();
  event.stopImmediatePropagation();
}

function isTars(hostname) {
  return hostname === "tars.pro" || hostname.endsWith(".tars.pro");
}

function rewriteLink(link) {
  if (link.closest("#oddjobs-signup")) return;
  const url = new URL(link.href);
  const path = url.pathname.replace(/\/$/, "") || "/";
  const isRelatedSocial = ["x.com", "discord.gg", "t.me"].includes(url.hostname) && url.pathname.toLowerCase().includes("tars");
  if (isRelatedSocial || isTars(url.hostname) && !pages.has(path) || url.origin === location.origin && !pages.has(path)) {
    if (link.getAttribute("href") !== unavailable) link.setAttribute("href", unavailable);
  } else if (isTars(url.hostname)) {
    link.setAttribute("href", url.pathname + url.search + url.hash);
  }
}

document.querySelectorAll("a[href]").forEach(rewriteLink);
document.querySelectorAll(signupControl).forEach(decorateSignup);

const accountReady = loadClerk().then((clerk) => {
  const updateAccount = () => setAccountState(clerk.isSignedIn ? "signed-in" : "guest");
  updateAccount();
  clerk.addListener(updateAccount, { skipInitialEmit: true });
}).catch(() => setAccountState("guest"));

new MutationObserver((records) => {
  for (const record of records) {
    if (record.type === "attributes") {
      rewriteLink(record.target);
      continue;
    }
    if (record.type === "characterData") {
      const control = record.target.parentElement?.closest(signupControl);
      if (control) decorateSignup(control);
      continue;
    }
    if (record.target instanceof Element) {
      const surroundingControl = record.target.closest(signupControl);
      if (surroundingControl) decorateSignup(surroundingControl);
    }
    for (const node of record.addedNodes) {
      if (!(node instanceof Element)) continue;
      if (node.matches("a[href]")) rewriteLink(node);
      node.querySelectorAll("a[href]").forEach(rewriteLink);
      if (node.matches(signupControl)) decorateSignup(node);
      node.querySelectorAll(signupControl).forEach(decorateSignup);
    }
  }
}).observe(document.body, { childList: true, characterData: true, subtree: true, attributeFilter: ["href"] });

document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element) || event.defaultPrevented) return;
  if (event.target.closest("#oddjobs-signup")) return;
  const control = event.target.closest(signupControl);
  if (control?.hasAttribute("data-oddjobs-signup") || /^connect wallet$/i.test(control?.textContent.trim() ?? "")) {
    stop(event);
    accountReady.then(() => {
      if (accountState === "signed-in") {
        showStatus("Account", "You’re signed in.", clerkAccount);
      } else {
        showSignup();
      }
    });
    return;
  }
  const button = event.target.closest("button");
  const isSearchAction = pagePath === "/search" && button && !button.hasAttribute("aria-label") && button.closest("main");
  if (button && (walletAction.test(button.textContent.trim()) || isSearchAction)) {
    stop(event);
    showUnavailable();
    return;
  }
  const link = event.target.closest("a[href]");
  if (!link) return;
  rewriteLink(link);
  const url = new URL(link.href);
  if (url.hash === unavailable) {
    stop(event);
    showUnavailable();
  } else if (url.origin === location.origin && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    stop(event);
    location.assign(url.pathname + url.search + url.hash);
  }
}, { capture: true });

document.addEventListener("keydown", (event) => {
  if (pagePath !== "/search" || event.key !== "Enter" || !(event.target instanceof HTMLInputElement) || event.target.placeholder !== "Give Tars a task...") return;
  stop(event);
  showUnavailable();
}, { capture: true });
