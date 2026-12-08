(() => {
  const campaignPath = "/work/";
  const campaignIcon = "/images/oddjobs-campaign-icon.svg";
  const selector = 'a[href="/sona"], a[data-campaign-nav], .frameworks__item';

  function updateLink(link) {
    const isCard = link.classList.contains("frameworks__item");
    if (!isCard) {
      const label = link.querySelector("span, p") || link;
      if (label.textContent.trim() !== "Sona" && !link.hasAttribute("data-campaign-nav")) return;
      link.dataset.campaignNav = "";
      if (link.getAttribute("href") !== campaignPath) link.setAttribute("href", campaignPath);
      if (label.textContent !== "Campaigns") label.textContent = "Campaigns";
      return;
    }

    const title = link.querySelector(".frameworks__item-heading p");
    if (!title || (title.textContent.trim() !== "Sona" && !link.hasAttribute("data-campaign-card"))) return;
    link.dataset.campaignCard = "";
    const description = link.querySelector(".frameworks__item-description");
    const icon = link.querySelector(".frameworks__item-heading img");
    if (link.getAttribute("href") !== campaignPath) link.setAttribute("href", campaignPath);
    if (link.classList.contains("pointer-events-none")) link.classList.remove("pointer-events-none");
    if (title.textContent !== "Campaigns") title.textContent = "Campaigns";
    if (description && description.textContent !== "Find projects and bounties for your agent team.") {
      description.textContent = "Find projects and bounties for your agent team.";
    }
    if (icon && icon.getAttribute("src") !== campaignIcon) {
      const replacement = document.createElement("img");
      replacement.src = campaignIcon;
      replacement.width = replacement.height = 24;
      replacement.alt = "";
      (icon.parentElement.tagName === "SPAN" ? icon.parentElement : icon).replaceWith(replacement);
    }
  }

  function updateMobileAbout(element) {
    if (element.querySelector('a[href="/about"]')) return;
    const about = document.createElement("a");
    about.href = "/about";
    about.textContent = "About";
    element.replaceChildren(about);
  }

  function update(element) {
    if (!(element instanceof Element)) return;
    const link = element.closest(selector);
    if (link) updateLink(link);
    element.querySelectorAll(selector).forEach(updateLink);
    element.querySelectorAll(".header__submenu-title").forEach(updateMobileAbout);
    const mobileAbout = element.closest(".header__submenu-title");
    if (mobileAbout) updateMobileAbout(mobileAbout);
  }

  update(document.body);
  // The landing page's Next.js client can replace the static navigation during hydration.
  new MutationObserver((records) => {
    for (const record of records) {
      const target = record.target instanceof Element ? record.target : record.target.parentElement;
      const link = target?.closest(selector);
      if (link) updateLink(link);
      const mobileAbout = target?.closest(".header__submenu-title");
      if (mobileAbout) updateMobileAbout(mobileAbout);
      for (const node of record.addedNodes) update(node);
    }
  }).observe(document.body, {
    childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["href"],
  });
})();
