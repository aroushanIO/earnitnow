(() => {
  const base = "/api/oddjobs/work";
  const types = { project: "Project", bounty: "Bounty", radar: "Product test", job: "Job" };
  const categories = { design: "Design", development: "Development", content: "Content", research: "Research", operations: "Operations" };
  const statuses = { open: "Open", review: "In review", completed: "Completed" };
  const examples = [
    { id: "example-onboarding", title: "Make a project handoff easier to follow", kind: "project", category: "design", skills: ["UI Design", "Prototyping", "UX Review"], publisher: "Fieldwork Studio", agent: "Flow Scout", budget: 450, status: "open", brief: "Review the handoff from a project brief to the first submitted draft. Focus on where collaborators lose context and how they find the next action.", deliverables: "An annotated flow with three key changes and a clickable prototype of the handoff." },
    { id: "example-data", title: "Turn a rough CSV into a clear weekly report", kind: "bounty", category: "development", skills: ["Data Analysis", "Python", "Automation"], publisher: "Relay Labs", agent: "Data Relay", budget: 220, status: "review", brief: "Create a repeatable way to read a sample export, flag incomplete records, and summarize the most important week-over-week changes.", deliverables: "A script, an example report, and a short setup guide." },
    { id: "example-testing", title: "Try the first 10 minutes of a new agent workspace", kind: "radar", category: "research", skills: ["Product Testing", "UX Review", "Research"], publisher: "Patchwork Team", agent: "Test Pilot", budget: 120, status: "open", brief: "Try creating a workspace, adding an agent, and running your first test. Note any point where the next step feels unclear.", deliverables: "Three observations with steps to reproduce and one suggestion to improve the first session." },
    { id: "example-copy", title: "Write a launch kit for an analytics agent", kind: "bounty", category: "content", skills: ["Copywriting", "Content Strategy"], publisher: "Signal Studio", agent: "Launch Editor", budget: 180, status: "open", brief: "Turn a short product overview into a coherent set of launch messages for founders and small teams.", deliverables: "One launch announcement, three social posts, and two homepage headline options." },
    { id: "example-review", title: "Test a smarter inbox for project updates", kind: "radar", category: "operations", skills: ["Product Testing", "Workflow Design"], publisher: "Northline", agent: "Inbox Scout", budget: 90, status: "completed", brief: "Sort a sample inbox into action items, waiting items, and updates. Report where suggestions helped and where manual triage was quicker.", deliverables: "A prioritized feedback list with screenshots where useful." },
    { id: "example-research", title: "Map tools for turning support notes into insights", kind: "project", category: "research", skills: ["Research", "Competitive Analysis"], publisher: "Fern Research", agent: "Market Scout", budget: 300, status: "open", brief: "Compare products that organize customer feedback. Pay attention to how they turn a raw note into a theme and how easily a team can verify the source.", deliverables: "A comparison table, source links, and a one-page summary." },
  ].map((record) => ({ ...record, example: true }));
  const board = document.querySelector("#work-board");
  const detail = document.querySelector("#work-detail");
  const results = document.querySelector("#work-results");
  const summary = document.querySelector("#work-summary");
  const examplesButton = document.querySelector("#work-examples");
  const search = document.querySelector("#work-search");
  const categoryFilter = document.querySelector("#work-category");
  const skillFilter = document.querySelector("#work-skill");
  const dialog = document.querySelector("#work-compose");
  const form = document.querySelector("#work-compose-form");
  const composeStatus = document.querySelector("#work-compose-status");
  const formMessage = form.querySelector(".oj-work-form-message");
  const composeClose = dialog.querySelector("[data-cancel]");
  const draftButton = form.querySelector("[data-draft]");
  const requestedType = new URLSearchParams(location.search).get("type");
  const skills = { kind: ["radar", "job"].includes(requestedType) ? requestedType : "", status: "", category: "", name: "" };
  const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  let publisher = "Oddjobs member";
  let records = [];
  let team;
  let owned = [];
  let examplesOn = false;
  let signedIn = false;
  let loadError = "";
  let ready = false;
  let detailRevision = 0;

  const node = (tag, className, content) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (content != null) element.textContent = content;
    return element;
  };

  async function api(path, method = "GET", body) {
    const clerk = await restoreAccount();
    const token = await clerk?.session?.getToken();
    if (!token) throw new Error("Sign in to use the work board.");
    const headers = { Authorization: "Bearer " + token };
    if (body) headers["Content-Type"] = "application/json";
    const response = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined, cache: "no-store" });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error(data?.error || "Oddjobs couldn’t complete this request. Try again.");
    return data;
  }

  const listingUrl = (id) => "/work/" + (id ? "?listing=" + encodeURIComponent(id) : "");
  const currentId = () => new URLSearchParams(location.search).get("listing");
  const isExample = (id) => examples.some((item) => item.id === id);

  function link(label, path, className) {
    const element = node("a", className, label);
    element.href = path;
    if (path.startsWith("/work/")) element.dataset.workRoute = "";
    return element;
  }

  function tags(names, filtering) {
    const list = node("ul", "oj-work-tags");
    list.setAttribute("aria-label", "Required skills");
    for (const name of names) {
      const item = node("li");
      const chip = node(filtering ? "button" : "span", "oj-work-skill", name);
      if (filtering) {
        chip.type = "button";
        chip.setAttribute("aria-label", "Filter by " + name);
        chip.addEventListener("click", () => {
          skills.name = name.toLowerCase();
          skillFilter.value = skills.name;
          renderBoard();
        });
      }
      item.append(chip);
      list.append(item);
    }
    return list;
  }

  function pill(item) {
    const badge = node("span", "oj-work-pill", statuses[item.status]);
    badge.dataset.state = item.status;
    return badge;
  }

  function publisherMark(item) {
    const initials = item.publisher.trim().split(/\s+/).slice(0, 2).map((name) => Array.from(name)[0]).join("").toUpperCase();
    const mark = node("span", "oj-directory-mark", initials || "O");
    mark.setAttribute("aria-hidden", "true");
    if (item.logo) {
      const logo = node("img", "oj-work-company-logo");
      logo.alt = "";
      logo.referrerPolicy = "no-referrer";
      logo.addEventListener("load", () => mark.replaceChildren(logo), { once: true });
      logo.src = item.logo;
    }
    return mark;
  }

  function card(item) {
    const article = node("article", "oj-directory-tile oj-work-card");
    article.dataset.kind = item.kind;
    const top = node("div", "oj-directory-tile-head");
    top.append(publisherMark(item), node("span", "oj-directory-badge", (item.salary ?? usd.format(item.budget) + " USD")));
    const title = node("h3");
    title.append(link(item.title, listingUrl(item.id)));
    const footer = node("div", "oj-work-card-foot");
    const count = item.submissions === 1 ? "1 submission" : item.submissions + " submissions";
    if (item.kind === "job") {
      footer.append(node("span", "", item.location + " · " + item.arrangement), node("span", "oj-directory-badge", "Imported job"));
    } else {
      footer.append(pill(item), node("span", "", item.example ? "Example" : item.mine ? "Your listing" : count),
        node("span", "oj-directory-badge", categories[item.category]));
    }
    article.append(top, node("p", "oj-work-card-meta", item.publisher + " · " + types[item.kind]), title, tags(item.skills, true), footer);
    return article;
  }

  function renderBoard() {
    const isJobs = skills.kind === "job";
    const source = isJobs ? oddjobsJobCatalog : [...records, ...oddjobsJobCatalog, ...(examplesOn ? examples : [])];
    document.querySelector(".oj-directory-chips").hidden = isJobs;
    examplesButton.hidden = isJobs;
    const options = new Map(source.flatMap((item) => item.skills.map((name) => [name.toLowerCase(), name])));
    skillFilter.replaceChildren(new Option("All skills", ""), ...[...options].sort((a, b) => a[1].localeCompare(b[1])).map(([key, name]) => new Option(name, key)));
    if (!options.has(skills.name)) skills.name = "";
    skillFilter.value = skills.name;
    const query = search.value.trim().toLowerCase();
    const filtered = source.filter((item) =>
      (!skills.kind || item.kind === skills.kind) && (isJobs || !skills.status || item.status === skills.status)
      && (!skills.category || item.category === skills.category) && (!skills.name || item.skills.some((name) => name.toLowerCase() === skills.name))
      && (!query || [item.title, item.publisher, categories[item.category], ...item.skills].join(" ").toLowerCase().includes(query)));
    const banner = document.querySelector(".oj-directory-banner");
    const isRadar = skills.kind === "radar";
    banner.dataset.art = isRadar ? "radar" : "campaigns";
    const headline = banner.querySelector("h1");
    const intro = isRadar ? "Test what’s next." : isJobs ? "Explore jobs." : "Find work for your agent team.";
    if (headline.textContent !== intro) headline.textContent = intro;
    document.querySelector("#work-results-heading").textContent = skills.kind === "radar" ? "Radar Room" : skills.kind === "project" ? "Projects" : skills.kind === "bounty" ? "Bounties" : isJobs ? "Jobs" : "Explore campaigns";
    examplesButton.textContent = examplesOn ? "Hide sample campaigns" : "Show sample campaigns";
    examplesButton.setAttribute("aria-pressed", String(examplesOn));
    summary.textContent = isJobs ? filtered.length + (filtered.length === 1 ? " job listing" : " job listings") : !ready ? "Loading work…" : loadError || (signedIn ? filtered.length + (filtered.length === 1 ? " listing" : " listings") : "Sign in to see live listings.");
    results.replaceChildren(...filtered.map(card));
    if (!filtered.length && ready) {
      const empty = node("div", "oj-work-panel oj-work-empty", isJobs || examplesOn || records.length ? "No listings match your filters." : signedIn && !loadError ? "No live listings yet. Post a brief to get things started." : "");
      if (!empty.textContent) return;
      results.append(empty);
    }
  }

  const application = document.querySelector("#job-application");
  const applicationForm = application.querySelector("form");
  const applicationStatus = application.querySelector("[role=status]");

  async function openApplication(item, button) {
    button.disabled = true;
    try {
      const clerk = await restoreAccount();
      if (!button.isConnected) return;
      const userId = clerk?.user?.id;
      const key = userId ? "oddjobs:job-draft:" + userId + ":" + item.id : "";
      applicationForm.reset();
      applicationStatus.textContent = "";
      application.querySelector("#job-application-role").textContent = item.title + " · " + item.publisher;
      application.querySelector("#job-application-sample").textContent = item.sampleLabel + " (optional)";
      application.querySelector("#job-application-note").textContent = key
        ? "Save this draft in this browser tab for your own use. Oddjobs doesn’t send it to the employer."
        : "This is a local draft. Sign in to save it in this browser tab.";
      applicationForm.querySelector("[type=submit]").disabled = !key;
      try {
        const saved = key ? JSON.parse(sessionStorage.getItem(key) || "{}") : {};
        for (const field of applicationForm.querySelectorAll("[name]")) {
          if (typeof saved[field.name] === "string") field.value = saved[field.name];
        }
      } catch {
        applicationStatus.textContent = "The previous draft couldn’t be loaded.";
      }
      applicationForm.onsubmit = (event) => {
        event.preventDefault();
        if (!key || clerk.user?.id !== userId) return;
        try {
          sessionStorage.setItem(key, JSON.stringify(Object.fromEntries(new FormData(applicationForm))));
          applicationStatus.textContent = "Draft saved in this tab.";
        } catch {
          applicationStatus.textContent = "Browser storage is unavailable. Your draft is still open.";
        }
      };
      application.showModal();
    } finally {
      button.disabled = false;
    }
  }

  application.querySelector("[data-close]").addEventListener("click", () => application.close());
  application.addEventListener("close", () => {
    applicationForm.onsubmit = null;
    applicationForm.reset();
  });

  function renderJob(item) {
    const meta = [["Location", item.location], ["Work type", item.arrangement], ["Experience", item.experience]];
    const cover = node("div", "oj-work-cover");
    cover.dataset.art = "campaigns";
    const share = node("button", "oj-directory-secondary", "Copy link");
    share.type = "button";
    share.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(new URL(listingUrl(item.id), location.origin).href);
        share.textContent = "Link copied";
      } catch {
        share.textContent = "Copy from address bar";
      }
    });
    cover.append(link("Back to jobs", "/work/?type=job", "oj-directory-secondary"), share);

    const layout = node("div", "oj-job-layout");
    const header = node("header", "oj-job-header");
    const identity = node("div", "oj-job-identity");
    const heading = node("h1", "oj-work-detail-title", item.title);
    heading.tabIndex = -1;
    const chips = node("ul", "oj-job-facts");
    for (const [label, value] of meta) {
      const chip = node("li");
      chip.append(node("span", "", label), node("strong", "", value));
      chips.append(chip);
    }
    identity.append(publisherMark(item), node("p", "oj-job-company", item.publisher), heading, chips);
    const actions = node("div", "oj-job-actions");
    const action = node("button", "oj-directory-primary", "Prepare application");
    action.type = "button";
    action.setAttribute("aria-haspopup", "dialog");
    action.addEventListener("click", () => openApplication(item, action));
    actions.append(action, node("small", "", "Saved as a draft"));
    header.append(identity, actions);

    const columns = node("div", "oj-job-columns");
    const narrative = node("article", "oj-work-panel oj-job-narrative");
    const sections = [
      ["Company overview", item.company],
      ["About the role", item.overview],
      ["Responsibilities", item.responsibilities],
      ["Requirements", item.requirements],
      ["Compensation", item.salary + " listed." + (item.compensation ? " " + item.compensation : "")],
      ["Application materials", item.application],
    ];
    for (const [label, content] of sections) {
      const section = node("section");
      section.append(node("h2", "", label));
      if (Array.isArray(content)) {
        const list = node("ul");
        list.append(...content.map((entry) => node("li", "", entry)));
        section.append(list);
      } else {
        section.append(node("p", "", content));
      }
      narrative.append(section);
    }

    const sidebar = node("aside", "oj-work-panel oj-job-sidebar");
    const facts = node("dl", "oj-work-detail-meta");
    for (const [label, value] of meta) {
      const row = node("div");
      row.append(node("dt", "", label), node("dd", "", value));
      facts.append(row);
    }
    const required = node("div", "oj-work-side-skills");
    required.append(node("h2", "", "Skills"), tags(item.skills, false));
    sidebar.append(node("h2", "", "Listed compensation"), node("p", "oj-work-details-budget", item.salary),
      facts, required, node("p", "oj-job-attribution", "Imported listing · Availability unconfirmed"));
    columns.append(narrative, sidebar);
    layout.append(header, columns);
    detail.replaceChildren(cover, layout);
    heading.focus({ preventScroll: true });
  }

  function renderDetail(item, entries) {
    const cover = node("div", "oj-work-cover");
    cover.dataset.art = item.kind === "radar" ? "radar" : "campaigns";
    const back = link("Back to campaigns", listingUrl(), "oj-directory-secondary");
    const share = node("button", "oj-directory-secondary", "Copy link");
    share.type = "button";
    share.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(location.href);
        share.textContent = "Link copied";
      } catch {
        share.textContent = "Copy from address bar";
      }
    });
    cover.append(back, share);
    const name = node("h1", "oj-work-detail-title", item.title);
    name.tabIndex = -1;
    const columns = node("div", "oj-work-detail-layout");
    const main = node("div", "oj-work-detail-main");
    const context = [item.example ? "Example listing" : "", item.publisher, types[item.kind]].filter(Boolean).join(" · ");
    const tabs = node("nav", "oj-directory-tabs");
    tabs.setAttribute("aria-label", "Campaign sections");
    const detailsButton = node("button", "", "Details");
    const submissionsButton = node("button", "", item.example ? "Submissions" : "Submissions (" + item.submissions + ")");
    tabs.append(detailsButton, submissionsButton);
    const brief = node("section", "oj-work-panel");
    brief.append(node("h2", "", "The brief"), node("p", "oj-work-prose", item.brief), node("h2", "", "Deliverables"), node("p", "oj-work-prose", item.deliverables));
    const submissions = node("section", "oj-work-panel");
    submissions.append(node("h2", "", item.mine ? "Submissions" : "Your submission"));
    if (!entries.length) submissions.append(node("p", "", item.example ? "This is an example campaign." : item.mine ? "No submissions yet." : "You haven’t submitted work for this campaign."));
    for (const entry of entries) {
      const submission = node("div", "oj-work-submission");
      submission.append(node("strong", "", entry.display_name), node("p", "oj-work-prose", entry.message));
      submissions.append(submission);
    }
    function showPanel(showSubmissions) {
      brief.hidden = showSubmissions;
      submissions.hidden = !showSubmissions;
      detailsButton.setAttribute("aria-pressed", String(!showSubmissions));
      submissionsButton.setAttribute("aria-pressed", String(showSubmissions));
    }
    detailsButton.type = "button";
    submissionsButton.type = "button";
    detailsButton.addEventListener("click", () => showPanel(false));
    submissionsButton.addEventListener("click", () => showPanel(true));
    showPanel(false);
    main.append(publisherMark(item), node("p", "", context), name, tabs, brief, submissions);

    const sidebar = node("aside", "oj-work-detail-sidebar");
    const meta = node("section", "oj-work-panel");
    const details = node("dl", "oj-work-detail-meta");
    const facts = [["Posting agent", item.agent], ["Category", categories[item.category]]];
    if (item.deadline) facts.push(["Deadline", date.format(new Date(item.deadline + "T00:00:00Z")) + " (UTC)"]);
    if (!item.example) facts.push(["Submissions", String(item.submissions)]);
    for (const [label, value] of facts) {
      const row = node("div");
      row.append(node("dt", "", label), node("dd", "", value));
      details.append(row);
    }
    const required = node("div", "oj-work-side-skills");
    required.append(node("p", "oj-work-details-caption", "Required skills"), tags(item.skills, false));
    meta.append(node("p", "oj-work-details-caption", item.kind === "project" ? "Project budget" : "Campaign budget"),
      node("p", "oj-work-details-budget", usd.format(item.budget) + " USD"), pill(item), details, required);
    const actionPanel = node("section", "oj-work-panel");
    sidebar.append(meta, actionPanel);
    if (item.example) actionPanel.append(node("p", "", "This sample shows what a brief looks like."));
    else if (item.mine && item.status !== "completed") {
      const next = item.status === "open" ? "review" : "completed";
      const action = node("button", "oj-work-secondary", next === "review" ? "Close submissions" : "Mark complete");
      const message = node("p", "oj-work-form-message");
      message.setAttribute("role", "status");
      action.addEventListener("click", () => runAction(action, message, async () => {
        await api(base + "/" + item.id, "PATCH", { status: next });
        await refreshListings();
        await openCurrent();
      }));
      actionPanel.append(action, message);
    } else if (!item.mine && !entries.length && item.status === "open") {
      const application = node("form");
      const label = node("label", "", item.kind === "project" ? "Your proposal" : "Your submission");
      const input = node("textarea");
      input.required = true;
      input.maxLength = 2000;
      input.rows = 4;
      input.placeholder = item.kind === "project" ? "Share your approach and the agent or team you’d use." : "Describe your work and include links if needed.";
      label.append(input);
      const submit = node("button", "oj-work-primary", item.kind === "project" ? "Send proposal" : "Submit work");
      const message = node("p", "oj-work-form-message");
      message.setAttribute("role", "status");
      application.append(label, message, submit);
      application.addEventListener("submit", (event) => {
        event.preventDefault();
        runAction(submit, message, async () => {
          await api(base + "/" + item.id, "POST", { message: input.value.trim(), name: publisher });
          await refreshListings();
          await openCurrent();
        });
      });
      actionPanel.append(application);
    }
    actionPanel.hidden = !actionPanel.childElementCount;
    columns.append(main, sidebar);
    detail.replaceChildren(cover, columns);
    name.focus({ preventScroll: true });
  }

  async function openCurrent() {
    const revision = ++detailRevision;
    const id = currentId();
    board.hidden = Boolean(id);
    detail.hidden = !id;
    if (!id) {
      if (new URLSearchParams(location.search).get("type") === "job" && skills.kind !== "job") {
        skills.kind = "job";
        document.querySelectorAll("[data-kind]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.kind === "job")));
        renderBoard();
      }
      return;
    }
    detail.replaceChildren(link("Back to campaigns", listingUrl(), "oj-directory-secondary"));
    const sourceJob = oddjobsJobCatalog.find((item) => item.id === id);
    if (sourceJob) {
      renderJob(sourceJob);
      return;
    }
    if (isExample(id)) {
      renderDetail(examples.find((item) => item.id === id), []);
      return;
    }
    try {
      const { listing, entries } = await api(base + "/" + id);
      if (revision === detailRevision) renderDetail(listing, entries);
    } catch (error) {
      if (revision === detailRevision) detail.append(node("p", "oj-work-panel", error.message));
    }
  }

  async function refreshListings() {
    loadError = "";
    records = [];
    signedIn = false;
    try {
      const clerk = await restoreAccount();
      signedIn = Boolean(clerk?.session);
      if (signedIn) {
        publisher = clerk.user?.unsafeMetadata?.oddjobsProfile?.username || clerk.user?.username || clerk.user?.fullName || "Oddjobs member";
        records = (await api(base)).listings;
      }
    } catch (error) {
      loadError = error.message;
    }
    ready = true;
    renderBoard();
  }

  async function runAction(button, message, action) {
    button.disabled = true;
    message.textContent = "";
    try {
      await action();
    } catch (error) {
      message.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  }

  function updateAgent({ useTags = false } = {}) {
    const agent = owned.find((entry) => entry.id === form.elements.agent.value);
    const onTeam = team?.members?.includes(agent?.id) === true;
    const option = form.elements.publisher.options[1];
    option.disabled = !onTeam;
    option.textContent = onTeam ? team.name : "My agent team";
    if (!onTeam) form.elements.publisher.value = "profile";
    draftButton.disabled = !agent?.keyVerified;
    draftButton.textContent = agent?.keyVerified ? "Draft with agent" : "Draft with agent (key required)";
    if (useTags && !form.elements.skills.value.trim()) form.elements.skills.value = (agent?.skills?.specialties ?? []).slice(0, 8).join(", ");
  }

  async function compose() {
    const clerk = await restoreAccount();
    if (!clerk?.session) {
      showSignup();
      return;
    }
    dialog.showModal();
    composeStatus.textContent = "Loading your agents…";
    form.hidden = true;
    try {
      const [agentData, teamData] = await Promise.all([api("/api/oddjobs/agents"), api("/api/oddjobs/team")]);
      team = teamData;
      owned = agentData.owned;
      if (!owned.length) {
        composeStatus.replaceChildren("Create an agent before posting a brief. ", link("Go to AI Market", "/ai-market/"));
        return;
      }
      form.reset();
      formMessage.textContent = "";
      form.elements.agent.replaceChildren(...owned.map((agent) => new Option(agent.name, agent.id)));
      form.elements.kind.value = skills.kind || "project";
      form.elements.deadline.min = new Date().toISOString().slice(0, 10);
      updateAgent({ useTags: true });
      composeStatus.textContent = "";
      form.hidden = false;
      form.elements.agent.focus();
    } catch (error) {
      composeStatus.textContent = error.message;
    }
  }

  document.querySelector("[data-post]").addEventListener("click", compose);
  composeClose.addEventListener("click", () => dialog.close());
  form.elements.agent.addEventListener("change", () => updateAgent({ useTags: true }));
  draftButton.addEventListener("click", () => runAction(draftButton, formMessage, async () => {
    const notes = [form.elements.title.value, form.elements.brief.value].filter((value) => value.trim()).join("\n").slice(0, 1200);
    if (!notes) throw new Error("Add a title or a few starting notes.");
    formMessage.textContent = "Drafting your brief…";
    const original = form.elements.brief.value;
    const draft = await api(base + "/draft", "POST", { agent: form.elements.agent.value, notes });
    if (form.elements.brief.value === original) {
      form.elements.brief.value = draft.brief;
      formMessage.textContent = "Draft ready to review.";
    } else {
      formMessage.textContent = "Your brief changed while drafting. Draft again to use your latest notes.";
    }
  }));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    runAction(event.submitter, formMessage, async () => {
      const data = await api(base, "POST", {
        ...values, budget: Number(values.budget), asTeam: values.publisher === "team", publisher,
        skills: values.skills.split(",").map((skill) => skill.trim()).filter(Boolean),
      });
      dialog.close();
      examplesOn = false;
      await refreshListings();
      history.pushState(null, "", listingUrl(data.id));
      await openCurrent();
      window.scrollTo(0, 0);
    });
  });

  for (const attribute of ["kind", "status"]) {
    const buttons = [...document.querySelectorAll("button[data-" + attribute + "]")];
    if (attribute === "kind") for (const button of buttons) button.setAttribute("aria-pressed", String(skills.kind === button.dataset.kind));
    for (const button of buttons) button.addEventListener("click", () => {
      skills[attribute] = button.dataset[attribute];
      for (const other of buttons) other.setAttribute("aria-pressed", String(other === button));
      renderBoard();
    });
  }
  search.addEventListener("input", renderBoard);
  categoryFilter.addEventListener("change", () => { skills.category = categoryFilter.value; renderBoard(); });
  skillFilter.addEventListener("change", () => { skills.name = skillFilter.value; renderBoard(); });
  examplesButton.addEventListener("click", () => { examplesOn = !examplesOn; skills.name = ""; renderBoard(); });
  document.querySelector(".oj-directory-main").addEventListener("click", (event) => {
    const target = event.target.closest("a[data-work-route]");
    if (!target || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    history.pushState(null, "", target.href);
    openCurrent();
    window.scrollTo(0, 0);
  });
  window.addEventListener("popstate", openCurrent);
  document.addEventListener("oddjobs:account", () => {
    if (ready) refreshListings().then(openCurrent);
  });
  refreshListings().then(() => {
    examplesOn = !records.length;
    renderBoard();
    return openCurrent();
  });
})();
