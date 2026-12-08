const companyEndpoint = "/api/oddjobs/company";
let companyDialog;
let accountMenu;
let accountMenuTrigger;

function placeCompanyButton(control) {
  const shell = control.closest(".button-primary-xs__wrapper") || control;
  const group = shell.parentElement;
  if (!group) return;
  const existing = shell.previousElementSibling;
  if (!control.hasAttribute("data-oddjobs-signed-in")) {
    if (existing?.classList.contains("oddjobs-company-button")) {
      existing.remove();
      delete group.dataset.oddjobsAccountGroup;
    }
    return;
  }
  if (existing?.classList.contains("oddjobs-company-button")) return;
  const button = document.createElement("button");
  button.className = "oddjobs-company-button";
  button.type = "button";
  button.textContent = "Add company";
  button.setAttribute("aria-haspopup", "dialog");
  button.addEventListener("click", async () => {
    const clerk = await restoreAccount();
    if (clerk?.isSignedIn) showCompanyProfile(clerk);
  });
  group.dataset.oddjobsAccountGroup = "";
  shell.before(button);
}

function showAccountMenu(clerk, trigger) {
  if (accountMenu?.matches(":popover-open")) {
    accountMenu.hidePopover();
    if (accountMenuTrigger === trigger) return;
  }
  if (!accountMenu) {
    accountMenu = document.createElement("div");
    accountMenu.id = "oddjobs-account-menu";
    accountMenu.className = "oddjobs-account-menu";
    accountMenu.popover = "auto";
    accountMenu.setAttribute("role", "menu");
    accountMenu.setAttribute("aria-label", "Account");
    accountMenu.innerHTML = '<button type="button" role="menuitem">Profile</button><button type="button" role="menuitem">Sign out</button>';
    const [profile, signOut] = accountMenu.querySelectorAll("button");
    profile.addEventListener("click", async () => {
      accountMenu.hidePopover();
      const active = await restoreAccount();
      if (active?.isSignedIn) showProfileOverview(active);
    });
    signOut.addEventListener("click", async () => {
      accountMenu.hidePopover();
      try {
        const active = await restoreAccount();
        if (active?.isSignedIn) await active.signOut();
        syncAccount(active);
      } catch {
        showStatus("Could not sign out", "Try again from the account menu.");
      }
    });
    accountMenu.addEventListener("toggle", () => {
      if (!accountMenu.matches(":popover-open")) accountMenuTrigger?.setAttribute("aria-expanded", "false");
    });
    accountMenu.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        (document.activeElement === profile ? signOut : profile).focus();
      }
    });
    document.body.append(accountMenu);
  }
  if (!clerk.isSignedIn) return;
  if (accountMenuTrigger && accountMenuTrigger !== trigger) accountMenuTrigger.setAttribute("aria-expanded", "false");
  accountMenuTrigger = trigger;
  const rect = trigger.getBoundingClientRect();
  accountMenu.style.top = Math.min(rect.bottom + 7, window.innerHeight - 105) + "px";
  accountMenu.style.left = Math.max(9, rect.right - 154) + "px";
  trigger.setAttribute("aria-controls", accountMenu.id);
  trigger.setAttribute("aria-expanded", "true");
  accountMenu.showPopover({ source: trigger });
  accountMenu.querySelector("button").focus();
}

function profileLink(value, hosts) {
  if (!value.trim()) return "";
  const source = value.trim();
  const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(source) ? source : "https://" + source);
  if (url.protocol !== "https:" || url.username || url.password || !hosts.includes(url.hostname.replace(/^www\./, ""))) throw new Error();
  return url.href;
}

