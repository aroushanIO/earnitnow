(() => {
  const trigger = document.querySelector("[data-verify-account]");
  if (!trigger) return;
  const dialog = document.createElement("dialog");
  dialog.className = "oj-verify-dialog";
  dialog.setAttribute("aria-labelledby", "oj-verify-title");
  dialog.innerHTML = `
    <header>
      <h2 id="oj-verify-title">Account verification</h2>
      <button type="button" class="oj-directory-secondary" aria-label="Close account verification">×</button>
    </header>
    <p>Review the email and profile attached to your Oddjobs account.</p>
    <dl>
      <div><dt>Primary email</dt><dd data-email-state></dd></div>
      <div><dt>Oddjobs profile</dt><dd data-profile-state></dd></div>
    </dl>
    <p id="oj-verify-status" role="status"></p>
    <button type="button" class="oj-directory-primary" data-email-code hidden>Send verification code</button>
    <form hidden>
      <label>Verification code<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="12" required></label>
      <button type="submit" class="oj-directory-primary">Verify email</button>
    </form>
  `;
  document.body.append(dialog);
  const state = dialog.querySelector("[data-email-state]");
  const profile = dialog.querySelector("[data-profile-state]");
  const status = dialog.querySelector("#oj-verify-status");
  const form = dialog.querySelector("form");
  const send = dialog.querySelector("[data-email-code]");
  const close = dialog.querySelector("[aria-label='Close account verification']");
  let account;
  let email;
  let sessionId;

  function states() {
    const verified = email?.verification?.status === "verified";
    state.textContent = verified ? "Verified" : email ? "Verification needed" : "No email on file";
    state.classList.toggle("oj-verified", verified);
    send.hidden = verified || typeof email?.prepareVerification !== "function";
    form.hidden = true;
    profile.replaceChildren();
    if (account?.unsafeMetadata?.oddjobsProfile?.username) {
      profile.textContent = "Set up";
      profile.className = "oj-verified";
    } else {
      const link = document.createElement("a");
      link.href = "/profile/";
      link.textContent = "Open profile";
      profile.className = "";
      profile.append(link);
    }
  }

  async function withCurrentSession(control, action, errorMessage) {
    control.disabled = true;
    status.textContent = "";
    try {
      const clerk = await restoreAccount();
      if (!dialog.open || !sessionId || clerk?.session?.id !== sessionId) return;
      await action();
    } catch {
      status.textContent = errorMessage;
    } finally {
      control.disabled = false;
    }
  }

  trigger.addEventListener("click", async () => {
    const clerk = await restoreAccount();
    if (!clerk?.session || !clerk.user) {
      showSignup();
      return;
    }
    sessionId = clerk.session.id;
    account = clerk.user;
    email = account.primaryEmailAddress;
    status.textContent = "";
    form.reset();
    states();
    if (!dialog.open) dialog.showModal();
  });

  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    sessionId = undefined;
    account = undefined;
    email = undefined;
    form.reset();
  });
  document.addEventListener("oddjobs:account", (event) => {
    if (dialog.open && event.detail?.session?.id !== sessionId) dialog.close();
  });

  send.addEventListener("click", () => withCurrentSession(send, async () => {
    const current = email;
    const active = sessionId;
    const update = await current.prepareVerification({ strategy: "email_code" });
    if (!dialog.open || sessionId !== active) return;
    email = update;
    form.hidden = false;
    status.textContent = "Check your inbox for the verification code.";
    form.elements.code.focus();
  }, "Couldn’t send a code. Try again in a moment."));

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    withCurrentSession(event.submitter, async () => {
      const current = email;
      const active = sessionId;
      const update = await current.attemptVerification({ code: form.elements.code.value.trim() });
      if (!dialog.open || sessionId !== active) return;
      email = update;
      states();
      if (email.verification?.status === "verified") {
        form.reset();
        status.textContent = "Email verified.";
      } else {
        form.hidden = false;
        status.textContent = "Verification is still pending.";
      }
    }, "Couldn’t verify that code. Check it and try again.");
  });
})();
