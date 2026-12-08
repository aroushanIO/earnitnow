const pages = new Set(["/", "/about", "/search", "/sona", "/research", "/staking", "/ai-market", "/profile", "/work"]);
const pagePath = location.pathname.replace(/\/$/, "") || "/";
const unavailable = "#feature-unavailable";
const walletAction = /^(trade|stake|unstake|governance)$/i;
const providers = [
  { name: "Google", logo: "google", strategy: "oauth_google" },
  { name: "X", logo: "x", strategy: "oauth_x" },
  { name: "MetaMask", logo: "metamask" },
  { name: "GitHub", logo: "github", strategy: "oauth_github" },
];
const clerkDomain = "capital-vulture-8609.clerk.accounts.dev";
const returnMarker = "oddjobs_sign_in";
const callbackMarker = "oddjobs_sso_callback";
const formMarker = "oddjobs_sign_up_details";
let clerkReady;
let accountState = "checking";
let accountCheck;
let activeAccount;
let accountIdentity;
let accountBadge;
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

function clerkFlowUrl(marker) {
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set(marker, "1");
  const workspaceSection = new URL(location.href).searchParams.get("section");
  if (pagePath === "/profile" && ["company", "team"].includes(workspaceSection)) url.searchParams.set("section", workspaceSection);
  const agentId = new URL(location.href).searchParams.get("agent");
  if (location.pathname.replace(/\/$/, "") === "/ai-market" && /^[0-9a-f-]{36}$/.test(agentId || "")) {
    url.searchParams.set("agent", agentId);
  }
  const listing = new URL(location.href).searchParams.get("listing");
  if (pagePath === "/work" && /^[a-z0-9-]{1,40}$/.test(listing || "")) url.searchParams.set("listing", listing);
  return url.href;
}

const signupControl = "a[href], button";

function accountBadgeFor(user) {
  const profile = user.unsafeMetadata?.oddjobsProfile;
  const names = [profile?.firstName || user.firstName, profile?.lastName || user.lastName]
    .filter((name) => typeof name === "string" && name.trim()).map((name) => name.trim());
  const label = [profile?.username, user.username, names.join(" "), user.fullName]
    .find((name) => typeof name === "string" && name.trim())?.trim() || "Account";
  const initials = names.length
    ? names.map((name) => Array.from(name)[0]).join("")
    : Array.from(label).slice(0, 2).join("");
  return { label, initials: initials.toUpperCase() };
}

function decorateAccountBadge(control) {
  let summary = control.querySelector(":scope > .oddjobs-account-summary");
  if (accountState !== "signed-in" || !accountBadge) {
    if (summary || control.hasAttribute("data-oddjobs-signed-in")) {
      summary?.remove();
      control.removeAttribute("aria-label");
      delete control.dataset.oddjobsSignedIn;
    }
    return;
  }

  if (!summary) {
    summary = document.createElement("span");
    summary.className = "oddjobs-account-summary";
    summary.setAttribute("aria-hidden", "true");
    summary.innerHTML = '<span class="oddjobs-account-initials"></span><span class="oddjobs-account-name"></span><span class="oddjobs-account-chevron"></span>';
    control.append(summary);
  }
  const initials = summary.querySelector(".oddjobs-account-initials");
  const name = summary.querySelector(".oddjobs-account-name");
  if (initials.textContent !== accountBadge.initials) initials.textContent = accountBadge.initials;
  if (name.textContent !== accountBadge.label) name.textContent = accountBadge.label;
  summary.title = accountBadge.label;
  control.dataset.oddjobsSignedIn = "";
  control.setAttribute("aria-label", accountBadge.label === "Account" ? "Account" : "Account for " + accountBadge.label);
}

