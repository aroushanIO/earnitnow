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
      <h2 id="oddjobs-signup-title">Choose your sign-in</h2>
      <div class="oddjobs-reel-cabinet">
        <div class="oddjobs-reels" role="group" aria-label="Sign-in slots"></div>
        <p class="oddjobs-reel-status" aria-live="polite"></p>
      </div>
      <div class="oddjobs-provider-choices" role="group" aria-label="Choose a sign-in provider"></div>
      <button class="oddjobs-reel-submit" type="button" disabled>Submit</button>
      <a class="oddjobs-signup-continue" hidden></a>
    `;

    const cabinet = dialog.querySelector(".oddjobs-reel-cabinet");
    const reels = dialog.querySelector(".oddjobs-reels");
    const choices = dialog.querySelector(".oddjobs-provider-choices");
    const status = dialog.querySelector(".oddjobs-reel-status");
    const submit = dialog.querySelector(".oddjobs-reel-submit");
    const continueLink = dialog.querySelector(".oddjobs-signup-continue");
    const picks = [null, null, null];
    let active = 0;
    let state = "choosing";

    function providerTile(provider) {
      const tile = document.createElement("span");
      tile.className = "oddjobs-reel-symbol";
      if (provider) {
        const logo = new Image(42, 42);
        logo.alt = "";
        logo.src = "/auth-logos/" + provider.logo + ".png";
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
      button.addEventListener("click", () => {
        picks[active] = provider;
        active = picks.indexOf(null);
        render();
        if (active < 0) submit.focus();
        else slots[active].focus();
      });
      choices.append(button);
      return { button, provider };
    });

    function render() {
      const spinning = state === "spinning";
      const settled = state === "settled";
      cabinet.dataset.state = state;
      slots.forEach((button, index) => {
        const pick = picks[index];
        button.setAttribute("aria-label", "Slot " + (index + 1) + (pick ? ": " + pick.name : ": empty"));
        button.setAttribute("aria-pressed", String(index === active && state === "choosing"));
        button.disabled = spinning;
        if (!spinning) button.querySelector(".oddjobs-reel-window").replaceChildren(providerTile(pick));
      });
      for (const { button, provider } of options) {
        const assignedSlot = picks.indexOf(provider);
        button.disabled = state !== "choosing" || active < 0 || (assignedSlot >= 0 && assignedSlot !== active);
        button.setAttribute("aria-pressed", String(picks[active] === provider));
      }
      submit.hidden = settled;
      submit.disabled = spinning || picks.includes(null);
      submit.textContent = spinning ? "Spinning…" : "Submit";
      continueLink.hidden = !settled;
      if (spinning) status.textContent = "Spinning";
      else if (settled) status.textContent = "Preview complete · One sign-in follows";
      else status.textContent = active < 0 ? "Ready to spin" : "Choose slot " + (active + 1);
    }

    function spinSlot(button, index) {
      const reel = button.querySelector(".oddjobs-reel-window");
      const track = document.createElement("span");
      track.className = "oddjobs-reel-strip";
      const cycles = 3 + index;
      for (let step = 0; step < providers.length * cycles; step++) {
        track.append(providerTile(providers[(step + index) % providers.length]));
      }
      track.append(providerTile(picks[index]));
      reel.replaceChildren(track);
      const distance = reel.clientHeight * (track.childElementCount - 1);
      return track.animate(
        [{ transform: "translateY(0)" }, { transform: "translateY(-" + distance + "px)" }],
        { duration: 760 + index * 310, easing: "cubic-bezier(.15,.63,.21,1)", fill: "forwards" },
      ).finished;
    }

    submit.addEventListener("click", async () => {
      if (state !== "choosing" || picks.includes(null)) return;
      state = "spinning";
      render();
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        await Promise.allSettled(slots.map(spinSlot));
      }
      const selected = picks[0];
      continueLink.textContent = "Continue with " + selected.name;
      if (selected.native) {
        continueLink.href = "/signin-with-chatgpt?" + new URLSearchParams({ return_to: location.pathname });
        continueLink.target = "_top";
        continueLink.removeAttribute("referrerpolicy");
      } else {
        const portal = new URL(clerkSignUp);
        if (hostedSignIn) portal.searchParams.set("redirect_url", location.origin + location.pathname);
        continueLink.href = portal.href;
        continueLink.removeAttribute("target");
        continueLink.referrerPolicy = "origin";
      }
      state = "settled";
      render();
      if (dialog.open) continueLink.focus();
    });

    render();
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
