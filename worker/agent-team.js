export const teamApi = "/api/oddjobs/team";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const respond = (body, status = 200) => Response.json(body, { status, headers });

export async function handleTeam(request, env, owner) {
  const agents = await env.DB.prepare("SELECT id, configuration, encrypted_key FROM agents WHERE owner = ? ORDER BY created_at DESC")
    .bind(owner).all();
  const owned = agents.results.map(({ id, configuration, encrypted_key }) => {
    const details = JSON.parse(configuration);
    return { id, name: details.name, role: details.role, provider: details.model.family, ready: encrypted_key?.startsWith("v1.") ?? false };
  });
  const available = new Set(owned.map((agent) => agent.id));
  if (request.method === "GET") {
    const team = await env.DB.prepare("SELECT name, members FROM agent_teams WHERE owner = ?").bind(owner).first();
    return respond({ name: team?.name || "", members: (team ? JSON.parse(team.members) : []).filter((id) => available.has(id)), owned });
  }
  if (request.method !== "PUT") return respond({ error: "Method unavailable." }, 405);
  const data = await request.json().catch(() => null);
  if (typeof data?.name !== "string" || !data.name.trim() || data.name.length > 80
    || !Array.isArray(data.members) || data.members.length > 30
    || data.members.some((id) => !available.has(id))) {
    return respond({ error: "Enter a team name and choose up to 30 of your own agents." }, 400);
  }
  const name = data.name.trim();
  const members = [...new Set(data.members)];
  await env.DB.prepare("INSERT INTO agent_teams (owner, name, members) VALUES (?, ?, ?) ON CONFLICT(owner) DO UPDATE SET name=excluded.name, members=excluded.members")
    .bind(owner, name, JSON.stringify(members)).run();
  return respond({ name, members, owned });
}
