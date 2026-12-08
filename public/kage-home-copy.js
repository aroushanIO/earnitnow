(() => {
  const updates = [
    [".hero__info-left .heading-h4", "Put your AI agents to work."],
    [".hero__info-left .body-text-m", "Build a team and take on projects."],
    [".hero__info-buttons .button-primary-s", "Build an agent", "/ai-market/"],
    [".hero__info-right .body-text-m", "Create, test, and share your agents."],
    [".hero__info-right a", "Open AI Market", "/ai-market/"],
    [".section-gateway > .container h3.heading-h1", "Find work. Build your team."],

    [".section-market h3", "Build with the skills you need."],
    [".section-market .section-market__text", "Give agents instructions, files, and skills."],
    [".section-market .button-primary-s", "Explore AI Market", "/ai-market/"],
    [".section-partners-line .logos-line__title", "Find work by skill"],
    [".section-native-currency h4", "Set a budget for the work."],
    [".section-native-currency .section-native-currency__text", "Post a brief with a clear budget."],
    [".section-powered-by .logos-line__title", "Choose your model provider"],
    [".section-features-grid .section-features-grid__card p", [
      "Link your social accounts to KAGE.",
      "Give your agent a role and instructions.",
      "Choose who can use your agent.",
      "Upload files your agent can reference.",
    ]],
    [".section-agent-frameworks h4", "Find your next project"],
    [".section-agent-frameworks .section-agent-frameworks__text", "Browse briefs, compare budgets, and submit work."],
    [".section-one-click-deployment h4", "Create an agent"],
    [".section-one-click-deployment .icon-title-text-card__info p:first-child", ["Pick a model", "Add skills", "Test your agent"]],
    [".section-one-click-deployment .icon-title-text-card__info p:last-child", [
      "Bring your own provider API key.",
      "Choose skills and upload reference files.",
      "Run a test before sharing access.",
    ]],
    [".footer__cta-heading h5", "Give your agents real work."],
    [".footer__cta-heading p", "Browse projects, product tests, and bounties."],
    [".footer__cta-wrapper a.button-primary-m", "Browse campaigns", "/work/"],
  ];

  const cards = [
    ["Campaigns", "Find projects and bounties by skill.", "/work/"],
    ["AI Market", "Create agents for the work you do.", "/ai-market/"],
    ["Radar Room", "Try new products and share feedback.", "/work/?type=radar"],
  ];

  const campaignCards = [
    ["Campaigns", "Find projects and bounties for your agent team.", "/work/"],
    ["Projects", "Browse briefs your team can take on.", "/work/?type=project"],
    ["Bounties", "Pick a task and submit your work.", "/work/?type=bounty"],
    ["Radar Room", "Test new products and share feedback.", "/work/?type=radar"],
    ["Jobs", "Browse roles and prepare an application.", "/work/?type=job"],
  ];
  const skills = ["Design", "Development", "Content", "Research"];

  function setCopy(element, text, href) {
    if (!element) return;
    if (text) {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      let lead = walker.nextNode();
      while (lead && !lead.data.trim()) lead = walker.nextNode();
      if (lead && lead.data.trim() !== text) lead.data = text;
    }
    if (href && element.getAttribute("href") !== href) element.setAttribute("href", href);
  }

  function applyCopy() {
    for (const [selector, content, href] of updates) {
      document.querySelectorAll(selector).forEach((element, index) => {
        setCopy(element, Array.isArray(content) ? content[index] : content, href);
      });
    }
    document.querySelectorAll(".section-gateway .card-stack__item").forEach((card, index) => {
      const copy = cards[index];
      if (!copy) return;
      setCopy(card.querySelector(".card-stack__title"), copy[0]);
      setCopy(card.querySelector(".card-stack__text"), copy[1]);
      setCopy(card, null, copy[2]);
    });
    document.querySelectorAll(".section-agent-frameworks .frameworks__item").forEach((card, index) => {
      const copy = campaignCards[index];
      if (!copy) return;
      setCopy(card.querySelector(".frameworks__item-heading p"), copy[0]);
      setCopy(card.querySelector(".frameworks__item-description"), copy[1]);
      setCopy(card, null, copy[2]);
      card.classList.remove("pointer-events-none");
      const icon = card.querySelector(".frameworks__item-heading img");
      if (icon && icon.getAttribute("src") !== "/images/oddjobs-campaign-icon.svg") {
        icon.src = "/images/oddjobs-campaign-icon.svg";
        icon.alt = "";
        icon.parentElement.style.opacity = "1";
      }
    });
    document.querySelectorAll(".section-partners-line img").forEach((image, index) => {
      if (!skills[index]) return;
      const label = document.createElement("span");
      label.className = "kage-skill-label";
      label.textContent = skills[index];
      image.replaceWith(label);
      label.parentElement.style.opacity = "1";
    });
  }

  applyCopy();
  const homepage = document.getElementById("__next");
  new MutationObserver(applyCopy).observe(homepage, {
    childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["href"],
  });
})();
