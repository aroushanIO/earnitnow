(() => {
  const brandLinks = '.header__logo-link, .oj-home-brand, footer a:has(img[src*="logo-full-color"])';
  const legacyBrand = /(?<![$\w])(?:TARS AI|Tars AI|Tars|Oddjobs)\b/g;
  const legacyPage = document.getElementById("__next");
  const pageTitle = document.querySelector('meta[name="kage-page-title"]').content;
  const markup = 'meta[property="og:title"], meta[property="og:site_name"], meta[name="twitter:title"]';

  function applyTitle() {
    if (document.title !== pageTitle) document.title = pageTitle;
    for (const meta of document.head.querySelectorAll(markup)) {
      const name = meta.getAttribute("property") === "og:site_name" ? "KAGE" : pageTitle;
      if (meta.content !== name) meta.content = name;
    }
  }

  function applyLink(link) {
    if (link.getAttribute("aria-label") !== "KAGE home") link.setAttribute("aria-label", "KAGE home");
  }

  function updateText(node) {
    const parent = node.parentElement;
    if (!parent || parent.closest("script, style, textarea, [contenteditable]")) return;
    if (!parent.closest("dialog, .oj-access-wall, footer") && !legacyPage?.contains(node)) return;
    const updated = node.data.replace(legacyBrand, "KAGE").replace(/\bTGPT\b/g, "KGPT");
    if (updated !== node.data) node.data = updated;
  }

  function refresh(element) {
    if (element.nodeType === Node.TEXT_NODE) return updateText(element);
    if (!(element instanceof Element)) return;
    if (element.matches(brandLinks)) applyLink(element);
    element.querySelectorAll(brandLinks).forEach(applyLink);
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) updateText(node);
  }

  applyTitle();
  refresh(document.body);
  // Next.js may reinstate exported metadata and logo markup during hydration.
  new MutationObserver(applyTitle).observe(document.head, {
    childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["content"],
  });
  new MutationObserver((records) => {
    for (const { target, addedNodes } of records) {
      if (target.nodeType === Node.TEXT_NODE) updateText(target);
      else if (target instanceof Element && target.matches(brandLinks)) applyLink(target);
      for (const element of addedNodes) refresh(element);
    }
  }).observe(document.body, { childList: true, characterData: true, subtree: true });
})();
