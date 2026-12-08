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
  const steps = ["Basics", "Behavior", "Skills", "Model & data"];
  const skillPresets = ["UI Design", "UX Review", "Research", "Copywriting", "Data Analysis", "Code Review", "Visual Design", "Project Planning"];
  const maxSpecialties = 16;
  const fileTypes = /\.(pdf|txt|md|json|csv)$/i;
  const byteLimit = 20 * 1024 * 1024;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let dialog;
  let database;
  const endpoint = "/api/oddjobs/agents";
  let agents = [];
  let localDrafts = [];
  let sharedAgents = [];
  let savedSession;
  let accountRevision = 0;
  let accessDialog;
  let chatPanel;
  let chatTrigger;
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

  async function accountRequest(path = "", options = {}) {
    const clerk = await loadClerk();
    const token = await clerk.session?.getToken();
    if (!token) throw new Error("Sign in to Oddjobs first.");
    const headers = new Headers(options.headers);
    headers.set("Authorization", "Bearer " + token);
    const response = await fetch(endpoint + path, { ...options, headers, cache: "no-store" });
    const data = await response.json().catch(() => undefined);
    if (!response.ok || !data) {
      const error = new Error(data?.error || "Could not reach Oddjobs. Try again.");
      error.canSaveUnverified = data?.canSaveUnverified === true;
      throw error;
    }
    return data;
  }

  function sendJSON(method, data) {
    return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) };
  }

  async function saveAgent(agent, apiKey = "", allowUnverified = false) {
    const form = new FormData();
    const { knowledgeFiles, ...config } = agent;
    config.retainedFiles = knowledgeFiles.filter((file) => file.id).map((file) => file.id);
    form.set("configuration", JSON.stringify(config));
    for (const file of knowledgeFiles) if (file instanceof File) form.append("files", file);
    if (apiKey) form.set("apiKey", apiKey);
    if (allowUnverified) form.set("allowUnverified", "true");
    const revision = accountRevision;
    const saved = await accountRequest("/" + agent.id, { method: "PUT", body: form });
    if (revision !== accountRevision) throw new Error("The active account changed.");
    agents = [...agents.filter((item) => item.id !== saved.id), saved];
    if (localDrafts.some((entry) => entry.id === saved.id)) {
      localDrafts = localDrafts.filter((entry) => entry.id !== saved.id);
      await agentStore("readwrite", (store) => store.delete(saved.id)).catch(() => {});
    }
    return saved;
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

  async function openWizard(agent) {
    const clerk = await loadClerk().catch(() => null);
    if (!clerk?.session) {
      showSignup();
      return;
    }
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
        <section class="oj-agent-step" aria-labelledby="oj-agent-skills" hidden>
          <h3 id="oj-agent-skills" tabindex="-1">What skills should it use?</h3>
          <p class="oj-agent-hint">Pick specialties to guide the agent’s work, or add your own.</p>
          <div class="oj-agent-skill-options" role="group" aria-label="Suggested skills"></div>
          <div>
            <label for="oj-agent-custom-skill">Add a custom skill</label>
            <div class="oj-agent-custom-skill">
              <input id="oj-agent-custom-skill" name="customSkill" maxlength="40" placeholder="e.g. Design system audits">
              <button type="button" class="oj-agent-add-skill">Add</button>
            </div>
          </div>
          <ul class="oj-agent-custom-skills" aria-label="Custom skills" hidden></ul>
          <p class="oj-agent-skill-status" role="status"></p>
          <p class="oj-agent-hint">Set up image generation under Model &amp; data.</p>
        </section>
        <section class="oj-agent-step" aria-labelledby="oj-agent-model" hidden>
          <h3 id="oj-agent-model" tabindex="-1">Choose a model and a setup method</h3>
          <div class="oj-agent-reel">
            <div class="oj-agent-reel-window" aria-hidden="true"></div>
          </div>
          <div class="oj-agent-choices" role="group" aria-label="AI model family"></div>
          <label class="oj-agent-skill" hidden><input type="checkbox" name="imageSkill" value="yes"><span>Image generation <small>Optional skill</small></span></label>
          <label>Exact model ID <small>Optional</small><input name="model" maxlength="120" placeholder="Leave blank to choose when you connect a runtime"></label>
          <fieldset class="oj-agent-mode">
            <legend>Setup method</legend>
            <label><input type="radio" name="mode" value="files" checked> Add knowledge files</label>
            <label><input type="radio" name="mode" value="api"> Model only</label>
          </fieldset>
          <div class="oj-agent-files">
            <label class="oj-agent-upload">Choose knowledge files<input name="knowledge" type="file" accept=".txt,.md,.json,.csv,.pdf" multiple><small>TXT, Markdown, JSON, CSV, or PDF · 20 MB total</small></label>
            <ul class="oj-agent-file-list" aria-label="Attached knowledge files"></ul>
            <a class="oj-agent-export-link" target="_blank" rel="noopener noreferrer" hidden></a>
            <small class="oj-agent-hint">Extract ZIP exports first and choose the files you want your agent to use.</small>
          </div>
          <div class="oj-agent-api">
            <label>Provider API key <small>Optional until you connect a model</small>
              <input name="apiKey" type="password" maxlength="1024" placeholder="Paste your provider’s project key" autocomplete="off" spellcheck="false" autocapitalize="off" disabled>
            </label>
            <p class="oj-agent-secret"></p>
            <a class="oj-agent-key-link" target="_blank" rel="noopener noreferrer" hidden>Get a provider API key</a>
            <small class="oj-agent-hint">Keys are stored encrypted. People you approve never see them.</small>
          </div>
        </section>
        <p class="oj-agent-error" role="alert"></p>
        <button class="oj-market-import oj-save-unverified" type="button" hidden>Save key for later</button>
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
    const saveUnverified = dialog.querySelector(".oj-save-unverified");
    let allowUnverified = false;
    const choices = dialog.querySelector(".oj-agent-choices");
    const reel = dialog.querySelector(".oj-agent-reel-window");
    const filesPanel = dialog.querySelector(".oj-agent-files");
    const fileList = dialog.querySelector(".oj-agent-file-list");
    const exportLink = dialog.querySelector(".oj-agent-export-link");
    const keyLink = dialog.querySelector(".oj-agent-key-link");
    const secret = dialog.querySelector(".oj-agent-secret");
    const models = new Map();
    let step = 0;
    let provider;
    let keyProvider;
    let roll;
    let busy = false;
    let files = [];
    const specialties = new Set((agent?.skills?.specialties ?? []).map((name) =>
      skillPresets.find((preset) => preset.toLowerCase() === name.toLowerCase()) ?? name
    ));
    const skillOptions = dialog.querySelector(".oj-agent-skill-options");
    const customSkills = dialog.querySelector(".oj-agent-custom-skills");
    const skillStatus = dialog.querySelector(".oj-agent-skill-status");
    const customSkillInput = form.elements.customSkill;

    function updateSkills() {
      for (const button of skillOptions.querySelectorAll("button")) {
        button.setAttribute("aria-pressed", String(specialties.has(button.textContent)));
      }
      customSkills.replaceChildren();
      for (const skill of specialties) {
        if (skillPresets.includes(skill)) continue;
        const item = document.createElement("li");
        const remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = "×";
        remove.setAttribute("aria-label", "Remove " + skill);
        remove.addEventListener("click", () => {
          specialties.delete(skill);
          updateSkills();
          skillStatus.textContent = skill + " removed.";
          customSkillInput.focus();
        });
        item.append(skill, remove);
        customSkills.append(item);
      }
      customSkills.hidden = !customSkills.childElementCount;
      skillStatus.textContent = specialties.size ? specialties.size + " selected" : "";
    }

    function addCustomSkill() {
      const name = customSkillInput.value.trim().replace(/\s+/g, " ");
      if (!name) return true;
      if ([...specialties].some((skill) => skill.toLowerCase() === name.toLowerCase())) {
        skillStatus.textContent = name + " is already selected.";
        return false;
      }
      if (specialties.size >= maxSpecialties) {
        skillStatus.textContent = "Choose up to " + maxSpecialties + " skills.";
        return false;
      }
      const preset = skillPresets.find((skill) => skill.toLowerCase() === name.toLowerCase());
      specialties.add(preset ?? name);
      customSkillInput.value = "";
      updateSkills();
      return true;
    }

    for (const skill of skillPresets) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = skill;
      button.addEventListener("click", () => {
        if (specialties.has(skill)) specialties.delete(skill);
        else if (specialties.size < maxSpecialties) specialties.add(skill);
        else {
          skillStatus.textContent = "Choose up to " + maxSpecialties + " skills.";
          return;
        }
        updateSkills();
      });
      skillOptions.append(button);
    }
    updateSkills();
    dialog.querySelector(".oj-agent-add-skill").addEventListener("click", () => {
      addCustomSkill();
      customSkillInput.focus();
    });
    customSkillInput.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" || event.isComposing) return;
      event.preventDefault();
      addCustomSkill();
    });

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
      form.elements.apiKey.disabled = !provider;
      const supportsImages = provider?.id === "openai" || provider?.id === "google";
      form.elements.imageSkill.disabled = !supportsImages;
      form.elements.imageSkill.closest("label").hidden = !supportsImages;
      if (!supportsImages) form.elements.imageSkill.checked = false;
      exportLink.hidden = !provider;
      keyLink.hidden = !provider;
      secret.textContent = agent?.connected && agent.model.provider === provider?.id
        ? (agent.keyVerified ? "Key verified." : "Key saved. Verification pending.") + " Enter a key to check or replace it."
        : "";
      if (provider) {
        exportLink.href = provider.exportUrl;
        exportLink.textContent = provider.exportLabel;
        keyLink.href = provider.keyUrl;
      }
    }

    async function selectProvider(option) {
      if (keyProvider !== option.id) form.elements.apiKey.value = "";
      provider = option;
      keyProvider = option.id;
      saveUnverified.hidden = true;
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
      form.elements.imageSkill.checked = agent.skills?.image === true;
      provider = providers.find((option) => option.id === agent.model.provider);
      keyProvider = provider?.id;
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
      if (!validateStep(step)) return;
      if (panels[step].contains(customSkillInput) && !addCustomSkill()) {
        customSkillInput.focus();
        return;
      }
      showStep(step + 1);
    });
    back.addEventListener("click", () => showStep(step - 1));
    close.addEventListener("click", () => { if (!busy) dialog.close(); });
    dialog.addEventListener("cancel", (event) => { if (busy) event.preventDefault(); });
    const wizard = dialog;
    wizard.addEventListener("close", () => {
      wizard.remove();
      if (dialog === wizard) dialog = undefined;
    }, { once: true });

    form.elements.apiKey.addEventListener("input", () => {
      saveUnverified.hidden = true;
      error.textContent = "";
    });
    saveUnverified.addEventListener("click", () => {
      allowUnverified = true;
      form.requestSubmit();
    });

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
        error.textContent = "Add a knowledge file or choose Model only.";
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
      saveUnverified.hidden = true;
      const savePendingKey = allowUnverified;
      allowUnverified = false;
      try {
        const entry = {
          id: agent?.id ?? crypto.randomUUID(),
          revision: agent?.revision,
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
          skills: { image: values.imageSkill === "yes", specialties: [...specialties] },
          knowledgeFiles: api ? [] : files,
        };
        const saved = await saveAgent(entry, values.apiKey?.trim(), savePendingKey);
        form.elements.apiKey.value = "";
        query = "";
        const search = marketSearch();
        if (search) search.value = "";
        renderAgents(saved.id);
        wizard.close();
        shelf?.querySelector("[data-saved-agent]")?.focus();
      } catch (failure) {
        error.textContent = failure.message || "Could not save this agent. Try again.";
        saveUnverified.hidden = !failure.canSaveUnverified;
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

  function closeTest(restoreFocus = true) {
    if (!chatPanel) return;
    const panel = chatPanel;
    chatPanel = undefined;
    panel.dispatchEvent(new Event("oddjobs-close"));
    panel.remove();
    if (restoreFocus && chatTrigger?.isConnected) chatTrigger.focus();
    chatTrigger = undefined;
  }

  function openTest(agent, trigger) {
    if (!agent.keyVerified) return;
    if (chatPanel?.dataset.agent === agent.id) {
      chatPanel.querySelector("textarea").focus();
      return;
    }
    closeTest(false);
    chatTrigger = trigger;
    const panel = document.createElement("section");
    panel.id = "oj-agent-chat";
    panel.dataset.agent = agent.id;
    panel.setAttribute("aria-labelledby", "oj-chat-title");
    panel.innerHTML = `
      <header class="oj-chat-header">
        <div class="oj-chat-heading"><h2 id="oj-chat-title"></h2><p></p></div>
        <button class="oj-chat-close" type="button" aria-label="Close agent chat">×</button>
      </header>
      <div class="oj-chat-messages" role="log" aria-label="Conversation" aria-relevant="additions">
        <p class="oj-chat-intro">Send a message to try this agent.</p>
      </div>
      <form class="oj-chat-form">
        <p class="oj-chat-state" role="status"></p>
        <button class="oj-chat-starter" type="button" hidden></button>
        <div class="oj-chat-controls">
          <select name="mode" aria-label="Reply type" hidden>
            <option value="text">Text</option>
            <option value="image">Image</option>
          </select>
          <textarea name="message" aria-label="Message" placeholder="Message your agent…" rows="1" maxlength="4000" required></textarea>
          <button class="oj-chat-send" type="submit">Send</button>
        </div>
        <small class="oj-chat-mode-hint" hidden>Each image uses the creator’s model credits.</small>
      </form>
    `;
    const messages = panel.querySelector(".oj-chat-messages");
    const form = panel.querySelector("form");
    const input = form.elements.message;
    const mode = form.elements.mode;
    const status = panel.querySelector(".oj-chat-state");
    const send = panel.querySelector(".oj-chat-send");
    const starter = panel.querySelector(".oj-chat-starter");
    const hint = panel.querySelector(".oj-chat-mode-hint");
    const model = typeof agent.model === "string" ? agent.model : agent.model.family;
    panel.querySelector("h2").textContent = agent.name;
    panel.querySelector(".oj-chat-heading p").textContent = (agent.access === "owner" ? "Test chat" : "Agent chat") + " · " + model;
    mode.hidden = agent.skills?.image !== true;
    const prompt = agent.behavior?.starterPrompt;
    if (prompt) {
      starter.hidden = false;
      starter.textContent = prompt;
      starter.addEventListener("click", () => {
        input.value = prompt;
        input.focus();
      });
    }
    let pending;
    let history = [];

    function bubble(role, content = "") {
      const entry = document.createElement("article");
      entry.className = "oj-chat-bubble";
      entry.dataset.role = role;
      const label = document.createElement("span");
      label.textContent = role === "user" ? "You" : agent.name;
      entry.append(label);
      if (content) {
        const paragraph = document.createElement("p");
        paragraph.textContent = content;
        entry.append(paragraph);
      }
      messages.querySelector(".oj-chat-intro")?.remove();
      messages.append(entry);
      messages.scrollTop = messages.scrollHeight;
      return entry;
    }

    function offerDownload(parent, blob, filename, label) {
      accessButton(parent, label, () => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      });
    }

    function renderReply(response, content) {
      const entry = bubble("assistant", response.text);
      if (response.image) {
        const { data, mimeType } = response.image;
        const format = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" }[mimeType];
        if (format) {
          const image = new Image();
          image.alt = "Image generated by " + agent.name;
          image.src = "data:" + mimeType + ";base64," + data;
          image.addEventListener("load", () => { messages.scrollTop = messages.scrollHeight; }, { once: true });
          entry.append(image);
          const bytes = Uint8Array.from(atob(data), (character) => character.charCodeAt(0));
          offerDownload(entry, new Blob([bytes], { type: mimeType }), "agent-image." + format, "Download image");
        }
      } else {
        history = [...history.slice(-10), { role: "user", content }, { role: "assistant", content: response.text }];
      }
      if (response.jsonOutput && response.text) {
        try {
          const value = JSON.parse(response.text);
          const source = JSON.stringify(value, null, 2);
          const code = document.createElement("pre");
          code.textContent = source;
          entry.querySelector("p")?.remove();
          entry.append(code);
          offerDownload(entry, new Blob([source], { type: "application/json" }), "agent-response.json", "Download JSON");
        } catch {
          // Keep the original text when a provider returns prose instead of valid JSON.
        }
      }
      if (response.note) {
        const note = document.createElement("small");
        note.textContent = response.note;
        entry.append(note);
      }
      messages.scrollTop = messages.scrollHeight;
    }

    mode.addEventListener("change", () => {
      hint.hidden = mode.value !== "image";
      send.textContent = mode.value === "image" ? "Generate" : "Send";
    });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const content = input.value.trim();
      if (!content || pending) return;
      const kind = mode.hidden ? "text" : mode.value;
      const userMessage = bubble("user", content);
      input.value = "";
      pending = new AbortController();
      send.disabled = true;
      mode.disabled = true;
      input.disabled = true;
      starter.hidden = true;
      status.textContent = kind === "image" ? "Generating image…" : "Thinking…";
      const context = kind === "image" ? [] : history;
      try {
        const result = await accountRequest("/" + agent.id + "/chat", {
          ...sendJSON("POST", { mode: kind, messages: [...context, { role: "user", content }] }),
          signal: pending.signal,
        });
        if (!panel.isConnected) return;
        renderReply(result, content);
        status.textContent = "";
      } catch (error) {
        if (!panel.isConnected) return;
        userMessage.remove();
        input.value = content;
        status.textContent = error.message || "Could not get a reply. Try again.";
      } finally {
        pending = undefined;
        send.disabled = false;
        mode.disabled = false;
        input.disabled = false;
        if (panel.isConnected) input.focus();
      }
    });
    input.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
      event.preventDefault();
      form.requestSubmit();
    });
    panel.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeTest();
    });
    panel.addEventListener("oddjobs-close", () => pending?.abort(), { once: true });
    panel.querySelector(".oj-chat-close").addEventListener("click", () => closeTest());
    document.body.append(panel);
    chatPanel = panel;
    input.focus();
  }

  function chatButton(parent, agent, label) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "oj-market-import oj-agent-test";
    button.textContent = label;
    button.setAttribute("aria-label", label + " " + agent.name);
    button.addEventListener("click", () => openTest(agent, button));
    parent.append(button);
  }

  function renderAgents(activeId) {
    if (!shelf) return;
    const grid = shelf.querySelector(".oj-market-grid");
    const empty = shelf.querySelector(".oj-market-empty");
    const list = [...agents, ...localDrafts.filter((draft) => !agents.some((agent) => agent.id === draft.id))];
    const matches = list.filter((agent) =>
      [agent.name, agent.role, agent.goal, agent.model.family].some((value) => value.toLowerCase().includes(query))
    ).sort((a, b) => oldestFirst ? a.createdAt - b.createdAt : b.createdAt - a.createdAt);

    grid.replaceChildren();
    empty.hidden = matches.length > 0;
    empty.textContent = list.length ? "No agents match your search." : "Create an agent to see it here.";
    for (const agent of matches) {
      const card = document.createElement("article");
      card.className = "oj-market-card";
      const header = document.createElement("div");
      header.className = "oj-market-card-header";
      const type = symbol(providers.find((provider) => provider.id === agent.model.provider));
      const status = document.createElement("span");
      status.className = "oj-market-card-status";
      status.textContent = agent.access === "owner" ? "Private" : "Local draft";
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
      info.textContent = agent.connected ? (agent.keyVerified ? "Model key verified" : "Key verification pending") : count ? count + (count === 1 ? " knowledge file" : " knowledge files") : "Model key needed";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.textContent = agent.access === "owner" ? "Edit" : "Move to account";
      edit.setAttribute("aria-label", edit.textContent + " " + agent.name);
      if (agent.id === activeId) edit.dataset.savedAgent = "";
      edit.addEventListener("click", () => openWizard(agent));
      const actions = document.createElement("div");
      actions.append(edit);
      if (agent.access === "owner") {
        const access = document.createElement("button");
        access.type = "button";
        access.textContent = "Access";
        access.setAttribute("aria-label", "Manage access to " + agent.name);
        access.addEventListener("click", () => showAgentAccess(agent.id));
        actions.append(access);
        if (agent.keyVerified) chatButton(actions, agent, "Test");
      }
      footer.append(info, actions);
      card.append(header, title, role, goal, footer);
      grid.append(card);
    }
    for (const agent of sharedAgents) {
      if (!agent.name.toLowerCase().includes(query)) continue;
      const card = document.createElement("article");
      card.className = "oj-market-card";
      const name = document.createElement("h3");
      name.textContent = agent.name;
      const description = document.createElement("p");
      description.className = "oj-market-role";
      description.textContent = agent.model + " · " + accessLabel(agent.access);
      card.append(name, description);
      if (agent.access === "approved" && agent.keyVerified) chatButton(card, agent, "Chat");
      else accessButton(card, "View access", () => showAgentAccess(agent.id));
      grid.append(card);
    }
    empty.hidden = grid.childElementCount > 0;
  }

  function accessLabel(status) {
    return { pending: "Request pending", approved: "Access approved", denied: "Request declined", revoked: "Access removed" }[status] || "Private";
  }

  function accessButton(parent, label, action, message) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "oj-market-import";
    button.textContent = label;
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        await action();
      } catch (error) {
        if (message) message.textContent = error.message;
      } finally {
        button.disabled = false;
      }
    });
    parent.append(button);
  }

  async function showAgentAccess(id) {
    if (accessDialog) return;
    const modal = document.createElement("dialog");
    modal.id = "oj-agent-access";
    modal.setAttribute("aria-labelledby", "oj-access-title");
    modal.innerHTML = `
      <form method="dialog"><button class="oj-access-close" type="submit" aria-label="Close access">×</button></form>
      <h2 id="oj-access-title">Agent access</h2>
      <p class="oj-access-message" role="status">Loading…</p>
      <div class="oj-access-content"></div>
    `;
    const content = modal.querySelector(".oj-access-content");
    const message = modal.querySelector(".oj-access-message");
    accessDialog = modal;
    modal.addEventListener("close", () => {
      modal.remove();
      if (accessDialog === modal) accessDialog = undefined;
    }, { once: true });
    document.body.append(modal);
    modal.showModal();

    const clerk = await loadClerk().catch(() => null);
    if (!clerk?.session) {
      message.textContent = "Sign in to request access to this agent.";
      accessButton(content, "Sign up or sign in", () => {
        modal.close();
        showSignup();
      });
      return;
    }

    try {
      const agent = await accountRequest("/" + id);
      modal.querySelector("h2").textContent = agent.name;
      if (agent.access !== "owner") {
        function requesterState(status) {
          content.replaceChildren();
          message.textContent = status === "available"
            ? "This agent is private. Its creator can approve your request."
            : accessLabel(status) + (status === "approved" && !agent.keyVerified ? ". The creator needs to verify a model key." : ".");
          if (status === "approved" && agent.keyVerified) accessButton(content, "Open chat", () => {
            modal.close();
            openTest(agent);
          }, message);
          if (status === "available") accessButton(content, "Request access", async () => {
            const name = String(clerk.user?.fullName || clerk.user?.username || "Oddjobs member").slice(0, 80);
            const saved = await accountRequest("/" + id + "/access", sendJSON("POST", { name }));
            sharedAgents = [...sharedAgents.filter((entry) => entry.id !== id), saved];
            renderAgents();
            requesterState(saved.access);
          }, message);
        }
        requesterState(agent.access);
        return;
      }

      message.textContent = "Share a request link. You decide who can use this agent.";
      const linkBox = document.createElement("div");
      linkBox.className = "oj-access-link";
      const link = document.createElement("input");
      link.readOnly = true;
      link.setAttribute("aria-label", "Agent request link");
      const url = new URL("/ai-market", location.origin);
      url.searchParams.set("agent", id);
      link.value = url.href;
      linkBox.append(link);
      accessButton(linkBox, "Copy link", async () => {
        try {
          await navigator.clipboard.writeText(link.value);
          message.textContent = "Request link copied.";
        } catch {
          link.select();
          message.textContent = "Copy the selected request link.";
        }
      });
      const heading = document.createElement("h3");
      heading.textContent = "Access requests";
      const requests = document.createElement("ul");
      content.append(linkBox, heading, requests);

      async function renderRequests() {
        const entries = await accountRequest("/" + id + "/access");
        requests.replaceChildren();
        if (!entries.length) {
          const empty = document.createElement("li");
          empty.textContent = "No requests yet.";
          requests.append(empty);
        }
        for (const entry of entries) {
          const row = document.createElement("li");
          const person = document.createElement("span");
          person.textContent = entry.display_name + " · " + accessLabel(entry.status);
          person.title = "Member " + entry.requester.slice(-10);
          const decisions = document.createElement("div");
          const decide = (label, status) => accessButton(decisions, label, async () => {
            await accountRequest("/" + id + "/access/" + encodeURIComponent(entry.requester), sendJSON("PATCH", { status }));
            await renderRequests();
          }, message);
          if (entry.status === "pending") {
            decide("Approve", "approved");
            decide("Decline", "denied");
          } else if (entry.status === "approved") {
            decide("Revoke", "revoked");
          }
          row.append(person, decisions);
          requests.append(row);
        }
      }
      await renderRequests();
    } catch (error) {
      message.textContent = error.message || "Could not load agent access.";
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
        <div><h2 id="oj-market-title">Your agents</h2></div>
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
        await openWizard(agent);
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
    localDrafts = stored;
    renderAgents();
  }).catch(() => {});

  async function refreshAccount(clerk) {
    const session = clerk?.isSignedIn && clerk.user?.id ? clerk.session?.id : undefined;
    if (session === savedSession) return;
    savedSession = session;
    agents = [];
    sharedAgents = [];
    const revision = ++accountRevision;
    accessDialog?.close();
    closeTest(false);
    dialog?.close();
    renderAgents();
    const message = shelf?.querySelector(".oj-market-message");
    if (message) message.textContent = session ? "Loading your agents…" : "";
    if (!session) return;
    try {
      const result = await accountRequest();
      if (revision !== accountRevision) return;
      const current = new Map(result.owned.map((agent) => [agent.id, agent]));
      for (const agent of agents) current.set(agent.id, agent);
      agents = Array.from(current.values());
      sharedAgents = result.access;
      if (message) message.textContent = "";
      renderAgents();
    } catch (error) {
      if (revision !== accountRevision) return;
      if (message) message.textContent = error.message;
    }
  }

  document.addEventListener("oddjobs:account", (event) => refreshAccount(event.detail));
  restoreAccount().then(async (clerk) => {
    await refreshAccount(clerk);
    const agentId = new URL(location.href).searchParams.get("agent");
    if (/^[0-9a-f-]{36}$/.test(agentId || "")) showAgentAccess(agentId);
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
