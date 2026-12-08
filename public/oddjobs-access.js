(() => {
  const root = document.documentElement;
  const protectedPage = root.hasAttribute("data-oj-access");
  let wall;
  let action;
  let note;
  let shown = false;
  const initialUrl = new URL(location.href);
  const returningFromAuth = ["oddjobs_sign_in", "oddjobs_sso_callback", "oddjobs_sign_up_details"].some((key) => initialUrl.searchParams.has(key));

  if (protectedPage) {
    wall = document.createElement("section");
    wall.className = "oj-access-wall";
    wall.innerHTML = '<h1>Sign in to Oddjobs</h1><p role="status">Checking your session…</p><button type="button" hidden>Sign up or sign in</button>';
    note = wall.querySelector("p");
    action = wall.querySelector("button");
    document.body.append(wall);
    action.addEventListener("click", async () => {
      const clerk = await restoreAccount();
      if (clerk?.isSignedIn && clerk.session) render(clerk);
      else showSignup();
    });
  }

  function render(clerk) {
    const active = Boolean(clerk?.isSignedIn && clerk.session && clerk.user);
    root.dataset.ojSession = active ? "signed-in" : "guest";
    if (!protectedPage) return;
    root.dataset.ojAccess = root.dataset.ojSession;
    wall.hidden = active;
    if (active) {
      shown = false;
      return;
    }
    action.hidden = false;
    note.textContent = clerk ? "Sign up or sign in to view this page." : "Couldn’t check your session. Try signing in.";
    if (clerk && !shown && !returningFromAuth) {
      shown = true;
      showSignup();
    }
  }

  document.addEventListener("oddjobs:account", (event) => render(event.detail));
  document.addEventListener("DOMContentLoaded", () => restoreAccount().then(render), { once: true });
})();
