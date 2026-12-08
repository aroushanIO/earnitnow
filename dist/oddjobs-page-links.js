const pages = new Set(["/", "/about", "/search", "/sona", "/research", "/staking", "/ai-market"]);
const pagePath = location.pathname.replace(/\/$/, "") || "/";
const unavailable = "#feature-unavailable";
const walletAction = /^(trade|stake|unstake|governance)$/i;
const hostedSignIn = location.hostname === "oddjobs-agents.abhishekroushan2194.chatgpt.site";
const providers = [
  { name: "ChatGPT", logo: "chatgpt", native: true },
  { name: "Google", logo: "google" },
  { name: "X", logo: "x" },
  { name: "MetaMask", logo: "metamask" },
].filter((provider) => !provider.native || hostedSignIn);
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
    dialog.innerHTML = `
      <form method="dialog"><button class="oddjobs-signup-close" aria-label="Close sign-up options">×</button></form>
      <h2 id="oddjobs-signup-title">Sign up for Oddjobs</h2>
      <div class="oddjobs-provider-picker" role="group" aria-label="Sign-up providers">
        <button type="button" class="oddjobs-provider-side" data-step="-1">
          <span class="oddjobs-provider-tile"><img alt="" width="30" height="30"></span>
          <span class="oddjobs-provider-name"></span>
        </button>
        <div class="oddjobs-provider-current" aria-live="polite" aria-atomic="true">
          <span class="oddjobs-provider-tile"><img alt="" width="52" height="52"></span>
          <span class="oddjobs-provider-name"></span>
        </div>
        <button type="button" class="oddjobs-provider-side" data-step="1">
          <span class="oddjobs-provider-tile"><img alt="" width="30" height="30"></span>
          <span class="oddjobs-provider-name"></span>
        </button>
      </div>
      <a class="oddjobs-signup-continue" aria-describedby="oddjobs-signup-help"></a>
      <p class="oddjobs-signup-help" id="oddjobs-signup-help"></p>
    `;

    const picker = dialog.querySelector(".oddjobs-provider-picker");
    const previous = picker.firstElementChild;
    const current = picker.querySelector(".oddjobs-provider-current");
    const next = picker.lastElementChild;
    const continueLink = dialog.querySelector(".oddjobs-signup-continue");
    const help = dialog.querySelector(".oddjobs-signup-help");
    let index = 0;
    let touchStart = null;
    let lastSwipe = -Infinity;
    let animation;

    function providerAt(offset) {
      return providers[(index + offset + providers.length) % providers.length];
    }

    function renderTile(tile, provider) {
      tile.dataset.provider = provider.logo;
      tile.querySelector("img").src = "/auth-logos/" + provider.logo + ".png";
      tile.querySelector(".oddjobs-provider-name").textContent = provider.name;
      if (tile instanceof HTMLButtonElement) {
        tile.setAttribute("aria-label", "Choose " + provider.name);
      }
    }

    function update(step = 0) {
      index = (index + step + providers.length) % providers.length;
      const selected = providerAt(0);
      renderTile(previous, providerAt(-1));
      renderTile(current, selected);
      renderTile(next, providerAt(1));
      continueLink.textContent = "Continue with " + selected.name;
      if (selected.native) {
        continueLink.href = "/signin-with-chatgpt?" + new URLSearchParams({ return_to: location.pathname });
        continueLink.target = "_top";
        continueLink.removeAttribute("referrerpolicy");
        help.textContent = "Opens ChatGPT sign-in.";
      } else {
        const portal = new URL(clerkSignUp);
        if (hostedSignIn) portal.searchParams.set("redirect_url", location.origin + location.pathname);
        continueLink.href = portal.href;
        continueLink.removeAttribute("target");
        continueLink.referrerPolicy = "origin";
        help.textContent = "Select " + selected.name + " on the Clerk sign-up screen.";
      }

      if (step && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        animation?.cancel();
        animation = current.animate(
          [{ opacity: 0.45, transform: "translateX(" + step * 13 + "px)" }, { opacity: 1, transform: "translateX(0)" }],
          { duration: 190, easing: "ease-out" },
        );
      }
    }

    picker.addEventListener("click", (event) => {
      const button = event.target.closest("[data-step]");
      if (button && performance.now() - lastSwipe > 350) update(Number(button.dataset.step));
    });
    dialog.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      update(event.key === "ArrowRight" ? 1 : -1);
    });
    picker.addEventListener("touchstart", (event) => {
      touchStart = event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true });
    picker.addEventListener("touchend", (event) => {
      if (!touchStart || !event.changedTouches.length) return;
      const touch = event.changedTouches[0];
      const distance = touch.clientX - touchStart.clientX;
      const vertical = touch.clientY - touchStart.clientY;
      touchStart = null;
      if (Math.abs(distance) < 40 || Math.abs(distance) < Math.abs(vertical)) return;
      lastSwipe = performance.now();
      update(distance < 0 ? 1 : -1);
    }, { passive: true });

    update();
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
