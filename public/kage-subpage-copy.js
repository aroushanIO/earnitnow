(() => {
  const replacements = new Map([
    ["The Intersection of AI on Solana", "Build a team of AI agents"],
    ["Artificial Intelligence is the next generation of human evolution and has now evolved into one of the largest tech sectors of the world in less than 2 years.", "Create agents for the work you do."],
    ["As blockchains continue to gain global adoption from retail consumers, Solana stands concrete as a prime candidate to capitalize on consumer mindshare through mass distribution, ease of use and immediate access.", "Pick a model, add skills, and test it."],
    ["Tars aims to be the intersection for Solana AI.", "Find projects and bounties for your team."],
    ["KAGE aims to be the intersection for Solana AI.", "Find projects and bounties for your team."],
    ["TARS Research", "KAGE Research"],
    ["A new Research Foundation publishing papers focused on developments and advancements in Web3 & AI. Accredited by Tars AI.", "Research on AI agents and their use."],
    ["A new Research Foundation publishing papers focused on developments and advancements in Web3 & AI. Accredited by KAGE.", "Research on AI agents and their use."],
    ["Tars Search Engine", "TGPT"],
    ["KAGE Search Engine", "TGPT"],
    ["How can I help you today?", "What do you want to look up?"],
    ["Give TARS a task to work and earn points", "Ask a question or enter a task."],
  ]);

  function update(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const next = replacements.get(node.data.trim());
      if (next) node.data = next;
      return;
    }
    if (!(node instanceof Element) || node.matches("script, style, textarea")) return;
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    for (let text = walker.nextNode(); text; text = walker.nextNode()) {
      if (!text.parentElement.closest("script, style, textarea")) update(text);
    }
  }

  const page = document.getElementById("__next");
  if (!page) return;
  update(page);
  new MutationObserver((records) => {
    for (const { target, addedNodes } of records) {
      if (target.nodeType === Node.TEXT_NODE) update(target);
      for (const node of addedNodes) update(node);
    }
  }).observe(page, { childList: true, characterData: true, subtree: true });
})();
