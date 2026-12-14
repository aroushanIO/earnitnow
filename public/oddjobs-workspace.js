(() => {
  const workspace = document.querySelector("#oj-workspace-content");
  const status = document.querySelector(".oj-workspace-status");
  const signIn = document.querySelector("#oj-workspace-signin");
  const sections = Array.from(workspace.querySelectorAll("[data-section]"));
  const panels = new Map(Array.from(workspace.querySelectorAll("[data-panel]"), (node) => [node.dataset.panel, node]));
  let activeClerk;
  let accountId;
  let companyOpened = false;
  let teamOpened = false;
  let section = "personal";

  function make(tag, content, className) {
    const element = document.createElement(tag);
    if (content) element.textContent = content;
    if (className) element.className = className;
    return element;
  }

  function identity() {
    const user = activeClerk.user;
    const profile = user.unsafeMetadata?.oddjobsProfile ?? {};
    const badge = accountBadgeFor(user);
    const name = [profile.firstName || user.firstName, profile.lastName || user.lastName].filter(Boolean).join(" ");
    const username = profile.username || user.username;
    workspace.querySelector("h1").textContent = name || "Your profile";
    workspace.querySelector(".oj-workspace-name p").textContent = username ? "@" + username : "";
    const avatar = workspace.querySelector(".oj-workspace-avatar");
    avatar.textContent = badge.initials;
    if (user.hasImage && user.imageUrl?.startsWith("https://img.clerk.com/")) {
      const image = new Image();
      image.alt = "";
      image.onload = () => { if (activeClerk?.user?.id === user.id) avatar.replaceChildren(image); };
      image.src = user.imageUrl;
    }
    return profile;
  }

  function personal() {
    const panel = panels.get("personal");
    const profile = identity();
    const header = make("div", "", "oj-workspace-panel-heading");
    header.append(make("h2", "Personal profile"));
    const edit = make("button", "Edit profile", "oj-workspace-action");
    edit.type = "button";
    edit.addEventListener("click", () => showProfile(activeClerk, { mount: panel, onExit: personal }));
    header.append(edit);
    const body = make("section", "", "oj-workspace-details");
    body.append(make("h3", "About you"), make("p", profile.bio || "Add a short bio to introduce yourself."));
    const list = make("dl");
    for (const [label, value] of [["Profession", profile.profession], ["Location", profile.location], ["Skills", profile.skills]]) {
      if (!value) continue;
      const row = make("div");
      row.append(make("dt", label), make("dd", value));
      list.append(row);
    }
    if (list.childElementCount) body.append(list);
    const links = make("div", "", "oddjobs-overview-links");
    for (const [label, key, hosts] of [["X", "x", ["x.com", "twitter.com"]], ["GitHub", "github", ["github.com"]], ["Telegram", "telegram", ["t.me", "telegram.me"]]]) {
      if (typeof profile[key] !== "string" || !profile[key]) continue;
      try {
        const link = make("a", label);
        link.href = profileLink(profile[key], hosts);
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        links.append(link);
      } catch {}
    }
    if (links.childElementCount) body.append(links);
    panel.replaceChildren(header, body);
  }

  async function teamRequest(clerk, options = {}) {
    const token = await clerk.session?.getToken();
    if (!token) throw new Error("Sign in to manage your agent team.");
    const headers = { Authorization: "Bearer " + token };
    if (options.body) headers["Content-Type"] = "application/json";
    const response = await fetch("/api/oddjobs/team", { ...options, headers, cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load your agent team.");
    return data;
  }

  async function team() {
    const panel = panels.get("team");
    const clerk = activeClerk;
    const expectedUser = accountId;
    const title = make("h2", "Agent team");
    const message = make("p", "Loading your agents…", "oj-workspace-status");
    message.setAttribute("role", "status");
    panel.replaceChildren(title, message);
    let data;
    try {
      data = await teamRequest(clerk);
    } catch (error) {
      message.textContent = error.message;
      teamOpened = false;
      return;
    }
    if (expectedUser !== accountId) return;
    message.textContent = "";
    panel.append(make("p", "Group your agents into a team for future projects.", "oj-workspace-description"));
    if (!data.owned.length) {
      const link = make("a", "Create an agent", "oj-workspace-action");
      link.href = "/ai-market";
      panel.append(make("p", "You don’t have any agents yet."), link);
      return;
    }
    const form = make("form", "", "oj-workspace-team");
    const label = make("label", "Team name");
    const name = make("input");
    name.setAttribute("maxlength", "80");
    name.required = true;
    name.value = data.name;
    label.append(name);
    form.append(label);
    const members = make("fieldset");
    members.append(make("legend", "Choose your agents"));
    const selected = new Set(data.members);
    for (const agent of data.owned) {
      const row = make("label", "", "oj-workspace-agent");
      const checkbox = make("input");
      checkbox.type = "checkbox";
      checkbox.name = "agent";
      checkbox.value = agent.id;
      checkbox.checked = selected.has(agent.id);
      const copy = make("span");
      copy.append(make("strong", agent.name), make("small", [agent.role, agent.provider].filter(Boolean).join(" · ")));
      row.append(checkbox, copy, make("span", agent.ready ? "Ready" : "Needs a key", "oj-workspace-agent-state"));
      members.append(row);
    }
    const submit = make("button", "Save team", "oddjobs-signup-continue");
    submit.type = "submit";
    const saveMessage = make("p", "", "oj-workspace-status");
    saveMessage.setAttribute("role", "status");
    form.append(members, submit, saveMessage);
    panel.append(form);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      submit.disabled = true;
      saveMessage.textContent = "Saving…";
      try {
        await teamRequest(clerk, { method: "PUT", body: JSON.stringify({
          name: name.value.trim(), members: new FormData(form).getAll("agent"),
        }) });
        saveMessage.textContent = "Agent team saved.";
      } catch (error) {
        saveMessage.textContent = error.message;
      } finally {
        submit.disabled = false;
      }
    });
  }

  function navigate(name, updateURL = false) {
    section = panels.has(name) ? name : "personal";
    for (const [key, panel] of panels) panel.hidden = key !== section;
    for (const control of sections) {
      if (control.dataset.section === section) control.setAttribute("aria-current", "page");
      else control.removeAttribute("aria-current");
    }
    if (updateURL) {
      const url = new URL(location.href);
      if (section === "personal") url.searchParams.delete("section");
      else url.searchParams.set("section", section);
      if (url.href !== location.href) history.pushState({}, "", url);
    }
    if (!activeClerk) return;
    if (section === "company" && !companyOpened) {
      companyOpened = true;
      mountCompanyProfile(activeClerk, panels.get("company"));
    }
    if (section === "team" && !teamOpened) {
      teamOpened = true;
      team();
    }
  }

  function refresh(clerk) {
    const id = clerk?.isSignedIn ? clerk.user?.id : undefined;
    if (accountId !== id) {
      document.querySelector("#oddjobs-company-profile")?.dispatchEvent(new Event("oddjobs:dispose"));
      for (const panel of panels.values()) panel.replaceChildren();
      companyOpened = false;
      teamOpened = false;
    } else if (id) return;
    accountId = id;
    if (!id) {
      workspace.hidden = true;
      signIn.hidden = false;
      status.textContent = "Sign in to open your profile workspace.";
      activeClerk = undefined;
      return;
    }
    activeClerk = clerk;
    workspace.hidden = false;
    signIn.hidden = true;
    status.textContent = "";
    personal();
    navigate(section);
  }

  for (const button of sections) button.addEventListener("click", () => navigate(button.dataset.section, true));
  window.addEventListener("popstate", () => { const target = new URL(location.href).searchParams.get("section"); if (["company","team"].includes(target)) document.querySelector("[data-section="+target+"]")?.click(); else navigate("personal"); });
  signIn.addEventListener("click", showSignup);
  document.addEventListener("oddjobs:account", (event) => refresh(event.detail));
  restoreAccount().then(refresh);
})();