function decorateSignup(control) {
  if (!control.hasAttribute("data-oddjobs-signup") && !/^connect wallet$/i.test(control.textContent.trim())) return;
  control.dataset.oddjobsSignup = "true";
  control.setAttribute("aria-haspopup", accountState === "signed-in" ? "menu" : "dialog");
  if (accountState !== "signed-in") {
    control.removeAttribute("aria-expanded");
    control.removeAttribute("aria-controls");
  }
  if (accountState === "checking") control.setAttribute("aria-busy", "true");
  else control.removeAttribute("aria-busy");

  const label = {
    checking: "Checking…",
    guest: "Sign up",
    "signed-in": "Account",
    unavailable: "Account",
  }[accountState];
  const walker = document.createTreeWalker(control, NodeFilter.SHOW_TEXT);
  for (let text = walker.nextNode(); text; text = walker.nextNode()) {
    if (text.parentElement?.closest(".oddjobs-account-summary")) continue;
    const updated = text.data.replace(/^(\s*)(?:connect wallet|sign up|account|checking…)(\s*)$/i, "$1" + label + "$2");
    if (updated !== text.data) text.data = updated;
  }
  control.querySelectorAll('img[alt]:not([alt=""])').forEach((image) => { image.alt = ""; });
  decorateAccountBadge(control);
  if (typeof placeCompanyButton === "function") placeCompanyButton(control);
}

function setAccountState(state, refreshBadge = false) {
  if (accountState === state && !refreshBadge) return;
  accountState = state;
  document.querySelectorAll("[data-oddjobs-signup]").forEach(decorateSignup);
}

function syncAccount(clerk) {
  const identity = clerk?.isSignedIn && clerk.session?.id && clerk.user?.id
    ? clerk.session.id + ":" + clerk.user.id
    : null;
  const state = identity ? "signed-in" : clerk ? "guest" : "unavailable";
  const changed = accountIdentity !== identity || accountState !== state;
  accountIdentity = identity;
  const badge = identity ? accountBadgeFor(clerk.user) : undefined;
  const refreshBadge = badge?.label !== accountBadge?.label || badge?.initials !== accountBadge?.initials;
  accountBadge = badge;
  setAccountState(state, refreshBadge);
  if (changed) document.dispatchEvent(new CustomEvent("oddjobs:account", { detail: clerk }));
  return clerk;
}

function restoreAccount() {
  if (!accountCheck) {
    setAccountState("checking");
    accountCheck = loadClerk().then((clerk) => {
      if (activeAccount !== clerk) {
        activeAccount = clerk;
        clerk.addListener(() => syncAccount(clerk), { skipInitialEmit: true });
      }
      return syncAccount(clerk);
    }).catch(() => {
      accountCheck = undefined;
      return syncAccount(null);
    });
  }
  return accountCheck;
}

function showClerkForm(clerk, step, signIn = false) {
  const dialog = showSignup();
  const picker = dialog.querySelector(".oddjobs-auth-picker");
  const panel = dialog.querySelector(".oddjobs-auth-panel");
  const mount = panel.querySelector(".oddjobs-auth-mount");
  const backButton = panel.querySelector(".oddjobs-auth-back");
  const redirectUrl = clerkFlowUrl(returnMarker);
  const previousUrl = location.href;
  const url = new URL(previousUrl);
  url.hash = "/" + step;
  history.replaceState(history.state, "", url);
  const props = {
    routing: "hash",
    forceRedirectUrl: redirectUrl,
    signInForceRedirectUrl: redirectUrl,
    signUpForceRedirectUrl: redirectUrl,
    appearance: {
      variables: { colorPrimary: "#3a2452", fontFamily: "inherit" },
    },
  };

  function reset() {
    if (signIn) clerk.unmountSignIn(mount);
    else clerk.unmountSignUp(mount);
    panel.hidden = true;
    picker.hidden = false;
    backButton.onclick = null;
    dialog.removeEventListener("close", reset);
    history.replaceState(history.state, "", previousUrl);
  }

  backButton.onclick = () => {
    reset();
    const selected = picker.querySelector(".oddjobs-provider-choice[aria-pressed=true]");
    (selected || picker.querySelector(".oddjobs-provider-choice")).focus();
  };
  dialog.addEventListener("close", reset, { once: true });
  picker.hidden = true;
  panel.hidden = false;
  try {
    if (signIn) clerk.mountSignIn(mount, props);
    else clerk.mountSignUp(mount, props);
    backButton.focus();
  } catch (error) {
    reset();
    throw error;
  }
}

