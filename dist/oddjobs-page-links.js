const pages = new Set(["/", "/about", "/search", "/sona", "/research", "/staking", "/ai-market"]);
const pagePath = location.pathname.replace(/\/$/, "") || "/";
const unavailable = "#feature-unavailable";
const walletAction = /^(trade|stake|unstake|governance)$/i;
const providers = [
  { name: "Google", logo: "google" },
  { name: "X", logo: "x" },
  { name: "MetaMask", logo: "metamask" },
  { name: "Email" },
  { name: "GitHub", logo: "github" },
];
const clerkDomain = "capital-vulture-8609.clerk.accounts.dev";
const clerkAccount = "https://capital-vulture-8609.accounts.dev/user";
const returnMarker = "oddjobs_sign_in";
let clerkReady;
let accountState = "checking";
let openingSignUp = false;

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

async function startClerkSignUp() {
  if (openingSignUp) return;
  openingSignUp = true;
  try {
    const clerk = await loadClerk();
    if (clerk.isSignedIn) {
      document.querySelector("#oddjobs-signup")?.close();
      showStatus("Account", "You’re signed in.", clerkAccount);
      return;
    }
    const redirectUrl = clerkReturnUrl();
    await clerk.redirectToSignUp({
      signInForceRedirectUrl: redirectUrl,
      signUpForceRedirectUrl: redirectUrl,
    });
  } catch {
    const message = document.querySelector("#oddjobs-signup .oddjobs-reel-message");
    if (message) message.textContent = "Could not open Clerk. Try again.";
    else showStatus("Sign-up unavailable", "Try opening Sign up again.");
  } finally {
    openingSignUp = false;
  }
}

function reelSymbol(provider) {
  const symbol = document.createElement("span");
  symbol.className = "oddjobs-reel-symbol";
  if (!provider) {
    symbol.textContent = "—";
    return symbol;
  }

  if (provider.logo) {
    const image = new Image(32, 32);
    image.alt = "";
    image.src = "/auth-logos/" + provider.logo + ".png";
    symbol.append(image);
  } else {
    const envelope = document.createElement("span");
    envelope.className = "oddjobs-email-mark";
    envelope.setAttribute("aria-hidden", "true");
    envelope.textContent = "✉";
    symbol.append(envelope);
  }
  const label = document.createElement("span");
  label.textContent = provider.name;
  symbol.append(label);
  return symbol;
}

function showSignup() {
  let dialog = document.querySelector("#oddjobs-signup");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "oddjobs-signup";
    dialog.setAttribute("aria-labelledby", "oddjobs-signup-title");
    dialog.innerHTML = `
      <form method="dialog"><button class="oddjobs-signup-close" aria-label="Close sign-up">×</button></form>
      <h2 id="oddjobs-signup-title">Sign up for Oddjobs</h2>
      <div class="oddjobs-reel-cabinet"><div class="oddjobs-reel-window" aria-hidden="true"></div></div>
      <div class="oddjobs-provider-choices" role="group" aria-label="Choose one sign-up method"></div>
      <button class="oddjobs-signup-continue" type="button" disabled>Choose a method</button>
      <p class="oddjobs-reel-message" role="status"></p>
    `;

    const reel = dialog.querySelector(".oddjobs-reel-window");
    const cabinet = dialog.querySelector(".oddjobs-reel-cabinet");
    const choices = dialog.querySelector(".oddjobs-provider-choices");
    const proceed = dialog.querySelector(".oddjobs-signup-continue");
    const message = dialog.querySelector(".oddjobs-reel-message");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let selected;
    let roll;
    reel.append(reelSymbol());

    function settle(provider) {
      reel.replaceChildren(reelSymbol(provider));
      cabinet.dataset.state = "selected";
      proceed.textContent = "Continue with " + provider.name;
      proceed.disabled = false;
    }

    const buttons = providers.map((provider) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "oddjobs-provider-choice";
      button.setAttribute("aria-pressed", "false");
      button.append(reelSymbol(provider));
      button.addEventListener("click", async () => {
        if (openingSignUp) return;
        selected = provider;
        for (const option of buttons) option.setAttribute("aria-pressed", String(option === button));
        roll?.cancel();
        message.textContent = "";

        if (reduceMotion.matches || typeof reel.animate !== "function") {
          settle(provider);
          return;
        }

        cabinet.dataset.state = "rolling";
        proceed.disabled = true;
        proceed.textContent = "Rolling…";
        const track = document.createElement("div");
        track.className = "oddjobs-reel-strip";
        for (const option of [...providers, ...providers, provider]) track.append(reelSymbol(option));
        reel.replaceChildren(track);
        const distance = track.firstElementChild.offsetHeight * (track.childElementCount - 1);
        const currentRoll = track.animate(
          [{ transform: "translateY(0)" }, { transform: "translateY(-" + distance + "px)" }],
          { duration: 510, easing: "cubic-bezier(.15,.65,.22,1)", fill: "forwards" },
        );
        roll = currentRoll;
        try {
          await currentRoll.finished;
        } catch {
          return;
        }
        if (roll === currentRoll) settle(provider);
      });
      choices.append(button);
      return button;
    });

    proceed.addEventListener("click", async () => {
      if (!selected || proceed.disabled) return;
      proceed.disabled = true;
      await startClerkSignUp();
      proceed.disabled = false;
    });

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
    dialog.innerHTML = '<h2 id="oddjobs-status-title"></h2><p style="margin: .5rem 0 1rem"></p><a class="button-primary-xs oddjobs-manage-account" hidden>Manage account</a><form method="dialog"><button class="button-primary-xs">Close</button></form>';
    document.body.append(dialog);
  }
  dialog.querySelector("h2").textContent = title;
  dialog.querySelector("p").textContent = message;
  const accountLink = dialog.querySelector(".oddjobs-manage-account");
  accountLink.hidden = !accountUrl;
  if (accountUrl) accountLink.href = accountUrl;
  else accountLink.removeAttribute("href");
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
  const control = event.target.closest(signupControl);
  if (control?.hasAttribute("data-oddjobs-signup") || /^connect wallet$/i.test(control?.textContent.trim() ?? "")) {
    if (control instanceof HTMLAnchorElement && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
    stop(event);
    accountReady.then(() => {
      if (accountState === "signed-in") showStatus("Account", "You’re signed in.", clerkAccount);
      else showSignup();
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
