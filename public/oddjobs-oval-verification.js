(() => {
  const triggers = [...document.querySelectorAll("[data-verify-account]")];
  if (!triggers.length) return;
  const choices = [
    { key: "x", label: "X", logo: "x", strategy: "oauth_x" },
    { key: "github", label: "GitHub", logo: "github", strategy: "oauth_github" },
    { key: "google", label: "Google", logo: "google", strategy: "oauth_google" },
  ];
  const dialog = document.createElement("dialog");
  dialog.className = "oj-verify-dialog oj-social-dialog";
  dialog.setAttribute("aria-labelledby", "oj-social-title");
  dialog.innerHTML = `
    <header>
      <div>
        <h2 id="oj-social-title">Connect your socials</h2>
        <p>Start with X. Each linked account gives Oddjobs a connection to build on for your future social and skill graph.</p>
      </div>
      <button type="button" class="oj-social-close" aria-label="Close account verification">×</button>
    </header>
    <div class="oj-social-stage" aria-hidden="true">
      <span class="oj-social-preview">Graph preview</span>
      <canvas></canvas>
      <span class="oj-social-source"></span>
      <span class="oj-social-destination">Your graph</span>
    </div>
    <section class="oj-social-picker" aria-labelledby="oj-social-picker-title">
      <div class="oj-social-picker-head">
        <h3 id="oj-social-picker-title">Social accounts</h3>
        <div class="oj-social-picker-tools">
          <span class="oj-social-count"></span>
          <button type="button" class="oj-social-plus" aria-label="Add social" title="Choose an unlinked social">+</button>
        </div>
      </div>
      <div class="oj-social-reel" role="group" aria-label="Social account picker"></div>
      <div class="oj-social-selection">
        <div class="oj-social-caption">
          <strong class="oj-social-selection-name"></strong>
          <span class="oj-social-selection-state"></span>
        </div>
        <button type="button" class="oj-social-connect oj-social-connect-main"></button>
      </div>
    </section>
    <p class="oj-social-status" role="status"></p>
    <details class="oj-social-account-checks">
      <summary>Email and profile checks</summary>
      <dl>
        <div><dt>Primary email</dt><dd data-email-state></dd></div>
        <div><dt>Oddjobs profile</dt><dd data-profile-state></dd></div>
      </dl>
      <button type="button" class="oj-social-add" data-email-code hidden>Send verification code</button>
      <form hidden>
        <label>Verification code<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="12" required></label>
        <button type="submit" class="oj-social-connect">Verify email</button>
      </form>
    </details>
  `;
  document.body.append(dialog);

  const preview = createSocialPreview(dialog.querySelector("canvas"));
  const add = dialog.querySelector(".oj-social-plus");
  const linkedCount = dialog.querySelector(".oj-social-count");
  const selectionName = dialog.querySelector(".oj-social-selection-name");
  const selectionState = dialog.querySelector(".oj-social-selection-state");
  const reel = dialog.querySelector(".oj-social-reel");
  const source = dialog.querySelector(".oj-social-source");
  const connect = dialog.querySelector(".oj-social-connect-main");
  const status = dialog.querySelector(".oj-social-status");
  const emailState = dialog.querySelector("[data-email-state]");
  const profileState = dialog.querySelector("[data-profile-state]");
  const emailForm = dialog.querySelector("form");
  const sendCode = dialog.querySelector("[data-email-code]");
  let clerk;
  let email;
  let sessionId;
  let userId;
  let selected = 0;
  let turn = 0;
  let hoverAnchor = null;
  let touchStart = null;
  let ignoreClick = false;
  const wrap = (index) => (index + choices.length) % choices.length;
  let busy = false;

  function providerKey(account) {
    const provider = account.provider?.replace(/^oauth_/, "");
    return provider === "twitter" ? "x" : provider;
  }

  function externalAccounts() {
    return clerk?.user?.externalAccounts ?? [];
  }

  function verifiedAccounts() {
    return externalAccounts().filter((account) => account.verification?.status === "verified");
  }

  function icon(option) {
    const chip = document.createElement("span");
    chip.className = "oj-social-logo";
    if (option) {
      const image = document.createElement("img");
      image.src = "/auth-logos/" + option.logo + ".png";
      image.alt = "";
      chip.append(image);
    } else {
      chip.textContent = "＋";
    }
    return chip;
  }

  const tiles = choices.map((option, index) => {
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = "oj-social-tile";
    tile.append(icon(option));
    tile.addEventListener("click", (event) => {
      if (ignoreClick) {
        ignoreClick = false;
        return;
      }
      if (event.detail && hoverAnchor !== null) return;
      select(index);
      tiles[selected].focus();
    });
    reel.append(tile);
    return tile;
  });

  function renderSelection() {
    const linked = new Set(verifiedAccounts().map(providerKey));
    const option = choices[selected];
    const connected = linked.has(option.key);
    linkedCount.textContent = linked.size + " connected";
    selectionName.textContent = option.label;
    selectionState.textContent = connected ? "Already linked" : option.key === "x" ? "Recommended first" : "Ready to link";
    selectionState.classList.toggle("oj-verified", connected);
    source.replaceChildren(icon(option));
    connect.textContent = connected ? "Connected" : "Connect " + option.label;
    connect.disabled = busy || connected;
    add.disabled = busy || choices.every((choice) => linked.has(choice.key));
    tiles.forEach((tile, index) => {
      const choice = choices[index];
      const isSelected = index === selected;
      tile.tabIndex = isSelected ? 0 : -1;
      tile.disabled = busy;
      tile.setAttribute("aria-pressed", String(isSelected));
      tile.setAttribute("aria-label", choice.label + (linked.has(choice.key) ? ", connected" : ""));
      tile.classList.toggle("oj-social-tile-linked", linked.has(choice.key));
      tile.style.setProperty("--oj-reel-angle", (index - turn) * 360 / choices.length + "deg");
    });
  }

  function select(index, animateGraph = true) {
    if (busy || index === selected) return;
    const distance = wrap(index - selected);
    turn += distance > choices.length / 2 ? distance - choices.length : distance;
    selected = index;
    renderSelection();
    if (animateGraph) preview.update(verifiedAccounts().length, true);
  }

  function setBusy(value) {
    busy = value;
    renderSelection();
  }

  function updateConnections(preferred) {
    const linked = new Set(verifiedAccounts().map(providerKey));
    const next = choices.findIndex((option) => option.key === preferred && !linked.has(option.key));
    const first = choices.findIndex((option) => !linked.has(option.key));
    selected = next >= 0 ? next : Math.max(0, first);
    turn = selected;
    setBusy(false);
    preview.update(verifiedAccounts().length);
  }

  function sweep(event) {
    if (event.pointerType !== "mouse" || busy || hoverAnchor === null) return;
    const bounds = reel.getBoundingClientRect();
    const position = (event.clientX - bounds.left) / bounds.width;
    const offset = position < .34 ? -1 : position > .66 ? 1 : 0;
    select(wrap(hoverAnchor + offset));
  }

  function updateEmail() {
    const verified = email?.verification?.status === "verified";
    emailState.textContent = verified ? "Verified" : email ? "Verification needed" : "No email on file";
    emailState.classList.toggle("oj-verified", verified);
    sendCode.hidden = verified || typeof email?.prepareVerification !== "function";
    emailForm.hidden = true;
    const complete = Boolean(clerk?.user?.unsafeMetadata?.oddjobsProfile?.username);
    profileState.classList.toggle("oj-verified", complete);
    profileState.replaceChildren();
    if (complete) profileState.textContent = "Set up";
    else {
      const link = document.createElement("a");
      link.href = "/profile/";
      link.textContent = "Open profile";
      profileState.append(link);
    }
  }

  function sameAccount() {
    return clerk?.session?.id === sessionId && clerk?.user?.id === userId;
  }

  async function open(returned) {
    clerk = await restoreAccount();
    if (!clerk?.session || !clerk.user) {
      if (!returned) showSignup();
      return;
    }
    sessionId = clerk.session.id;
    userId = clerk.user.id;
    if (returned) {
      await clerk.user.reload().catch(() => {});
      if (!sameAccount()) return;
    }
    email = clerk.user.primaryEmailAddress;
    emailForm.reset();
    updateEmail();
    const completed = returned && verifiedAccounts().some((account) => providerKey(account) === returned.key);
    updateConnections(returned?.key ?? "x");
    status.textContent = returned ? (completed ? returned.label + " connected." : returned.label + " is awaiting approval. You can try again.") : "";
    if (!dialog.open) dialog.showModal();
    preview.start();
    if (completed) preview.update(verifiedAccounts().length, true);
  }

  function requestConnection(option) {
    const redirectUrl = new URL(location.href);
    redirectUrl.searchParams.set("social_return", option.key);
    const pending = externalAccounts().find((account) => providerKey(account) === option.key);
    if (pending?.verification?.status === "verified") throw new Error("already_connected");
    return pending
      ? pending.reauthorize({ redirectUrl: redirectUrl.href })
      : clerk.user.createExternalAccount({ strategy: option.strategy, redirectUrl: redirectUrl.href });
  }

  async function linkSelected() {
    const option = choices[selected];
    if (!sameAccount() || busy || verifiedAccounts().some((account) => providerKey(account) === option.key)) return;
    setBusy(true);
    status.textContent = "Opening " + option.label + "…";
    preview.update(verifiedAccounts().length, true);
    let needsConfirmation = false;
    try {
      let account;
      try {
        account = await requestConnection(option);
      } catch (error) {
        if (!error?.errors?.some((entry) => entry.code === "session_reverification_required")
          || typeof clerk.__internal_openReverification !== "function") throw error;
        if (!dialog.open || !sameAccount()) return;
        needsConfirmation = true;
        dialog.close();
        await new Promise((resolve, reject) => clerk.__internal_openReverification({
          afterVerification: resolve,
          afterVerificationCancelled: () => reject(new Error("reverification_cancelled")),
        }));
        if (!sameAccount()) return;
        account = await requestConnection(option);
        if (sameAccount() && !dialog.open) {
          dialog.showModal();
          preview.start();
        }
      }
      if (!dialog.open || !sameAccount()) return;
      const redirect = new URL(account.verification?.externalVerificationRedirectURL);
      if (redirect.protocol !== "https:") throw new Error("unexpected_redirect");
      location.assign(redirect.href);
    } catch (error) {
      if (!sameAccount()) return;
      if (!dialog.open) {
        if (!needsConfirmation) return;
        dialog.showModal();
        preview.start();
      }
      if (error.message === "already_connected") {
        updateConnections("x");
        status.textContent = option.label + " is already connected.";
      } else if (error.message === "reverification_cancelled") {
        status.textContent = "Connection canceled.";
      } else {
        const providerError = error?.errors?.[0];
        status.textContent = providerError?.longMessage || "Couldn’t open " + option.label + ". Try again.";
      }
    } finally {
      setBusy(false);
    }
  }

  for (const button of triggers) button.addEventListener("click", () => open());
  add.addEventListener("click", () => {
    const linked = new Set(verifiedAccounts().map(providerKey));
    const next = choices.findIndex((option) => !linked.has(option.key));
    if (next < 0) return;
    select(next);
    tiles[selected].focus();
  });
  reel.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "mouse") return;
    hoverAnchor = selected;
    sweep(event);
  });
  reel.addEventListener("pointermove", sweep);
  reel.addEventListener("pointerleave", () => { hoverAnchor = null; });
  reel.addEventListener("pointerdown", (event) => {
    ignoreClick = false;
    touchStart = event.pointerType === "touch" ? event.clientX : null;
  });
  reel.addEventListener("pointerup", (event) => {
    if (touchStart === null) return;
    const distance = event.clientX - touchStart;
    touchStart = null;
    if (Math.abs(distance) < 22) return;
    ignoreClick = true;
    select(wrap(selected + (distance < 0 ? 1 : -1)));
  });
  reel.addEventListener("pointercancel", () => { touchStart = null; });
  reel.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown" && event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const direction = event.key === "ArrowUp" || event.key === "ArrowLeft" ? -1 : 1;
    select(wrap(selected + direction));
    tiles[selected].focus();
  });
  connect.addEventListener("click", linkSelected);
  dialog.querySelector(".oj-social-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    hoverAnchor = null;
    touchStart = null;
    preview.stop();
  });
  document.addEventListener("oddjobs:account", () => {
    if (dialog.open && !sameAccount()) dialog.close();
  });

  sendCode.addEventListener("click", async () => {
    if (!sameAccount() || !email) return;
    sendCode.disabled = true;
    try {
      const updated = await email.prepareVerification({ strategy: "email_code" });
      if (!dialog.open || !sameAccount()) return;
      email = updated;
      emailForm.hidden = false;
      status.textContent = "Check your inbox for the verification code.";
      emailForm.elements.code.focus();
    } catch {
      status.textContent = "Couldn’t send an email code. Try again in a moment.";
    } finally {
      sendCode.disabled = false;
    }
  });
  emailForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!sameAccount() || !email) return;
    event.submitter.disabled = true;
    try {
      const updated = await email.attemptVerification({ code: emailForm.elements.code.value.trim() });
      if (!dialog.open || !sameAccount()) return;
      email = updated;
      updateEmail();
      emailForm.reset();
      status.textContent = email.verification?.status === "verified" ? "Email verified." : "Email verification is pending.";
    } catch {
      status.textContent = "Couldn’t verify that code. Check it and try again.";
    } finally {
      event.submitter.disabled = false;
    }
  });

  const returnUrl = new URL(location.href);
  const returned = choices.find((option) => option.key === returnUrl.searchParams.get("social_return"));
  if (returned) {
    returnUrl.searchParams.delete("social_return");
    history.replaceState(history.state, "", returnUrl);
    document.addEventListener("DOMContentLoaded", () => open(returned), { once: true });
  }
})();
