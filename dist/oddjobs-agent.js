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

  function openWizard() {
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
        <h2 id="oj-agent-title">Create your agent</h2>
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
            <small class="oj-agent-hint">The draft records the secret’s name. Set its value on the server that runs the agent.</small>
          </div>
        </section>
        <p class="oj-agent-error" role="alert"></p>
        <div class="oj-agent-actions">
          <button class="oj-agent-back" type="button" hidden>Back</button>
          <button class="oj-agent-next" type="button">Continue</button>
          <button class="oj-agent-create" type="submit" hidden>Create agent draft</button>
        </div>
      </form>
      <section class="oj-agent-complete" aria-labelledby="oj-agent-draft-title" hidden>
        <h3 id="oj-agent-draft-title" tabindex="-1">Your agent draft is ready</h3>
        <p class="oj-agent-summary"></p>
        <p>Download the setup and any attached files in one JSON package. The agent needs a connected runtime before it can run.</p>
        <div class="oj-agent-actions">
          <button class="oj-agent-edit" type="button">Edit draft</button>
          <button class="oj-agent-download" type="button">Download draft</button>
        </div>
      </section>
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
    const done = dialog.querySelector(".oj-agent-complete");
    const models = new Map();
    let step = 0;
    let provider;
    let roll;
    let draftFile;
    let draftName;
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

    function readAttachment(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve({
          name: file.name,
          type: file.type || "application/octet-stream",
          encoding: "base64",
          content: reader.result.split(",")[1],
        });
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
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
      create.textContent = "Preparing draft…";
      error.textContent = "";
      try {
        const attachments = api ? [] : await Promise.all(files.map(readAttachment));
        const draft = {
          version: 1,
          kind: "oddjobs-agent-draft",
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
          knowledgeFiles: attachments,
        };
        draftFile = new Blob([JSON.stringify(draft, null, 2)], { type: "application/json" });
        const slug = draft.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        draftName = (slug || "oddjobs") + "-agent.json";
        done.querySelector(".oj-agent-summary").textContent = draft.name + " · " + provider.family + " · "
          + (api ? "API key setup" : attachments.length + (attachments.length === 1 ? " knowledge file" : " knowledge files"));
        form.hidden = true;
        progress.hidden = true;
        done.hidden = false;
        done.querySelector("h3").focus();
      } catch {
        error.textContent = "Could not read your attachments. Remove them and choose the files again.";
      } finally {
        busy = false;
        create.disabled = false;
        back.disabled = false;
        close.disabled = false;
        panels[step].inert = false;
        create.textContent = "Create agent draft";
      }
    });

    done.querySelector(".oj-agent-edit").addEventListener("click", () => {
      done.hidden = true;
      progress.hidden = false;
      form.hidden = false;
      showStep(step);
    });
    done.querySelector(".oj-agent-download").addEventListener("click", () => {
      const url = URL.createObjectURL(draftFile);
      const link = document.createElement("a");
      link.href = url;
      link.download = draftName;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    document.body.append(dialog);
    dialog.showModal();
  }

  function labelLauncher() {
    const label = Array.from(document.querySelectorAll("div.cursor-pointer")).find(
      (element) => !element.childElementCount && element.textContent.trim() === "Create Agent"
    );
    if (!label) return;
    const launcher = label.parentElement;
    if (launcher.hasAttribute("data-oddjobs-create-agent")) return;
    launcher.dataset.oddjobsCreateAgent = "";
    launcher.setAttribute("role", "button");
    launcher.setAttribute("tabindex", "0");
    launcher.setAttribute("aria-label", "Create Agent");
    launcher.setAttribute("aria-haspopup", "dialog");
  }

  labelLauncher();
  new MutationObserver(labelLauncher).observe(document.body, { childList: true, subtree: true });
  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element) || !event.target.closest("[data-oddjobs-create-agent]")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    openWizard();
  }, { capture: true });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    if (!(event.target instanceof Element) || !event.target.matches("[data-oddjobs-create-agent]")) return;
    event.preventDefault();
    openWizard();
  });
})();
