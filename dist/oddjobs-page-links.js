const pages = new Set(["/", "/about", "/search", "/sona", "/research", "/staking", "/ai-market"]);
const pagePath = location.pathname.replace(/\/$/, "") || "/";
const unavailable = "#feature-unavailable";
const walletAction = /^(trade|stake|unstake|governance)$/i;
const hostedSignIn = location.hostname === "oddjobs-agents.abhishekroushan2194.chatgpt.site";
const providers = ["Claude", "ChatGPT", "Google", "X", "MetaMask"];
const clerkProviders = new Set(["Google", "X", "MetaMask"]);
const clerkSignUp = "https://capital-vulture-8609.accounts.dev/sign-up";
const signupControl = "a[href], button";

function decorateSignup(control) {
  if (!/^connect wallet$/i.test(control.textContent.trim())) return;
  control.dataset.oddjobsSignup = "true";
  control.setAttribute("aria-haspopup", "dialog");
  const walker = document.createTreeWalker(control, NodeFilter.SHOW_TEXT);
  for (let text = walker.nextNode(); text; text = walker.nextNode()) {
    if (/connect wallet/i.test(text.data)) text.data = text.data.replace(/connect wallet/i, "Sign up");
  }
  control.querySelectorAll("img").forEach((image) => { image.alt = ""; });
}

function showSignup() {
  let dialog = document.querySelector("#oddjobs-signup");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "oddjobs-signup";
    dialog.setAttribute("aria-labelledby", "oddjobs-signup-title");
    dialog.innerHTML = '<form method="dialog"><button class="oddjobs-signup-close" aria-label="Close sign-up options">×</button></form><h2 id="oddjobs-signup-title">Sign up for Oddjobs</h2><p class="oddjobs-signup-help">Choose Google, X, or MetaMask again on the Clerk sign-up screen.</p><div class="oddjobs-signup-options"></div>';
    const options = dialog.querySelector(".oddjobs-signup-options");
    for (const provider of providers) {
      const usesChatGPT = provider === "ChatGPT" && hostedSignIn;
      const usesClerk = clerkProviders.has(provider);
      const canSignIn = usesChatGPT || usesClerk;
      const control = document.createElement(canSignIn ? "a" : "button");
      control.className = "oddjobs-signup-option";
      control.append("Sign up with " + provider);
      if (usesChatGPT) {
        control.href = "/signin-with-chatgpt?" + new URLSearchParams({ return_to: location.pathname });
        control.target = "_top";
      } else if (usesClerk) {
        const portal = new URL(clerkSignUp);
        if (hostedSignIn) portal.searchParams.set("redirect_url", location.origin + location.pathname);
        control.href = portal.href;
        control.referrerPolicy = "origin";
      } else {
        control.type = "button";
        control.disabled = true;
        const status = document.createElement("span");
        status.className = "oddjobs-signup-status";
        status.textContent = "Unavailable";
        control.append(status);
      }
      options.append(control);
    }
    document.body.append(dialog);
  }
  if (!dialog.open) dialog.showModal();
}

function showUnavailable() {
  let dialog = document.querySelector("#oddjobs-status");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "oddjobs-status";
    dialog.setAttribute("aria-labelledby", "oddjobs-status-title");
    dialog.style.cssText = "max-width: min(92vw, 25rem); border: 1px solid #ded5eb; border-radius: 12px; padding: 1.5rem; margin: auto; background: white;";
    dialog.innerHTML = '<h2 id="oddjobs-status-title">Coming soon</h2><p style="margin: .5rem 0 1rem">This feature is unavailable in the Oddjobs preview.</p><form method="dialog"><button class="button-primary-xs">Close</button></form>';
    document.body.append(dialog);
  }
  if (!dialog.open) dialog.showModal();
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
    showSignup();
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
