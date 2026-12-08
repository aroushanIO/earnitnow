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
    <div class="oj-social-linked-heading">
      <h3>Connected accounts</h3>
      <button type="button" class="oj-social-add" aria-controls="oj-social-picker" aria-expanded="false"><span aria-hidden="true">+</span> Add social</button>
    </div>
    <ul class="oj-social-list"></ul>
    <section id="oj-social-picker" aria-label="Choose a social account" hidden>
      <div class="oj-social-picker-row">
        <button type="button" class="oj-social-arrow" data-move="-1" aria-label="Previous social">‹</button>
        <div class="oj-social-reel" role="status" aria-live="polite" aria-atomic="true"></div>
        <button type="button" class="oj-social-arrow" data-move="1" aria-label="Next social">›</button>
        <button type="button" class="oj-social-connect"></button>
      </div>
      <p class="oj-social-picker-hint"></p>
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
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const list = dialog.querySelector(".oj-social-list");
  const add = dialog.querySelector(".oj-social-add");
  const picker = dialog.querySelector("#oj-social-picker");
  const reel = dialog.querySelector(".oj-social-reel");
  const source = dialog.querySelector(".oj-social-source");
  const hint = dialog.querySelector(".oj-social-picker-hint");
  const connect = dialog.querySelector(".oj-social-picker-row > .oj-social-connect");
  const arrows = [...dialog.querySelectorAll("[data-move]")];
  const status = dialog.querySelector(".oj-social-status");
  const emailState = dialog.querySelector("[data-email-state]");
  const profileState = dialog.querySelector("[data-profile-state]");
  const emailForm = dialog.querySelector("form");
  const sendCode = dialog.querySelector("[data-email-code]");
  let clerk;
  let email;
  let sessionId;
  let userId;
  let available = choices;
  let selected = 0;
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

  function showPicker(show) {
    picker.hidden = !show || !available.length;
    add.setAttribute("aria-expanded", String(!picker.hidden));
  }

  function setBusy(value) {
    busy = value;
    add.disabled = value || !available.length;
    connect.disabled = value || !available.length;
    arrows.forEach((button) => { button.disabled = value || available.length < 2; });
  }

  function updateReel(direction = 0) {
    const option = available[selected];
    const chip = icon(option);
    source.replaceChildren(icon(option));
    if (!option) {
      reel.replaceChildren();
      return;
    }
    const row = document.createElement("span");
    row.className = "oj-social-reel-item";
    row.append(chip, option.label);
    for (const animation of reel.getAnimations({ subtree: true })) animation.cancel();
    reel.replaceChildren(row);
    if (direction && !reduced.matches) row.animate([
      { transform: "translateY(" + (direction > 0 ? 32 : -32) + "px)", opacity: .25 },
      { transform: "translateY(0)", opacity: 1 },
    ], { duration: 265, easing: "cubic-bezier(.18,.78,.24,1)" });
    connect.textContent = "Connect " + option.label;
    hint.textContent = option.key === "x" ? "Recommended first connection" : "You’ll approve the connection with " + option.label + ".";
  }

  function updateConnections(preferred, openPicker) {
    const linked = verifiedAccounts();
    available = choices.filter((option) => !linked.some((account) => providerKey(account) === option.key));
    const next = available.findIndex((option) => option.key === preferred);
    selected = Math.max(0, next);
    list.replaceChildren();
    for (const account of linked) {
      const provider = providerKey(account);
      if (!provider) continue;
      const option = choices.find((choice) => choice.key === provider);
      const item = document.createElement("li");
      const name = document.createElement("span");
      name.textContent = option?.label ?? provider;
      const verified = document.createElement("span");
      verified.className = "oj-social-connected";
      verified.textContent = "Connected";
      item.append(icon(option), name, verified);
      list.append(item);
    }
    if (!list.childElementCount) {
      const empty = document.createElement("li");
      empty.className = "oj-social-empty";
      empty.textContent = "No social accounts connected.";
      list.append(empty);
    }
    showPicker(openPicker);
    setBusy(false);
    updateReel();
    preview.update(linked.length);
  }

  function rotate(direction) {
    if (busy || available.length < 2) return;
    selected = (selected + direction + available.length) % available.length;
    updateReel(direction);
    preview.update(verifiedAccounts().length, true);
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
    const xConnected = verifiedAccounts().some((account) => providerKey(account) === "x");
    const completed = returned && verifiedAccounts().some((account) => providerKey(account) === returned.key);
    updateConnections("x", !xConnected || Boolean(returned && !completed));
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
    const option = available[selected];
    if (!option || !sameAccount() || busy) return;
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
        updateConnections("x", false);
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
    showPicker(picker.hidden);
    if (!picker.hidden) connect.focus();
  });
  arrows.forEach((button) => button.addEventListener("click", () => rotate(Number(button.dataset.move))));
  picker.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown" && event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    rotate(event.key === "ArrowUp" || event.key === "ArrowLeft" ? -1 : 1);
  });
  connect.addEventListener("click", linkSelected);
  dialog.querySelector(".oj-social-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => preview.stop());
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
