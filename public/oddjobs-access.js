(() => {
  const root = document.documentElement;
  const header = document.querySelector(".oj-home-header");
  if (header) {
    const nav = header.querySelector(".oj-home-nav");
    nav.id = "kage-main-navigation";
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "oj-nav-toggle";
    toggle.setAttribute("aria-label", "Menu");
    toggle.setAttribute("aria-controls", nav.id);
    function setOpen(open) {
      toggle.setAttribute("aria-expanded", String(open));
      if (open) nav.querySelector("a")?.focus();
    }
    setOpen(false);
    header.append(toggle);
    toggle.addEventListener("click", () => setOpen(toggle.getAttribute("aria-expanded") !== "true"));
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        setOpen(false);
        toggle.focus();
      }
    });
    document.addEventListener("click", event => {
      if (!header.contains(event.target) || event.target.closest(".oj-home-account")) setOpen(false);
    });
    matchMedia("(min-width: 1024px)").addEventListener("change", () => setOpen(false));
  }
  const endpoint = "/api/oddjobs/access";
  const route = location.pathname.replace(/\/(index.html)?$/, "");
  const admin = route === "/admin";
  const profile = route === "/profile";
  const gated = root.hasAttribute("data-oj-access");
  let state = {}, session, sequence = 0, shown = false;
  const wall = document.createElement("section");
  wall.className = "oj-access-wall";
  wall.innerHTML = '<h1>Checking access…</h1><p role="status"></p><button type="button" hidden></button>';
  if (gated) document.body.append(wall);
  const [title,note,action] = wall.children;
  const dialog = document.createElement("dialog");
  dialog.className = "kg-early";
  dialog.setAttribute("aria-labelledby","kg-title");
  dialog.innerHTML = '<button type="button" aria-label="Close" class="kg-close">×</button><img src="/images/kage-emblem.webp" width="44" height="44" alt=""><h2 id="kg-title">Request access</h2><p>We’re opening KAGE in small groups. Enter the email you’ll use to sign in with Google.</p><form><label for="kg-email">Email address</label><input type="email" required autocomplete="email" maxlength="254" id="kg-email" placeholder="you@company.com"><button>Request access</button></form><div role="status"></div>';
  document.body.append(dialog);
  const form = dialog.querySelector("form"), input = form.querySelector("input"), submit = form.querySelector("button");
  const feedback = dialog.lastElementChild;
  dialog.querySelector(".kg-close").onclick = () => dialog.close();
  function ask() {
    if (dialog.open) return;
    const pending = state.status === "pending";
    form.hidden = pending;
    input.value = session?.user?.primaryEmailAddress?.emailAddress || "";
    dialog.querySelector("h2").textContent = pending ? "Request pending" : "Request access";
    dialog.querySelector("p").textContent = pending ? "Your email is on the list. Sign in with the same account after approval." : "We’re opening KAGE in small groups. Enter the email you’ll use to sign in with Google.";
    feedback.textContent = "";
    dialog.showModal();
    if (!pending) input.focus();
  }
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    feedback.textContent = "Sending…";
    const email = input.value.trim();
    try {
      const res = await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email})});
      if (!res.ok || !(await res.json()).received) {
        feedback.textContent = res.status === 400 ? "Check your email address." : res.status === 429 ? "Please try again in ten minutes." : "Couldn’t save your request. Please retry.";
        return;
      }
      form.hidden = true;
      feedback.textContent = "";
      dialog.querySelector("h2").textContent = "Request received";
      dialog.querySelector("p").textContent = "After approval, sign in with " + email + " to use KAGE.";
      dialog.querySelector(".kg-close").focus();
    } catch { feedback.textContent = "Check your connection and try again."; }
    finally { submit.disabled = false; }
  };
  async function api(query="", change) {
    const token = await session.session.getToken();
    const res = await fetch(endpoint + query,{method:change?"PATCH":"GET",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:change?JSON.stringify(change):undefined,cache:"no-store"});
    if (!res.ok) throw Error("Access check failed");
    return res.json();
  }
  const panel = document.getElementById("kg-requests");
  async function dashboard(offset=0) {
    const seq = sequence;
    panel.textContent = "Loading requests…";
    try {
      const data = await api("?list=1&offset="+offset);
      if (seq !== sequence || !state.admin) return;
      panel.replaceChildren();
      function button(label,fn) {
        const el=document.createElement("button"); el.textContent=label; el.onclick=fn; return el;
      }
      const bar=document.createElement("div");
      bar.append(button("Refresh",()=>dashboard(offset)));
      if (offset) bar.append(button("Previous",()=>dashboard(offset-100)));
      if (data.more) bar.append(button("Next",()=>dashboard(offset+100)));
      panel.append(bar);
      if (!data.rows.length) panel.append("No requests yet.");
      for (const row of data.rows) {
        const item=document.createElement("article"), info=document.createElement("div"), email=document.createElement("strong"), meta=document.createElement("small");
        email.textContent=row.email;
        meta.textContent=row.status.toUpperCase()+"  ·  "+new Date(row.requested_at).toLocaleString();
        info.append(email,meta);item.append(info);
        const actions=row.status==="approved"?[["Revoke","revoked"]]:[["Approve","approved"]];
        if (row.status==="pending") actions.push(["Decline","declined"]);
        for(const [label,status] of actions) item.append(button(label,async()=>{
          if (!confirm(label+" access for "+row.email+"?")) return;
          item.inert=true;
          try { await api("",{id:row.id,status});await dashboard(offset); }
          catch { item.inert=false;alert("Could not save this decision. Please retry."); }
        }));
        panel.append(item);
      }
    } catch { panel.textContent="Unable to load requests. Reload to retry."; }
  }
  async function render(clerk) {
    const seq=++sequence;
    session=clerk;
    state={};
    const signed=Boolean(clerk?.isSignedIn && clerk.session && clerk.user);
    root.dataset.ojSession=signed?"signed-in":"guest";
    if(gated) root.dataset.ojAccess="checking";
    if(panel) panel.replaceChildren();
    document.getElementById("kg-admin-link")?.remove();
    let failed=false;
    if (signed) {
      try { const next=await api(); if(seq!==sequence)return; state=next; }
      catch { failed=true; }
    }
    if(seq!==sequence)return;
    if(state.admin && profile) {
      const link=document.createElement("a");link.href="/admin/";link.id="kg-admin-link";link.textContent="Manage access";
      document.querySelector(".oj-profile-social-tools")?.prepend(link);
    }
    if(!gated)return;
    if(profile && signed){const section=new URL(location.href).searchParams.get("section"); if(["team","company"].includes(section)){if(state.allowed) document.querySelector("[data-section="+section+"]")?.click(); else ask();}}
    const allowed=profile?signed:admin?state.admin:state.allowed;
    root.dataset.ojAccess=allowed?"signed-in":"guest";
    wall.hidden=!!allowed;
    if(allowed) {
      dialog.close();
      if(admin)dashboard();
      return;
    }
    action.hidden=false;
    if(profile || admin) {
      title.textContent=signed?"Admin access required":"Sign in to KAGE";
      note.textContent=failed?"Couldn’t check access. Reload to retry.":signed?"This dashboard is private.":"Continue with your Google account.";
      action.textContent=signed?"Back to home":"Sign in";
      action.onclick=()=>signed?location.assign("/"):showSignup();
      return;
    }
    title.textContent=failed?"Couldn’t check access":"KAGE is invite-only";
    note.textContent=failed?"Please try again.":"Already approved? Sign in through your account.";
    action.textContent=failed?"Retry":"Request access";
    action.onclick=failed?()=>render(session):ask;
    if(!shown && !failed && !document.querySelector("dialog[open]") && !location.search.includes("oddjobs_")) {shown=true;ask();}
  }
  window.addEventListener("click",event=>{
    if(state.allowed || !(event.target instanceof Element))return;
    const control=event.target.closest("a,button");
    if(!control || dialog.contains(control) || wall.contains(control))return;
    const url=control.href && new URL(control.href,location.href);
    const feature=url && url.origin===location.origin && /^\/(work|search|ai-market|research|staking|about|sona|papers)(\/|$)/.test(url.pathname);
    if(feature || control.matches(".oddjobs-company-button,[data-section=company],[data-section=team],[data-verify-account],[data-oddjobs-create-agent],.oj-market-import") || /^(create|build) (an? |your )?agent$/i.test(control.textContent.trim())){
      event.preventDefault();event.stopImmediatePropagation();ask();
    }
  },true);
  document.addEventListener("oddjobs:account",e=>render(e.detail));
  restoreAccount().then(render);
})();
