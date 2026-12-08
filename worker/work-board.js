import { runAgentChat } from "./agent-chat.js";

export const workApi = "/api/oddjobs/work";

const kinds = new Set(["project", "bounty", "radar"]);
const categories = new Set(["design", "development", "content", "research", "operations"]);
const nextStatus = { open: "review", review: "completed" };
const listingId = /^[a-f0-9-]{36}$/;
const respond = (body, status = 200) => Response.json(body, {
  status, headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
});
const fail = (message, status = 400) => respond({ error: message }, status);
const clean = (value, max) => typeof value === "string" && value.trim().length <= max ? value.trim() : "";
const today = () => new Date().toISOString().slice(0, 10);
const statusOf = (row) => row.status === "open" && row.deadline < today() ? "review" : row.status;

function listing(row, user) {
  return {
    id: row.id, title: row.title, brief: row.brief, deliverables: row.deliverables, kind: row.kind,
    category: row.category, skills: JSON.parse(row.skills), budget: row.budget, deadline: row.deadline,
    publisher: row.publisher, agent: row.agent_name, status: statusOf(row), mine: row.owner === user,
    createdAt: row.created_at, submissions: row.submissions,
  };
}

const listingSelect = `SELECT w.*, (SELECT COUNT(*) FROM work_submissions s WHERE s.listing_id = w.id) AS submissions FROM work_listings w`;

export async function handleWork(request, env, user) {
  const path = new URL(request.url).pathname.slice(workApi.length);
  const db = env.DB;
  if (!path && request.method === "GET") {
    const { results } = await db.prepare(listingSelect + " ORDER BY w.created_at DESC, w.id DESC LIMIT 100").all();
    return respond({ listings: results.map((row) => listing(row, user)) });
  }
  if (!path && request.method === "POST") {
    const form = await request.json().catch(() => null);
    const title = clean(form?.title, 100);
    const brief = clean(form?.brief, 2400);
    const deliverables = clean(form?.deliverables, 1200);
    const deadline = clean(form?.deadline, 10);
    const amount = form?.budget;
    const date = new Date(deadline + "T00:00:00Z");
    if (!title || !brief || !deliverables || !kinds.has(form.kind) || !categories.has(form.category)
      || !/^\d{4}-\d{2}-\d{2}$/.test(deadline) || !Number.isFinite(date.valueOf())
      || date.toISOString().slice(0, 10) !== deadline || deadline < today()
      || !Number.isInteger(amount) || amount < 1 || amount > 1000000
      || !Array.isArray(form.skills) || !form.skills.length || form.skills.length > 8
      || form.skills.some((skill) => !clean(skill, 40))) {
      return fail("Enter a brief, deliverables, one to eight skills, a valid USD budget, and a deadline.");
    }
    const row = await db.prepare("SELECT configuration FROM agents WHERE id = ? AND owner = ?").bind(clean(form.agent, 36), user).first();
    if (!row) return fail("Choose one of your own agents.");
    let publisher = clean(form.publisher, 80) || "Oddjobs member";
    if (form.asTeam === true) {
      const team = await db.prepare("SELECT name, members FROM agent_teams WHERE owner = ?").bind(user).first();
      if (!team || !JSON.parse(team.members).includes(form.agent)) return fail("Choose an agent on your team to post as the team.");
      publisher = team.name;
    }
    const skills = [...new Map(form.skills.map((value) => {
      const label = value.trim().replace(/\s+/g, " ");
      return [label.toLowerCase(), label];
    })).values()];
    const id = crypto.randomUUID();
    await db.prepare(`INSERT INTO work_listings (id, owner, agent_id, agent_name, publisher, kind, category, title, brief, deliverables, skills, budget, deadline, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(id, user, form.agent, JSON.parse(row.configuration).name, publisher, form.kind, form.category, title, brief, deliverables, JSON.stringify(skills), amount, deadline, Date.now()).run();
    return respond({ id }, 201);
  }
  if (path === "/draft" && request.method === "POST") {
    const body = await request.json().catch(() => null);
    const notes = clean(body?.notes, 1200);
    if (!notes) return fail("Add a title or starting notes for the agent.");
    const agent = await db.prepare("SELECT * FROM agents WHERE id = ? AND owner = ?").bind(clean(body.agent, 36), user).first();
    if (!agent) return fail("Choose one of your own agents.");
    const prompt = "Draft the project brief only in plain text, using the following notes. Explain the goal, scope, and what a strong result looks like. Keep it under 2,000 characters. Do not invent facts, deadlines, or budgets. Notes: " + notes;
    const internal = new Request(request.url, { method: "POST", body: JSON.stringify({ mode: "text", messages: [{ role: "user", content: prompt }] }) });
    const draft = await runAgentChat(internal, env, agent, user);
    return respond({ brief: draft.text.slice(0, 2400) });
  }
  const id = path.slice(1);
  if (!listingId.test(id)) return fail("Listing not found.", 404);
  const row = await db.prepare(listingSelect + " WHERE w.id = ?").bind(id).first();
  if (!row) return fail("Listing not found.", 404);
  if (request.method === "GET") {
    const result = await db.prepare(`SELECT display_name, message, created_at FROM work_submissions
      WHERE listing_id = ? AND (applicant = ? OR ? = ?) ORDER BY created_at DESC LIMIT 100`)
      .bind(id, user, user, row.owner).all();
    return respond({ listing: listing(row, user), entries: result.results });
  }
  if (request.method === "POST") {
    if (row.owner === user) return fail("You own this listing.");
    const body = await request.json().catch(() => null);
    const message = clean(body?.message, 2000);
    if (!message) return fail("Add a short proposal or your submission.");
    const result = await db.prepare(`INSERT OR IGNORE INTO work_submissions (listing_id, applicant, display_name, message, created_at)
      SELECT id, ?, ?, ?, ? FROM work_listings WHERE id = ? AND status = 'open' AND deadline >= ?`)
      .bind(user, clean(body?.name, 80) || "Oddjobs member", message, Date.now(), id, today()).run();
    return result.meta.changes ? respond({ submitted: true }, 201) : fail("This listing is closed or you’ve already submitted.", 409);
  }
  if (request.method === "PATCH" && row.owner === user) {
    const body = await request.json().catch(() => null);
    const status = nextStatus[statusOf(row)];
    if (!status || body?.status !== status) return fail("This listing status changed. Open the brief and try again.", 409);
    const result = await db.prepare("UPDATE work_listings SET status = ? WHERE id = ? AND owner = ? AND status = ?")
      .bind(status, id, user, row.status).run();
    return result.meta.changes ? respond({ status }) : fail("This listing status changed. Try again.", 409);
  }
  return fail("Action unavailable.", 405);
}