function showProfileOverview(clerk) {
  if (document.querySelector("#oddjobs-profile-overview") || !clerk.user) return;
  const user = clerk.user;
  const details = user.unsafeMetadata?.oddjobsProfile ?? {};
  const badge = accountBadgeFor(user);
  const dialog = document.createElement("dialog");
  dialog.id = "oddjobs-profile-overview";
  dialog.className = "oddjobs-info-dialog";
  dialog.setAttribute("aria-labelledby", "oddjobs-profile-overview-title");
  dialog.innerHTML = `
    <form method="dialog"><button class="oddjobs-signup-close" type="submit" aria-label="Close profile">×</button></form>
    <div class="oddjobs-overview-top">
      <span class="oddjobs-overview-avatar" aria-hidden="true"></span>
      <div><h2 id="oddjobs-profile-overview-title"></h2><p class="oddjobs-overview-handle"></p></div>
    </div>
    <button class="oddjobs-info-outline oddjobs-edit-profile" type="button">Edit profile</button>
    <section class="oddjobs-info-section">
      <h3>About</h3>
      <p class="oddjobs-overview-bio"></p>
      <dl class="oddjobs-overview-details"></dl>
      <div class="oddjobs-overview-links"></div>
    </section>
  `;
  const fullName = [details.firstName || user.firstName, details.lastName || user.lastName].filter(Boolean).join(" ");
  dialog.querySelector("h2").textContent = fullName || "Your profile";
  const handle = details.username || user.username;
  dialog.querySelector(".oddjobs-overview-handle").textContent = handle ? "@" + handle : "";
  const avatar = dialog.querySelector(".oddjobs-overview-avatar");
  avatar.textContent = badge.initials;
  if (user.hasImage && user.imageUrl?.startsWith("https://img.clerk.com/")) {
    const image = new Image();
    image.alt = "";
    image.onload = () => avatar.replaceChildren(image);
    image.src = user.imageUrl;
  }
  dialog.querySelector(".oddjobs-overview-bio").textContent = details.bio || "Add a bio in Edit profile.";
  const rows = dialog.querySelector(".oddjobs-overview-details");
  for (const [label, value] of [["Profession", details.profession], ["Location", details.location], ["Skills", details.skills]]) {
    if (!value) continue;
    const row = document.createElement("div");
    const name = document.createElement("dt");
    const body = document.createElement("dd");
    name.textContent = label;
    body.textContent = value;
    row.append(name, body);
    rows.append(row);
  }
  const links = dialog.querySelector(".oddjobs-overview-links");
  for (const [label, key, hosts] of [["X", "x", ["x.com", "twitter.com"]], ["Telegram", "telegram", ["t.me", "telegram.me"]], ["GitHub", "github", ["github.com"]]]) {
    if (typeof details[key] !== "string") continue;
    try {
      const href = profileLink(details[key], hosts);
      if (!href) continue;
      const link = document.createElement("a");
      link.textContent = label;
      link.href = href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      links.append(link);
    } catch {
      // Older profiles may contain an invalid link.
    }
  }
  dialog.querySelector(".oddjobs-edit-profile").addEventListener("click", () => {
    dialog.close();
    showProfile(clerk);
  });
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
}

async function companyRequest(clerk, path = "", options = {}) {
  const token = await clerk.session?.getToken();
  if (!token) throw new Error("Sign in to manage your company profile.");
  const response = await fetch(companyEndpoint + path, {
    ...options,
    headers: { Authorization: "Bearer " + token },
    cache: "no-store",
  });
  if (!response.ok) {
    const issue = await response.json().catch(() => ({}));
    throw new Error(issue.error || "Could not load your company profile.");
  }
  return response;
}

