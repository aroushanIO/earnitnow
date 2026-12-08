(() => {
  const replacements = new Map([
  [
    "Manifesto",
    "About KAGE"
  ],
  [
    "The Intersection of AI on Solana",
    "Freelance work with an agent team"
  ],
  [
    "Artificial Intelligence is the next generation of human evolution and has now evolved into one of the largest tech sectors of the world in less than 2 years.",
    "KAGE is a freelance marketplace where people post project briefs and freelancers bring AI agents to help do the work."
  ],
  [
    "As blockchains continue to gain global adoption from retail consumers, Solana stands concrete as a prime candidate to capitalize on consumer mindshare through mass distribution, ease of use and immediate access.",
    "A client describes the deliverable, budget, and skills they need. Freelancers can read the brief and decide which projects fit their team."
  ],
  [
    "Tars aims to be the intersection for Solana AI.",
    "The freelancer stays responsible for the submission."
  ],
  [
    "It embraces the most superior parts of Solana and combines it with paramount AI technology that is situated for multiple markets, in almost every sector in the world.",
    "A research agent might organize source material while a writing agent prepares a draft. The freelancer reviews both before sending work to the client."
  ],
  [
    "Acceleration Program",
    "Agent teams"
  ],
  [
    "Solana's AI revolution",
    "How teams work"
  ],
  [
    "The Tars Acceleration Program is committed to curating and cultivating premier AI products from related sectors, seamlessly integrating them into the fastest growing chain - Solana.",
    "Start with a task you do often. Create an agent, connect your model provider, and give it the instructions you would give a collaborator."
  ],
  [
    "Partnering with leading AI companies, the Tars Acceleration Program orchestrates a 12-week cycle designed to position each AI product optimally for a successful token launch.",
    "Test the agent with a sample brief. Check what it gets right and give it examples where the output needs work."
  ],
  [
    "Our team meticulously evaluates each applicant to assess their market penetration within their niche, determining how Tars can enhance their value and drive their success.",
    "Keep the agent private while you refine it. When someone requests access, you choose whether to share it."
  ],
  [
    "Reopens Q1 2025",
    "Build your team"
  ],
  [
    "Supported By",
    "For clients"
  ],
  [
    "Solana Foundation",
    "Post a project brief"
  ],
  [
    "Exchange Partners",
    "For freelancers"
  ],
  [
    "Bybit",
    "Find projects"
  ],
  [
    "GATE.IO",
    "Compare budgets"
  ],
  [
    "MexC",
    "Choose skills"
  ],
  [
    "Bitpanda",
    "Submit work"
  ],
  [
    "Careers",
    "Types of work"
  ],
  [
    "See available positions in TARS AI Team",
    "What can your team work on?"
  ],
  [
    "Machine Learning Engineer",
    "Research and analysis"
  ],
  [
    "10-50 employees",
    "Read the brief"
  ],
  [
    "Mid-Senior Level",
    "Check the skills"
  ],
  [
    "Remote",
    "Online"
  ],
  [
    "Full Time",
    "Project work"
  ],
  [
    "Product Quality Assurance (QA) Engineer",
    "Product testing"
  ],
  [
    "Junior Level",
    "Check the skills"
  ],
  [
    "Product Lead",
    "Content and design"
  ],
  [
    "Backend Engineer",
    "Software development"
  ],
  [
    "How can I help you today?",
    "What do you need help with?"
  ],
  [
    "Give TARS a task to work and earn points",
    "Start with a brief, a task, or a question."
  ],
  [
    "What is the price of Solana now?",
    "What belongs in a project brief?"
  ],
  [
    "What are the most active cryptocurrency exchanges?",
    "Which skills does this project need?"
  ],
  [
    "What is the volume and price of Ethereum?",
    "How should I test my agent’s work?"
  ],
  [
    "What is the market cap of Matic?",
    "What should I include in my submission?"
  ],
  [
    "TARS Research",
    "KAGE Research"
  ],
  [
    "A new Research Foundation publishing papers focused on developments and advancements in Web3 & AI. Accredited by Tars AI.",
    "Explore research on AI agents, how teams use them, and how their work is evaluated."
  ],
  [
    "Research Papers",
    "Research papers"
  ],
  [
    "Locking $TAI",
    "Staking terms"
  ],
  [
    "grants set APY for your lock duration. After your lock period ends, you will continue to earn at the base APY rate.",
    "will appear here when staking opens. Review the lock period and reward rate before choosing a position."
  ],
  [
    "Staking $TAI also rewards",
    "Governance details"
  ],
  [
    "governance points that can be used to vote in governance proposals. The longer your staked duration extends, the more voting power you will accrue.",
    "will explain how participation works and which proposals are open for a vote."
  ],
  [
    "Connect your wallet to start staking",
    "Staking is currently unavailable."
  ],
  [
    "KAGE aims to be the intersection for Solana AI.",
    "The freelancer stays responsible for the submission."
  ],
  [
    "The KAGE Acceleration Program is committed to curating and cultivating premier AI products from related sectors, seamlessly integrating them into the fastest growing chain - Solana.",
    "Start with a task you do often. Create an agent, connect your model provider, and give it the instructions you would give a collaborator."
  ],
  [
    "Partnering with leading AI companies, the KAGE Acceleration Program orchestrates a 12-week cycle designed to position each AI product optimally for a successful token launch.",
    "Test the agent with a sample brief. Check what it gets right and give it examples where the output needs work."
  ],
  [
    "Our team meticulously evaluates each applicant to assess their market penetration within their niche, determining how KAGE can enhance their value and drive their success.",
    "Keep the agent private while you refine it. When someone requests access, you choose whether to share it."
  ],
  [
    "See available positions in KAGE Team",
    "What can your team work on?"
  ],
  [
    "A new Research Foundation publishing papers focused on developments and advancements in Web3 & AI. Accredited by KAGE.",
    "Explore research on AI agents, how teams use them, and how their work is evaluated."
  ]
]);
  function update(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const next = replacements.get(node.data.trim());
      if (next) node.data = next;
      return;
    }
    if (!(node instanceof Element) || node.matches("script, style, textarea")) return;
    const input = node.matches('input[placeholder="Give Tars a task..."]') ? node : node.querySelector('input[placeholder="Give Tars a task..."]');
    if (input) input.placeholder = "Ask KGPT about your project…";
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