function waitForPopup(popup, dialog) {
  return new Promise((resolve) => {
    const timer = setInterval(() => {
      if (!popup.closed && dialog.open) return;
      clearInterval(timer);
      resolve();
    }, 300);
  });
}

async function startClerkSignUp(provider, dialog, message) {
  if (openingSignUp) return;
  openingSignUp = true;
  let popup;
  try {
    if (provider.strategy) {
      popup = window.open("", "_blank", "popup,width=540,height=690");
      if (!popup) {
        message.textContent = "Allow popups for Oddjobs, then try again.";
        return;
      }
      message.textContent = "Finish signing in with " + provider.name + " in the popup.";
    }
    const clerk = await loadClerk();
    if (clerk.isSignedIn) {
      dialog.close();
      location.assign("/profile");
      return;
    }

    const redirectUrl = clerkFlowUrl(returnMarker);
    if (provider.strategy) {
      await clerk.client.signIn.authenticateWithPopup({
        strategy: provider.strategy,
        popup,
        redirectUrl: clerkFlowUrl(callbackMarker),
        redirectUrlComplete: redirectUrl,
      });
      await waitForPopup(popup, dialog);
    } else {
      await clerk.authenticateWithMetamask({
        redirectUrl,
        signUpContinueUrl: clerkFlowUrl(formMarker),
        customNavigate: async (to) => {
          if (new URL(to, location.origin).searchParams.get(formMarker) === "1") {
            showClerkForm(clerk, "continue");
          } else if (clerk.isSignedIn) {
            dialog.close();
            finishSignIn(clerk);
          } else {
            location.assign(to);
          }
        },
      });
    }

    if (dialog.open && clerk.isSignedIn) {
      dialog.close();
      finishSignIn(clerk);
    }
    message.textContent = "";
  } catch {
    message.textContent = provider.name === "MetaMask"
      ? "Could not connect to MetaMask. Check your wallet and try again."
      : "Could not finish with " + provider.name + ". Try again.";
  } finally {
    if (popup && !popup.closed) popup.close();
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

  const image = new Image(32, 32);
  image.alt = "";
  image.src = "/auth-logos/" + provider.logo + ".png";
  symbol.append(image);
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
      <div class="oddjobs-auth-picker">
        <div class="oddjobs-reel-cabinet"><div class="oddjobs-reel-window" aria-hidden="true"></div></div>
        <div class="oddjobs-provider-choices" role="group" aria-label="Choose one sign-up method"></div>
        <button class="oddjobs-signup-continue" type="button" disabled>Choose a method</button>
      </div>
      <div class="oddjobs-auth-panel" hidden>
        <div class="oddjobs-auth-mount"></div>
        <button class="oddjobs-auth-back" type="button">Choose another method</button>
      </div>
      <p class="oddjobs-reel-message" role="status"></p>
      <div id="clerk-captcha"></div>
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
      message.textContent = "";
      await startClerkSignUp(selected, dialog, message);
      proceed.disabled = false;
    });

    document.body.append(dialog);
  }
  if (!dialog.open) dialog.showModal();
  return dialog;
}

function finishSignIn(clerk) {
  if (pagePath === "/profile") return;
  if (clerk.user && !clerk.user.unsafeMetadata?.oddjobsProfile?.username) showProfile(clerk, { onboarding: true });
  else showStatus("Signed in", "Your Oddjobs account is ready.");
}