async function showCompanyProfile(clerk) {
  if (companyDialog) return;
  const dialog = document.createElement("dialog");
  companyDialog = dialog;
  dialog.id = "oddjobs-company-profile";
  dialog.className = "oddjobs-info-dialog";
  dialog.setAttribute("aria-labelledby", "oddjobs-company-title");
  dialog.innerHTML = `
    <form method="dialog"><button class="oddjobs-signup-close" type="submit" aria-label="Close company profile">×</button></form>
    <h2 id="oddjobs-company-title">Create company profile</h2>
    <p class="oddjobs-company-intro">Your company profile and the person to contact about it.</p>
    <p class="oddjobs-company-message" role="status">Loading…</p>
    <form class="oddjobs-company-form" hidden>
      <fieldset>
        <section class="oddjobs-info-section" aria-labelledby="oj-company-contact">
          <h3 id="oj-company-contact">About you</h3>
          <label class="oddjobs-company-upload">
            <span class="oddjobs-company-thumb"><span aria-hidden="true">+</span><img alt="" hidden></span>
            <span>Contact photo <small>Optional · JPG, PNG or WebP up to 5 MB</small></span>
            <input type="file" name="contactPhoto" accept="image/jpeg,image/png,image/webp">
          </label>
          <div class="oddjobs-info-grid">
            <label>Contact name<input name="contactName" maxlength="120" required autocomplete="name"></label>
            <label>Contact username<input name="contactHandle" maxlength="32" required autocomplete="username"></label>
            <label>X profile <small>Optional</small><input name="x" maxlength="300" placeholder="x.com/username"></label>
            <label>Telegram <small>Optional</small><input name="telegram" maxlength="300" placeholder="t.me/username"></label>
          </div>
        </section>
        <section class="oddjobs-info-section" aria-labelledby="oj-company-details">
          <h3 id="oj-company-details">About your company</h3>
          <label class="oddjobs-company-upload">
            <span class="oddjobs-company-thumb"><span aria-hidden="true">+</span><img alt="" hidden></span>
            <span>Company logo <small>JPG, PNG or WebP up to 5 MB</small></span>
            <input type="file" name="logo" accept="image/jpeg,image/png,image/webp">
          </label>
          <div class="oddjobs-info-grid">
            <label>Company name<input name="name" maxlength="100" required autocomplete="organization"></label>
            <label>Company username<input name="handle" maxlength="32" required placeholder="your-company"></label>
            <label class="oddjobs-info-full">Short bio<textarea name="bio" maxlength="500" rows="3" required></textarea></label>
            <label>Website<input name="website" maxlength="300" inputmode="url" required placeholder="company.com"></label>
            <label>Company social<input name="social" maxlength="300" inputmode="url" required placeholder="https://…"></label>
          </div>
        </section>
      </fieldset>
      <button class="oddjobs-signup-continue" type="submit">Create company profile</button>
    </form>
  `;
  const form = dialog.querySelector(".oddjobs-company-form");
  const fields = form.querySelector("fieldset");
  const save = form.querySelector("button");
  const close = dialog.querySelector(".oddjobs-signup-close");
  const message = dialog.querySelector(".oddjobs-company-message");
  const heading = dialog.querySelector("h2");
  const elements = form.elements;
  const objectURLs = new Map();
  let company;
  let busy = false;

  function showImage(input, blob) {
    const image = input.closest("label").querySelector("img");
    if (objectURLs.has(input)) URL.revokeObjectURL(objectURLs.get(input));
    objectURLs.delete(input);
    image.hidden = !blob;
    if (!blob) {
      image.removeAttribute("src");
      return;
    }
    const url = URL.createObjectURL(blob);
    objectURLs.set(input, url);
    image.src = url;
  }

  for (const input of [elements.logo, elements.contactPhoto]) {
    input.addEventListener("change", () => {
      const file = input.files[0];
      input.setCustomValidity("");
      if (file && (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024)) {
        input.value = "";
        message.textContent = "Choose a JPG, PNG, or WebP up to 5 MB.";
      } else if (file) {
        message.textContent = "";
        showImage(input, file);
      }
    });
  }
  dialog.addEventListener("cancel", (event) => { if (busy) event.preventDefault(); });
  dialog.addEventListener("close", () => {
    for (const url of objectURLs.values()) URL.revokeObjectURL(url);
    dialog.remove();
    if (companyDialog === dialog) companyDialog = undefined;
  }, { once: true });
  document.body.append(dialog);
  dialog.showModal();

  const user = clerk.user;
  try {
    company = await (await companyRequest(clerk)).json();
    if (!dialog.open) return;
    const profile = user?.unsafeMetadata?.oddjobsProfile ?? {};
    elements.contactName.value = [profile.firstName || user?.firstName, profile.lastName || user?.lastName].filter(Boolean).join(" ");
    elements.contactHandle.value = profile.username || user?.username || "";
    elements.x.value = profile.x || "";
    elements.telegram.value = profile.telegram || "";

    if (company) {
      heading.textContent = "Company profile";
      save.textContent = "Save company profile";
      for (const key of ["contactName", "contactHandle", "x", "telegram", "name", "handle", "bio", "website", "social"]) {
        elements[key].value = company[key] || "";
      }
      for (const [input, path, exists] of [[elements.logo, "/logo", company.hasLogo], [elements.contactPhoto, "/contact-photo", company.hasContactPhoto]]) {
        if (exists) companyRequest(clerk, path).then((response) => response.blob())
          .then((blob) => { if (dialog.open && !input.files.length) showImage(input, blob); }).catch(() => {});
      }
    }
    message.textContent = "";
    form.hidden = false;
  } catch (error) {
    message.textContent = error.message;
    return;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy || clerk.user?.id !== user?.id) return;
    const data = new FormData(form);
    for (const key of ["logo", "contactPhoto"]) if (!elements[key].files.length) data.delete(key);
    if (!company?.hasLogo && !data.has("logo")) {
      message.textContent = "Upload a company logo.";
      elements.logo.focus();
      return;
    }
    data.set("revision", String(company?.revision ?? 0));
    busy = true;
    fields.disabled = true;
    save.disabled = true;
    close.disabled = true;
    save.textContent = "Saving…";
    message.textContent = "";
    try {
      company = await (await companyRequest(clerk, "", { method: "PUT", body: data })).json();
      elements.logo.value = "";
      elements.contactPhoto.value = "";
      elements.handle.value = company.handle;
      heading.textContent = "Company profile";
      message.textContent = "Company profile saved.";
    } catch (error) {
      message.textContent = error.message;
    } finally {
      busy = false;
      fields.disabled = false;
      save.disabled = false;
      close.disabled = false;
      save.textContent = company ? "Save company profile" : "Create company profile";
    }
  });
}

document.querySelectorAll("[data-oddjobs-signup]").forEach(placeCompanyButton);
document.addEventListener("oddjobs:account", (event) => {
  if (event.detail?.isSignedIn) return;
  if (accountMenu?.matches(":popover-open")) accountMenu.hidePopover();
  companyDialog?.close();
  document.querySelector("#oddjobs-profile-overview")?.close();
});
