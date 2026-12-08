const pages = new Set(["/", "/about", "/search", "/sona", "/research", "/staking", "/ai-market"]);
const pagePath = location.pathname.replace(/\/$/, "") || "/";
const unavailable = "#feature-unavailable";
const walletAction = /^(trade|stake|unstake|governance)$/i;
const clerkDomain = "capital-vulture-8609.clerk.accounts.dev";
const clerkSignUp = "https://capital-vulture-8609.accounts.dev/sign-up";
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
  if (accountState === "signed-in") control.setAttribute("aria-haspopup", "dialog");
  else control.removeAttribute("aria-haspopup");
  if (accountState === "checking") control.setAttribute("aria-busy", "true");
  else control.removeAttribute("aria-busy");

  const label = accountState === "guest" ? "Sign up" : "Account";
  const walker = document.createTreeWalker(control, NodeFilter.SHOW_TEXT);
  for (let text = walker.nextNode(); text; text = walker.nextNode()) {
    const updated = text.data.replace(/^(\s*)(?:connect wallet|sign up|account)(\s*)$/i, "$1" + label + "$2");
    if (updated !== text.data) text.data = updated;
  }
  control.querySelectorAll('img[alt]:not([alt=""])').forEach((image) => { image.alt = ""; });

  if (control instanceof HTMLAnchorElement && accountState !== "checking") {
    const target = accountState === "guest" ? new URL(clerkSignUp) : new URL(clerkAccount);
    if (accountState === "guest") target.searchParams.set("redirect_url", clerkReturnUrl());
    if (control.href !== target.href) control.href = target.href;
    control.referrerPolicy = "origin";
  }
}

function setAccountState(state) {
  if (accountState === state) return;
  accountState = state;
  document.querySelectorAll("[data-oddjobs-signup]").forEach(decorateSignup);
}

async function openAccountOrSignUp() {
  if (openingSignUp) return;
  openingSignUp = true;
  try {
    await accountReady;
    const clerk = await loadClerk();
    if (clerk.isSignedIn) {
      showStatus("Account", "You’re signed in.", clerkAccount);
      return;
    }
    const redirectUrl = clerkReturnUrl();
    await clerk.redirectToSignUp({
      signInForceRedirectUrl: redirectUrl,
      signUpForceRedirectUrl: redirectUrl,
    });
  } catch {
    showStatus("Sign-up unavailable", "Try opening Sign up again.");
  } finally {
    openingSignUp = false;
  }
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
    openAccountOrSignUp();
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