function showProfile(clerk, { onboarding = false, mount, onExit } = {}) {
  const user = clerk.user;
  if (!user || document.querySelector("#oddjobs-profile")) return;

  const profile = user.unsafeMetadata?.oddjobsProfile ?? {};
  const dialog = document.createElement(mount ? "section" : "dialog");
  if (mount) dialog.className = "oj-profile-inline";
  dialog.id = "oddjobs-profile";
  dialog.setAttribute("aria-labelledby", "oddjobs-profile-title");
  dialog.innerHTML = `
    <button class="oddjobs-signup-close" type="button" aria-label="Close profile">×</button>
    <h2 id="oddjobs-profile-title"></h2>
    <form>
      <fieldset class="oddjobs-profile-fields">
        <legend>About you</legend>
        <div class="oddjobs-profile-photo">
          <div class="oddjobs-profile-avatar" aria-hidden="true"><span></span><img alt="" hidden></div>
          <label class="oddjobs-profile-field">
            <span>Profile photo <small>(optional)</small></span>
            <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="oddjobs-photo-hint">
            <small id="oddjobs-photo-hint">JPG, PNG, or WebP up to 5 MB</small>
          </label>
        </div>
        <label class="oddjobs-profile-field">
          <span>Username</span>
          <input name="username" type="text" autocomplete="username" minlength="3" maxlength="24" pattern="[A-Za-z0-9_]{3,24}" required aria-describedby="oddjobs-username-hint">
          <small id="oddjobs-username-hint">3–24 letters, numbers, or underscores</small>
        </label>
        <div class="oddjobs-profile-names">
          <label class="oddjobs-profile-field">
            <span>First name</span>
            <input name="firstName" type="text" autocomplete="given-name" maxlength="80" required>
          </label>
          <label class="oddjobs-profile-field">
            <span>Last name</span>
            <input name="lastName" type="text" autocomplete="family-name" maxlength="80">
          </label>
        </div>
        <label class="oddjobs-profile-field">
          <span>Date of birth <small>(optional)</small></span>
          <input name="birthDate" type="date" autocomplete="bday" min="1900-01-01">
        </label>
        <section class="oddjobs-profile-more" hidden>
          <label class="oddjobs-profile-field">Bio <small>Optional</small><textarea name="bio" rows="3" maxlength="240"></textarea></label>
          <div class="oddjobs-profile-names">
            <label class="oddjobs-profile-field">Profession<input name="profession" maxlength="100"></label>
            <label class="oddjobs-profile-field">Location<input name="location" maxlength="120" autocomplete="address-level1"></label>
          </div>
          <label class="oddjobs-profile-field">Skills<input name="skills" maxlength="200" placeholder="e.g. Research, design, automation"></label>
          <h3>Socials</h3>
          <label class="oddjobs-profile-field">X<input name="x" maxlength="300" placeholder="x.com/username"></label>
          <label class="oddjobs-profile-field">GitHub<input name="github" maxlength="300" placeholder="github.com/username"></label>
          <label class="oddjobs-profile-field">Telegram<input name="telegram" maxlength="300" placeholder="t.me/username"></label>
        </section>
      </fieldset>
      <p class="oddjobs-profile-message" role="status"></p>
      <div class="oddjobs-profile-actions">
        <button class="oddjobs-signup-continue" type="submit">Save profile</button>
        <button class="oddjobs-profile-secondary" type="button"></button>
      </div>
    </form>
  `;

  const form = dialog.querySelector("form");
  const fields = dialog.querySelector("fieldset");
  const avatar = dialog.querySelector("img");
  const initials = dialog.querySelector(".oddjobs-profile-avatar span");
  const close = dialog.querySelector(".oddjobs-signup-close");
  const save = dialog.querySelector('[type="submit"]');
  const secondary = dialog.querySelector(".oddjobs-profile-secondary");
  const message = dialog.querySelector(".oddjobs-profile-message");
  const { username, firstName, lastName, birthDate, photo, bio, profession, location: profileLocation, skills, x, github, telegram } = form.elements;
  let previewUrl;
  let uploadedPhoto;
  let busy = false;
  const today = new Date();
  const localDate = [today.getFullYear(), today.getMonth() + 1, today.getDate()];
  birthDate.max = localDate.map((part) => String(part).padStart(2, "0")).join("-");

  dialog.querySelector("h2").textContent = onboarding ? "Set up your Oddjobs profile" : "Edit profile";
  dialog.querySelector(".oddjobs-profile-more").hidden = onboarding;
  secondary.textContent = onboarding ? "Skip for now" : "Cancel";
  username.value = profile.username ?? user.username ?? "";
  firstName.value = profile.firstName ?? user.firstName ?? "";
  lastName.value = profile.lastName ?? user.lastName ?? "";
  birthDate.value = profile.birthDate ?? "";
  for (const field of [bio, profession, profileLocation, skills, x, github, telegram]) field.value = profile[field.name] ?? "";

  function updateAvatar() {
    initials.textContent = [firstName.value.trim(), lastName.value.trim()]
      .filter(Boolean).map((name) => Array.from(name)[0]).join("").toUpperCase() || "O";
    const existingPhoto = user.hasImage && user.imageUrl?.startsWith("https://img.clerk.com/") ? user.imageUrl : "";
    const src = previewUrl || existingPhoto;
    avatar.hidden = !src;
    if (src) avatar.src = src;
    else avatar.removeAttribute("src");
  }

  function setBusy(value) {
    busy = value;
    fields.disabled = value;
    close.disabled = value;
    secondary.disabled = value;
    save.disabled = value;
  }

  updateAvatar();
  avatar.addEventListener("error", () => { avatar.hidden = true; });
  firstName.addEventListener("input", updateAvatar);
  lastName.addEventListener("input", updateAvatar);
  photo.addEventListener("change", () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = undefined;
    const file = photo.files[0];
    photo.setCustomValidity("");
    message.textContent = "";
    if (file) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
        photo.setCustomValidity("Choose a JPG, PNG, or WebP up to 5 MB.");
        photo.reportValidity();
      } else {
        previewUrl = URL.createObjectURL(file);
      }
    }
    updateAvatar();
  });

  function cleanup() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    dialog.remove();
  }
  function finish() {
    if (mount) {
      cleanup();
      onExit?.();
    } else dialog.close();
  }
  close.hidden = Boolean(mount);
  close.addEventListener("click", finish);
  dialog.addEventListener("cancel", (event) => { if (busy) event.preventDefault(); });
  dialog.addEventListener("close", cleanup, { once: true });
  secondary.addEventListener("click", () => {
    finish();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy || clerk.user?.id !== user.id) return;
    firstName.value = firstName.value.trim();
    if (!form.reportValidity()) return;
    const details = {
      username: username.value,
      firstName: firstName.value,
      lastName: lastName.value.trim(),
      birthDate: birthDate.value || null,
    };
    if (!onboarding) {
      for (const field of [bio, profession, profileLocation, skills]) details[field.name] = field.value.trim();
      for (const [field, label, hosts] of [[x, "X", ["x.com", "twitter.com"]], [github, "GitHub", ["github.com"]], [telegram, "Telegram", ["t.me", "telegram.me"]]]) {
        try {
          details[field.name] = profileLink(field.value, hosts);
        } catch {
          message.textContent = "Enter a valid " + label + " profile link.";
          field.focus();
          return;
        }
      }
    }
    const file = photo.files[0];
    setBusy(true);
    message.textContent = "";
    save.textContent = "Saving…";
    try {
      if (file && file !== uploadedPhoto) {
        await user.setProfileImage({ file });
        uploadedPhoto = file;
      }
      const unsafeMetadata = { oddjobsProfile: { ...profile, ...details } };
      if (typeof user.updateMetadata === "function") {
        await user.updateMetadata({ unsafeMetadata });
      } else {
        await user.update({ unsafeMetadata: { ...user.unsafeMetadata, ...unsafeMetadata } });
      }
      syncAccount(clerk);
      finish();
      if (onboarding) showStatus("Profile saved", "Your Oddjobs profile is ready.");
    } catch {
      message.textContent = "Could not save your profile. Try again.";
    } finally {
      setBusy(false);
      save.textContent = "Save profile";
    }
  });

  if (mount) {
    mount.replaceChildren(dialog);
    username.focus({ preventScroll: true });
  } else {
    document.body.append(dialog);
    dialog.showModal();
  }
}

