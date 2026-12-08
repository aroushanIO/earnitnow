(() => {
  const providers = [
    {
      id: "openai", name: "OpenAI", family: "GPT", icon: "/auth-logos/chatgpt.png",
      secret: "OPENAI_API_KEY", keyUrl: "https://platform.openai.com/api-keys",
      exportUrl: "https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data",
      exportLabel: "Export from ChatGPT",
    },
    {
      id: "anthropic", name: "Anthropic", family: "Claude", mark: "✳",
      secret: "ANTHROPIC_API_KEY", keyUrl: "https://platform.claude.com/docs/en/get-api-key",
      exportUrl: "https://support.claude.com/en/articles/9450526-export-your-claude-data",
      exportLabel: "Export from Claude",
    },
    {
      id: "google", name: "Google", family: "Gemini", mark: "✦",
      secret: "GEMINI_API_KEY", keyUrl: "https://aistudio.google.com/app/apikey",
      exportUrl: "https://support.google.com/gemini/answer/16920332",
      exportLabel: "Export from Gemini",
    },
  ];
  const steps = ["Basics", "Behavior", "Model & data"];
  const fileTypes = /\.(pdf|txt|md|json|csv)$/i;
  const byteLimit = 20 * 1024 * 1024;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let dialog;
  let database;
  let agents = [];
  let shelf;
  let query = "";
  let oldestFirst = false;

  function openDatabase() {
    if (!database) {
      database = new Promise((resolve, reject) => {
        const request = indexedDB.open("oddjobs-agent-market", 1);
        request.onupgradeneeded = () => request.result.createObjectStore("agents", { keyPath: "id" });
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      }).catch((error) => {
        database = undefined;
        throw error;
      });
    }
    return database;
  }

  async function agentStore(mode, operation) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("agents", mode);
      const request = operation(transaction.objectStore("agents"));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error || request.error);
    });
  }

  async function saveAgent(agent) {
    await agentStore("readwrite", (store) => store.put(agent));
    agents = [...agents.filter((item) => item.id !== agent.id), agent];
  }

  function symbol(provider) {
    const card = document.createElement("span");
    card.className = "oj-agent-symbol";
    if (!provider) {
      card.textContent = "Choose a model";
      return card;
    }
    const icon = document.createElement(provider.icon ? "img" : "span");
    icon.className = "oj-agent-model-icon";
    icon.dataset.provider = provider.id;
    if (provider.icon) {
      icon.src = provider.icon;
      icon.alt = "";
    } else {
      icon.textContent = provider.mark;
      icon.setAttribute("aria-hidden", "true");
    }
    const label = document.createElement("span");
    label.textContent = provider.family;
    card.append(icon, label);
    return card;
  }

  function openWizard(agent) {
    if (dialog) {
      if (!dialog.open) dialog.showModal();
      return;
    }
    dialog = document.createElement("dialog");
    dialog.id = "oddjobs-agent";
    dialog.setAttribute("aria-labelledby", "oj-agent-title");
    dialog.innerHTML = `
      <div class="oj-agent-top">
        <div class="oj-agent-emblem" aria-hidden="true"><span></span><span></span></div>
        <button class="oj-agent-close" type="button" aria-label="Close Create Agent">×</button>
        <h2 id="oj-agent-title">${agent ? "Edit your agent" : "Create your agent"}</h2>
        <p>Give your agent a job, set its rules, and choose what it works with.</p>
      </div>
      <ol class="oj-agent-progress" aria-label="Setup progress"></ol>
      <form class="oj-agent-form" novalidate>
        <section class="oj-agent-step" aria-labelledby="oj-agent-basics">
          <h3 id="oj-agent-basics" tabindex="-1">What should your agent do?</h3>
          <label>Agent name<input name="agentName" required maxlength="64" placeholder="e.g. Research Scout"></label>
          <label>Role or specialty<input name="role" required maxlength="120" placeholder="e.g. Market research analyst"></label>
          <label>Goal<textarea name="goal" required maxlength="1500" rows="3" placeholder="Describe the task and what a good result looks like."></textarea></label>
        </section>
        <section class="oj-agent-step" aria-labelledby="oj-agent-behavior" hidden>
          <h3 id="oj-agent-behavior" tabindex="-1">How should it work?</h3>
          <label>Instructions<textarea name="instructions" required maxlength="8000" rows="4" placeholder="Describe the steps it should follow, sources to prefer, and when to ask for help."></textarea></label>
          <div class="oj-agent-grid">
            <label>Response format<select name="output"><option>Plain text</option><option>Markdown</option><option>JSON</option><option>Table</option></select></label>
            <label>Tone<select name="tone"><option>Clear and concise</option><option>Friendly</option><option>Professional</option><option>Technical</option></select></label>
          </div>
          <label>Boundaries <small>Optional</small><textarea name="boundaries" maxlength="2500" rows="2" placeholder="Tasks to avoid, limits to respect, or actions that need approval."></textarea></label>
          <label>Starter prompt <small>Optional</small><input name="starter" maxlength="300" placeholder="e.g. Find the top competitors and cite your sources."></label>
        </section>
        <section class="oj-agent-step" aria-labelledby="oj-agent-model" hidden>
          <h3 id="oj-agent-model" tabindex="-1">Choose a model and a setup method</h3>
          <div class="oj-agent-reel">
            <div class="oj-agent-reel-window" aria-hidden="true"></div>
          </div>
          <div class="oj-agent-choices" role="group" aria-label="AI model family"></div>
          <label>Exact model ID <small>Optional</small><input name="model" maxlength="120" placeholder="Leave blank to choose when you connect a runtime"></label>
          <fieldset class="oj-agent-mode">
            <legend>Setup method</legend>
            <label><input type="radio" name="mode" value="files" checked> Upload data</label>
            <label><input type="radio" name="mode" value="api"> API key setup</label>
          </fieldset>
          <div class="oj-agent-files">
            <label class="oj-agent-upload">Choose knowledge files<input name="knowledge" type="file" accept=".txt,.md,.json,.csv,.pdf" multiple><small>TXT, Markdown, JSON, CSV, or PDF · 20 MB total</small></label>
            <ul class="oj-agent-file-list" aria-label="Attached knowledge files"></ul>
            <a class="oj-agent-export-link" target="_blank" rel="noopener noreferrer" hidden></a>
            <small class="oj-agent-hint">Extract ZIP exports first and choose the files you want your agent to use.</small>
          </div>
          <div class="oj-agent-api" hidden>
            <p class="oj-agent-secret"></p>
            <a class="oj-agent-key-link" target="_blank" rel="noopener noreferrer" hidden>Get a provider API key</a>
            <small class="oj-agent-hint">Set this secret on the server when the agent runtime is connected.</small>
          </div>
        </section>
        <p class="oj-agent-error" role="alert"></p>
        <div class="oj-agent-actions">
          <button class="oj-agent-back" type="button" hidden>Back</button>
          <button class="oj-agent-next" type="button">Continue</button>
          <button class="oj-agent-create" type="submit" hidden>${agent ? "Save changes" : "Create agent"}</button>
        </div>
      </form>
    `;

    const form = dialog.querySelector("form");
    const progress = dialog.querySelector(".oj-agent-progress");
    const panels = Array.from(form.querySelectorAll(".oj-agent-step"));
    const back = dialog.querySelector(".oj-agent-back");
    const next = dialog.querySelector(".oj-agent-next");
    const create = dialog.querySelector(".oj-agent-create");
    const close = dialog.querySelector(".oj-agent-close");
    const error = dialog.querySelector(".oj-agent-error");
    const choices = dialog.querySelector(".oj-agent-choices");
    const reel = dialog.querySelector(".oj-agent-reel-window");
    const filesPanel = dialog.querySelector(".oj-agent-files");
    const apiPanel = dialog.querySelector(".oj-agent-api");
    const fileList = dialog.querySelector(".oj-agent-file-list");
    const exportLink = dialog.querySelector(".oj-agent-export-link");
    const keyLink = dialog.querySelector(".oj-agent-key-link");
    const secret = dialog.querySelector(".oj-agent-secret");
    const models = new Map();
    let step = 0;
    let provider;
    let roll;
    let busy = false;
    let files = [];

    for (const label of steps) {
      const item = document.createElement("li");
      item.textContent = label;
      progress.append(item);
    }

    function showStep(index, focus = true) {
      step = index;
      panels.forEach((panel, position) => {
        panel.hidden = index !== position;
        const item = progress.children[position];
        item.dataset.state = position < index ? "complete" : "";
        if (position === index) item.setAttribute("aria-current", "step");
        else item.removeAttribute("aria-current");
      });
      back.hidden = index === 0;
      next.hidden = index === steps.length - 1;
      create.hidden = !next.hidden;
      error.textContent = "";
      if (focus) panels[index].querySelector("h3").focus();
    }

    function validateStep(index) {
      for (const field of panels[index].querySelectorAll("[required]")) {
        field.value = field.value.trim();
        if (!field.reportValidity()) return false;
      }
      return true;
    }

    function updateMethod() {
      const api = form.elements.mode.value === "api";
      filesPanel.hidden = api;
      apiPanel.hidden = !api;
      exportLink.hidden = !provider;
      keyLink.hidden = !provider;
      secret.textContent = provider
        ? "Server secret: " + provider.secret
        : "Select a model to see which server secret to configure.";
      if (provider) {
        exportLink.href = provider.exportUrl;
        exportLink.textContent = provider.exportLabel;
        keyLink.href = provider.keyUrl;
      }
    }

    async function selectProvider(option) {
      provider = option;
      for (const [id, button] of models) button.setAttribute("aria-pressed", String(id === option.id));
      updateMethod();
      error.textContent = "";
      roll?.cancel();
      if (motion.matches || typeof reel.animate !== "function") {
        reel.replaceChildren(symbol(option));
        return;
      }

      const track = document.createElement("div");
      for (const entry of [...providers, ...providers, option]) track.append(symbol(entry));
      reel.replaceChildren(track);
      const distance = track.firstElementChild.offsetHeight * (track.childElementCount - 1);
      const animation = track.animate(
        [{ transform: "translateY(0)" }, { transform: "translateY(-" + distance + "px)" }],
        { duration: 495, easing: "cubic-bezier(.14,.66,.19,1)", fill: "forwards" },
      );
      roll = animation;
      try {
        await animation.finished;
        if (roll === animation) reel.replaceChildren(symbol(option));
      } catch {
        // Another selection started a new roll.
      }
    }

    function renderFiles() {
      fileList.replaceChildren();
      for (const file of files) {
        const row = document.createElement("li");
        const label = document.createElement("span");
        label.textContent = file.name;
        const remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = "Remove";
        remove.setAttribute("aria-label", "Remove " + file.name);
        remove.addEventListener("click", () => {
          files = files.filter((item) => item !== file);
          renderFiles();
          form.elements.knowledge.focus();
        });
        row.append(label, remove);
        fileList.append(row);
      }
    }

    for (const option of providers) {
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-pressed", "false");
      button.append(symbol(option));
      button.addEventListener("click", () => selectProvider(option));
      choices.append(button);
      models.set(option.id, button);
    }
    reel.append(symbol());
    if (agent) {
      form.elements.agentName.value = agent.name;
      form.elements.role.value = agent.role;
      form.elements.goal.value = agent.goal;
      form.elements.instructions.value = agent.behavior.instructions;
      form.elements.output.value = agent.behavior.responseFormat;
      form.elements.tone.value = agent.behavior.tone;
      form.elements.boundaries.value = agent.behavior.boundaries;
      form.elements.starter.value = agent.behavior.starterPrompt;
      form.elements.model.value = agent.model.id ?? "";
      form.elements.mode.value = agent.setup.method === "api-key" ? "api" : "files";
      files = agent.knowledgeFiles.slice();
      provider = providers.find((option) => option.id === agent.model.provider);
      if (provider) {
        models.get(provider.id).setAttribute("aria-pressed", "true");
        reel.replaceChildren(symbol(provider));
      }
      renderFiles();
    }
    updateMethod();
    showStep(0, false);

    form.elements.knowledge.addEventListener("change", () => {
      const selected = Array.from(form.elements.knowledge.files);
      form.elements.knowledge.value = "";
      const uniqueFiles = selected.filter((file) => !files.some((existing) =>
        existing.name === file.name && existing.size === file.size && existing.lastModified === file.lastModified
      ));
      if (uniqueFiles.some((file) => !fileTypes.test(file.name))) {
        error.textContent = "Choose TXT, Markdown, JSON, CSV, or PDF files.";
        return;
      }
      const updated = [...files, ...uniqueFiles];
      if (updated.reduce((total, file) => total + file.size, 0) > byteLimit) {
        error.textContent = "Keep the total file size at 20 MB or less.";
        return;
      }
      files = updated;
      error.textContent = "";
      renderFiles();
    });

    form.addEventListener("change", (event) => {
      if (event.target.name === "mode") {
        error.textContent = "";
        updateMethod();
      }
    });
    next.addEventListener("click", () => {
      if (validateStep(step)) showStep(step + 1);
    });
    back.addEventListener("click", () => showStep(step - 1));
    close.addEventListener("click", () => { if (!busy) dialog.close(); });
    dialog.addEventListener("cancel", (event) => { if (busy) event.preventDefault(); });
    const wizard = dialog;
    wizard.addEventListener("close", () => {
      wizard.remove();
      if (dialog === wizard) dialog = undefined;
    }, { once: true });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (busy) return;
      if (step < steps.length - 1) {
        next.click();
        return;
      }
      if (!provider) {
        error.textContent = "Choose a model family to continue.";
        choices.querySelector("button").focus();
        return;
      }
      const values = Object.fromEntries(new FormData(form));
      const api = values.mode === "api";
      if (!api && files.length === 0) {
        error.textContent = "Add a knowledge file or choose API key setup.";
        form.elements.knowledge.focus();
        return;
      }
      busy = true;
      create.disabled = true;
      back.disabled = true;
      close.disabled = true;
      panels[step].inert = true;
      create.textContent = "Saving…";
      error.textContent = "";
      try {
        const entry = {
          id: agent?.id ?? crypto.randomUUID(),
          createdAt: agent?.createdAt ?? Date.now(),
          version: 1,
          name: values.agentName,
          role: values.role,
          goal: values.goal,
          behavior: {
            instructions: values.instructions,
            responseFormat: values.output,
            tone: values.tone,
            boundaries: values.boundaries.trim(),
            starterPrompt: values.starter.trim(),
          },
          model: { provider: provider.id, family: provider.family, id: values.model.trim() || null },
          setup: { method: api ? "api-key" : "knowledge-files", secretName: api ? provider.secret : null },
          knowledgeFiles: api ? [] : files,
        };
        await saveAgent(entry);
        query = "";
        const search = marketSearch();
        if (search) search.value = "";
        renderAgents(entry.id);
        wizard.close();
        shelf?.querySelector("[data-saved-agent]")?.focus();
      } catch {
        error.textContent = "Could not save this agent. Check your browser’s storage and try again.";
      } finally {
        busy = false;
        create.disabled = false;
        back.disabled = false;
        close.disabled = false;
        panels[step].inert = false;
        create.textContent = agent ? "Save changes" : "Create agent";
      }
    });

    document.body.append(dialog);
    dialog.showModal();
  }

  function marketSearch() {
    return document.querySelector('input[placeholder="Search for AI Agents"]');
  }

  function renderAgents(activeId) {
    if (!shelf) return;
    const grid = shelf.querySelector(".oj-market-grid");
    const empty = shelf.querySelector(".oj-market-empty");
    const matches = agents.filter((agent) =>
      [agent.name, agent.role, agent.goal, agent.model.family].some((value) => value.toLowerCase().includes(query))
    ).sort((a, b) => oldestFirst ? a.createdAt - b.createdAt : b.createdAt - a.createdAt);

    grid.replaceChildren();
    empty.hidden = matches.length > 0;
    empty.textContent = agents.length ? "No agents match your search." : "Create an agent to see it here.";
    for (const agent of matches) {
      const card = document.createElement("article");
      card.className = "oj-market-card";
      const header = document.createElement("div");
      header.className = "oj-market-card-header";
      const type = symbol(providers.find((provider) => provider.id === agent.model.provider));
      const status = document.createElement("span");
      status.className = "oj-market-card-status";
      status.textContent = "Setup saved";
      header.append(type, status);
      const title = document.createElement("h3");
      title.textContent = agent.name;
      const role = document.createElement("p");
      role.className = "oj-market-role";
      role.textContent = agent.role;
      const goal = document.createElement("p");
      goal.className = "oj-market-goal";
      goal.textContent = agent.goal;
      const footer = document.createElement("div");
      footer.className = "oj-market-card-footer";
      const info = document.createElement("span");
      const count = agent.knowledgeFiles.length;
      info.textContent = agent.setup.method === "api-key" ? "Awaiting model connection" : count + (count === 1 ? " knowledge file" : " knowledge files");
      const edit = document.createElement("button");
      edit.type = "button";
      edit.textContent = "Edit";
      edit.setAttribute("aria-label", "Edit " + agent.name);
      if (agent.id === activeId) edit.dataset.savedAgent = "";
      edit.addEventListener("click", () => openWizard(agent));
      footer.append(info, edit);
      card.append(header, title, role, goal, footer);
      grid.append(card);
    }
  }

  function importedAgent(draft) {
    if (draft?.kind !== "oddjobs-agent-draft" || draft.version !== 1) throw new Error("draft");
    const provider = providers.find((option) => option.id === draft.model?.provider);
    const method = draft.setup?.method;
    if (!provider || (method !== "api-key" && method !== "knowledge-files")) throw new Error("draft");
    const name = typeof draft.name === "string" ? draft.name.trim() : "";
    const role = typeof draft.role === "string" ? draft.role.trim() : "";
    const goal = typeof draft.goal === "string" ? draft.goal.trim() : "";
    const instructions = typeof draft.behavior?.instructions === "string" ? draft.behavior.instructions.trim() : "";
    if (!name || name.length > 64 || !role || role.length > 120 || !goal || goal.length > 1500
      || !instructions || instructions.length > 8000) throw new Error("draft");
    const string = (value, max) => typeof value === "string" ? value.slice(0, max) : "";
    const files = [];
    let bytes = 0;
    if (method === "knowledge-files") {
      if (!Array.isArray(draft.knowledgeFiles) || !draft.knowledgeFiles.length) throw new Error("draft");
      for (const item of draft.knowledgeFiles) {
        if (typeof item?.name !== "string" || !fileTypes.test(item.name) || item.encoding !== "base64"
          || typeof item.content !== "string" || item.content.length > Math.ceil(byteLimit / 3) * 4) throw new Error("draft");
        const data = Uint8Array.from(atob(item.content), (char) => char.charCodeAt(0));
        bytes += data.byteLength;
        if (bytes > byteLimit) throw new Error("draft");
        files.push(new File([data], item.name, { type: string(item.type, 120) }));
      }
    }
    return {
      id: crypto.randomUUID(), createdAt: Date.now(), version: 1, name, role, goal,
      behavior: {
        instructions,
        responseFormat: ["Plain text", "Markdown", "JSON", "Table"].includes(draft.behavior.responseFormat)
          ? draft.behavior.responseFormat : "Plain text",
        tone: ["Clear and concise", "Friendly", "Professional", "Technical"].includes(draft.behavior.tone)
          ? draft.behavior.tone : "Clear and concise",
        boundaries: string(draft.behavior.boundaries, 2500),
        starterPrompt: string(draft.behavior.starterPrompt, 300),
      },
      model: { provider: provider.id, family: provider.family, id: string(draft.model.id, 120) || null },
      setup: { method, secretName: method === "api-key" ? provider.secret : null },
      knowledgeFiles: files,
    };
  }

  function createShelf() {
    const section = document.createElement("section");
    section.id = "oj-market-agents";
    section.setAttribute("aria-labelledby", "oj-market-title");
    section.innerHTML = `
      <div class="oj-market-heading">
        <div><h2 id="oj-market-title">Your agents</h2><p>Saved in this browser</p></div>
        <button class="oj-market-import" type="button">Import a previous draft</button>
        <input type="file" aria-label="Import an Oddjobs draft" accept=".json,application/json" hidden>
      </div>
      <p class="oj-market-message" role="status"></p>
      <div class="oj-market-grid"></div>
      <p class="oj-market-empty"></p>
    `;
    const input = section.querySelector("input");
    const action = section.querySelector(".oj-market-import");
    const message = section.querySelector(".oj-market-message");
    action.addEventListener("click", () => input.click());
    input.addEventListener("change", async () => {
      const file = input.files[0];
      input.value = "";
      if (!file) return;
      action.disabled = true;
      message.textContent = "";
      try {
        if (file.size > 30 * 1024 * 1024) throw new Error("draft");
        const agent = importedAgent(JSON.parse(await file.text()));
        await saveAgent(agent);
        query = "";
        const search = marketSearch();
        if (search) search.value = "";
        renderAgents(agent.id);
        message.textContent = agent.name + " imported.";
      } catch {
        message.textContent = "Could not import that file. Choose an Oddjobs draft JSON with up to 20 MB of attachments.";
      } finally {
        action.disabled = false;
      }
    });
    return section;
  }

  function mountMarket() {
    const label = Array.from(document.querySelectorAll("div.cursor-pointer")).find(
      (element) => !element.childElementCount && element.textContent.trim() === "Create Agent"
    );
    const search = marketSearch();
    if (!label || !search) return;
    const launcher = label.parentElement;
    if (!launcher.hasAttribute("data-oddjobs-create-agent")) {
      launcher.dataset.oddjobsCreateAgent = "";
      launcher.setAttribute("role", "button");
      launcher.setAttribute("tabindex", "0");
      launcher.setAttribute("aria-label", "Create Agent");
      launcher.setAttribute("aria-haspopup", "dialog");
    }

    let toolbar = launcher.parentElement;
    while (toolbar && !toolbar.contains(search)) toolbar = toolbar.parentElement;
    if (!toolbar) return;

    if (!shelf) {
      shelf = createShelf();
      renderAgents();
    }
    if (toolbar.nextElementSibling !== shelf) toolbar.after(shelf);
    const existingResults = shelf.nextElementSibling;
    if (existingResults?.matches('div[class*="max-w-[1024px]"]')) existingResults.dataset.ojMarketOriginalResults = "";
    const originalEmpty = Array.from(toolbar.parentElement.children).find((element) =>
      element !== shelf && element.textContent.trim() === "No agents found"
    );
    if (originalEmpty) originalEmpty.dataset.ojMarketOriginalResults = "";
  }

  mountMarket();
  new MutationObserver(mountMarket).observe(document.body, { childList: true, subtree: true });
  agentStore("readonly", (store) => store.getAll()).then((stored) => {
    const current = new Map(stored.map((agent) => [agent.id, agent]));
    for (const agent of agents) current.set(agent.id, agent);
    agents = Array.from(current.values());
    renderAgents();
  }).catch(() => {
    const message = shelf?.querySelector(".oj-market-message");
    if (message) message.textContent = "Could not load agents from this browser.";
  });

  document.addEventListener("input", (event) => {
    if (event.target !== marketSearch()) return;
    query = event.target.value.trim().toLowerCase();
    renderAgents();
  });
  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    if (event.target.closest("[data-oddjobs-create-agent]")) {
      event.preventDefault();
      event.stopImmediatePropagation();
      openWizard();
      return;
    }
    const choice = event.target.closest("div.cursor-pointer")?.textContent.trim();
    if (choice === "Latest" || choice === "Oldest") {
      oldestFirst = choice === "Oldest";
      renderAgents();
    }
  }, { capture: true });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    if (!(event.target instanceof Element) || !event.target.matches("[data-oddjobs-create-agent]")) return;
    event.preventDefault();
    openWizard();
  });
})();