function showStatus(title, message) {
  let dialog = document.querySelector("#oddjobs-status");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "oddjobs-status";
    dialog.setAttribute("aria-labelledby", "oddjobs-status-title");
    dialog.style.cssText = "max-width: min(92vw, 25rem); border: 1px solid #ded5eb; border-radius: 12px; padding: 1.5rem; margin: auto; background: white;";
    dialog.innerHTML = '<h2 id="oddjobs-status-title"></h2><p style="margin: .5rem 0 1rem"></p><form method="dialog"><button class="button-primary-xs">Close</button></form>';
    document.body.append(dialog);
  }
  dialog.querySelector("h2").textContent = title;
  dialog.querySelector("p").textContent = message;
  if (!dialog.open) dialog.showModal();
}

function showUnavailable() {
  showStatus("Coming soon", "This feature is unavailable in the Oddjobs preview.");
}

const clerkQuery = new URLSearchParams(location.search);
if (clerkQuery.get(callbackMarker) === "1") {
  const captcha = document.createElement("div");
  captcha.id = "clerk-captcha";
  document.body.append(captcha);
  const continuation = (step) => clerkFlowUrl(formMarker) + "#/" + step;
  const retryUrl = clerkFlowUrl(formMarker) + "#/retry";
  loadClerk().then((clerk) => clerk.handleRedirectCallback({
    reloadResource: "signIn",
    signInUrl: retryUrl,
    signUpUrl: retryUrl,
    continueSignUpUrl: continuation("continue"),
    verifyEmailAddressUrl: continuation("verify-email-address"),
    verifyPhoneNumberUrl: continuation("verify-phone-number"),
    firstFactorUrl: continuation("factor-one"),
    secondFactorUrl: continuation("factor-two"),
    resetPasswordUrl: continuation("reset-password"),
    signInProtectCheckUrl: continuation("sign-in-protect"),
    signUpProtectCheckUrl: continuation("protect-check"),
    signInFallbackRedirectUrl: clerkFlowUrl(returnMarker),
    signUpFallbackRedirectUrl: clerkFlowUrl(returnMarker),
  })).catch(() => showStatus("Sign-in interrupted", "Open Sign up to try again."));
} else if (clerkQuery.get(formMarker) === "1") {
  loadClerk().then((clerk) => {
    const url = new URL(location.href);
    const flow = url.hash.slice(2);
    const signIn = ["factor-one", "factor-two", "reset-password", "sign-in-protect"].includes(flow);
    const allowedSteps = ["continue", "verify-email-address", "verify-phone-number", "protect-check"];
    const step = flow === "sign-in-protect" ? "protect-check" : signIn || allowedSteps.includes(flow) ? flow : "continue";
    url.searchParams.delete(formMarker);
    url.hash = "";
    history.replaceState(history.state, "", url);
    if (clerk.isSignedIn) return;
    if (flow === "retry") showSignup();
    else showClerkForm(clerk, step, signIn);
  }).catch(() => showStatus("Sign-up unavailable", "Open Sign up to try again."));
} else if (clerkQuery.get(returnMarker) === "1") {
  loadClerk().then((clerk) => {
    if (!clerk.isSignedIn) {
      showStatus("Sign-in incomplete", "Open Sign up to try again.");
      return;
    }
    const url = new URL(location.href);
    url.searchParams.delete(returnMarker);
    history.replaceState(history.state, "", url);
    finishSignIn(clerk);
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
  if (link.closest(".oddjobs-auth-panel") || !link.hasAttribute("href")) return;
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

restoreAccount();
window.addEventListener("pageshow", (event) => {
  if (event.persisted) restoreAccount().then(syncAccount);
});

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
  if (!(event.target instanceof Element) || event.defaultPrevented || event.target.closest(".oddjobs-auth-panel")) return;
  const control = event.target.closest(signupControl);
  if (control?.hasAttribute("data-oddjobs-signup") || /^connect wallet$/i.test(control?.textContent.trim() ?? "")) {
    if (control instanceof HTMLAnchorElement && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
    stop(event);
    restoreAccount().then((clerk) => {
      if (!clerk) {
        showStatus("Account unavailable", "Click Account to try again.");
      } else if (clerk.isSignedIn && clerk.user) {
        showAccountMenu(clerk, control);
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
  if (pagePath === "/work" && link.hasAttribute("data-work-route") && url.origin === location.origin
    && url.pathname === "/work/") return;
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
