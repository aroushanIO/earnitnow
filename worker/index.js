import { workApi, handleWork } from "./work-board.js";
import { teamApi, handleTeam } from "./agent-team.js";
import { companyApi, CompanyError, handleCompany } from "./company-profile.js";
import { ChatError, mayGenerateImages, runAgentChat } from "./agent-chat.js";

const api = "/api/oddjobs/agents";
const issuer = "https://capital-vulture-8609.clerk.accounts.dev";
const siteOrigin = "https://oddjobs-agents.abhishekroushan2194.chatgpt.site";
const text = new TextEncoder();
const uuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/;
const providers = {
  openai: { family: "GPT", url: "https://api.openai.com/v1/models", headers: (key) => ({ Authorization: "Bearer " + key }) },
  anthropic: { family: "Claude", url: "https://api.anthropic.com/v1/models?limit=1", headers: (key) => ({ Authorization: "Bearer " + key, "anthropic-version": "2023-06-01" }) },
  google: { family: "Gemini", url: "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", headers: (key) => ({ "x-goog-api-key": key }) },
};
const maxFilesBytes = 20 * 1024 * 1024;
const pinnedSigningKeys = [{"use":"sig","kty":"RSA","kid":"ins_3NBKk3kKSdco0mUDtXb3DnWFuIj","alg":"RS256","n":"1HsujTSj20-GrBWzBkuTLFW354yLBjRCbzSAuMH5jBfidU9FMjiZqWzUCJqfA2A3L9OgSWLbvdKTgUrkiP8DhDdEeE7rTVfzM-FUvI5NiN0aDj7yytxiEgIauJesvQIpVDd-W9q7GTJMGmcAltIE0jTI0EeZRvm6URdo5InPlhVP2lK7_J0OOkQ1fTH2FGnLTJXx2XSlTlD0SZh0vsFopHZijWqCQEmsnT6xkSWkmv3qcmTwJfyRkGSqYhd8BvBnb8PN3zurON-GU7gqyf-MNeexQv4XtFPaIJzwXxeCJ7hQsgBfegOr0mA8Fxkv_a3DVPv7wR3SBQ1bf42XDxliCKB-km7uKStVkzYm7FZ4U5kpYDe1eiS_yZkWFzqFb4Clx_E20lsvUsAsek9QxCSYyytqofWio31x0BFw11_b8IHEfjWPRzg8Q_-FWWReVNwvGP-kGVk_JSZ0j173Sl5LWOj3mfUyfTzUmBZhwyT6nURrFdEoTHZcm-j4TxkJ4WOB","e":"AQAB"}];
let jwks;

class Problem extends Error {
  constructor(status, message, canSaveUnverified = false) {
    super(message);
    this.status = status;
    this.canSaveUnverified = canSaveUnverified;
  }
}

function json(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}

function bytes(value) {
  return Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));
}

function string64(value) {
  return btoa(String.fromCharCode(...value));
}

async function signingKey(kid) {
  const pinned = pinnedSigningKeys.find((key) => key.kid === kid);
  if (pinned) return pinned;
  const now = Date.now();
  if (!jwks || jwks.expires < now || (!jwks.keys.some((key) => key.kid === kid) && jwks.checked < now - 60000)) {
    try {
      const response = await fetch(issuer + "/.well-known/jwks.json", { redirect: "error" });
      const body = response.ok ? await response.json() : null;
      if (!Array.isArray(body?.keys)) throw new Error();
      jwks = { keys: body.keys, expires: now + 300000, checked: now };
    } catch {
      console.error("Oddjobs Clerk public signing keys are unavailable");
      throw new Problem(503, "Sign-in verification is temporarily unavailable.");
    }
  }
  return jwks.keys.find((key) => key.kid === kid && key.kty === "RSA" && (!key.alg || key.alg === "RS256"));
}

async function authenticatedUser(request) {
  const authorization = request.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ") || authorization.length > 8192) throw new Problem(401, "Sign in to Oddjobs first.");
  const [head, payload, signature, extra] = authorization.slice(7).split(".");
  if (!head || !payload || !signature || extra !== undefined) throw new Problem(401, "Sign in to Oddjobs first.");
  let header, claims, decodedSignature;
  try {
    const decoder = new TextDecoder();
    header = JSON.parse(decoder.decode(bytes(head)));
    claims = JSON.parse(decoder.decode(bytes(payload)));
    decodedSignature = bytes(signature);
  } catch {
    throw new Problem(401, "Sign in to Oddjobs first.");
  }
  const now = Math.floor(Date.now() / 1000);
  if (header?.alg !== "RS256" || typeof header.kid !== "string" || claims?.iss !== issuer
    || !origins.has(claims.azp) || !claims.sid || !/^user_[A-Za-z0-9]+$/.test(claims.sub)
    || !Number.isInteger(claims.exp) || claims.exp <= now - 5
    || !Number.isInteger(claims.nbf) || claims.nbf > now + 5
    || claims.sts === "pending") throw new Problem(401, "Sign in to Oddjobs first.");
  const jwk = await signingKey(header.kid);
  if (!jwk) throw new Problem(401, "Sign in to Oddjobs first.");
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  if (!await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, decodedSignature, text.encode(head + "." + payload))) {
    throw new Problem(401, "Sign in to Oddjobs first.");
  }
  return claims;
}

function field(value, max, required = false) {
  if (typeof value !== "string" || value.length > max || (required && !value.trim())) {
    throw new Problem(400, "Check the agent details and try again.");
  }
  return value.trim();
}

function specialtySkills(input) {
  if (!Array.isArray(input) || input.length > 16) {
    throw new Problem(400, "Choose up to 16 skills.");
  }
  const skills = new Map();
  for (const value of input) {
    const name = field(value, 40, true).replace(/\s+/g, " ");
    const key = name.toLowerCase();
    if (!skills.has(key)) skills.set(key, name);
  }
  return [...skills.values()];
}

function agentConfig(input, retained, uploaded, previous) {
  const id = input.model?.provider;
  if (!Object.hasOwn(providers, id)) throw new Problem(400, "Choose a model provider.");
  const behavior = input.behavior ?? {};
  return {
    version: 1,
    name: field(input.name, 64, true),
    role: field(input.role, 120, true),
    goal: field(input.goal, 1500, true),
    behavior: {
      instructions: field(behavior.instructions, 8000, true),
      responseFormat: field(behavior.responseFormat, 40),
      tone: field(behavior.tone, 40),
      boundaries: field(behavior.boundaries, 2500),
      starterPrompt: field(behavior.starterPrompt, 300),
    },
    model: { provider: id, family: providers[id].family, id: field(input.model.id ?? "", 120) || null },
    setup: { method: input.setup?.method === "api-key" ? "api-key" : "knowledge-files" },
    skills: {
      image: input.skills?.image === true && ["openai", "google"].includes(id),
      specialties: specialtySkills(input.skills?.specialties ?? previous?.skills?.specialties ?? []),
    },
    knowledgeFiles: [...retained, ...uploaded],
  };
}

function ownerEntry(row) {
  return {
    ...JSON.parse(row.configuration), id: row.id, createdAt: row.created_at,
    connected: Boolean(row.encrypted_key), keyVerified: row.encrypted_key?.startsWith("v1.") ?? false, revision: row.revision, access: "owner",
  };
}

function sharedEntry(row, status) {
  const config = JSON.parse(row.configuration);
  const entry = { id: row.id, name: config.name, model: config.model.family, access: status };
  if (status === "approved") {
    entry.keyVerified = row.encrypted_key?.startsWith("v1.") ?? false;
    entry.skills = { image: mayGenerateImages(config) };
  }
  return entry;
}

async function verifyAndEncrypt(env, provider, value, owner, id, allowUnverified) {
  const master = typeof env.ODDJOBS_KEY_ENCRYPTION === "string" ? bytes(env.ODDJOBS_KEY_ENCRYPTION) : new Uint8Array();
  if (master.length !== 32) throw new Problem(503, "API key setup is temporarily unavailable.");
  const remote = providers[provider];
  let response;
  try {
    response = await fetch(remote.url, { headers: remote.headers(value), redirect: "manual", signal: AbortSignal.timeout(12000) });
  } catch {
    if (!allowUnverified) throw new Problem(502, "Could not reach the model provider. You can save the key and verify it later.", true);
  }
  if (response?.body) await response.body.cancel().catch(() => {});
  if ([400, 401, 403].includes(response?.status)) {
    throw new Problem(400, "The provider could not verify this API key. Check its permissions and try again.");
  }
  const verified = response?.ok === true;
  if (!verified && !allowUnverified) {
    throw new Problem(502, "The provider did not confirm your key. You can save the key and verify it later.", true);
  }
  const key = await crypto.subtle.importKey("raw", master, "AES-GCM", false, ["encrypt"]);
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: nonce, additionalData: text.encode([owner, id, provider].join(":")) }, key, text.encode(value)
  );
  return (verified ? "v1." : "pending-v1.") + string64(nonce) + "." + string64(new Uint8Array(encrypted));
}

async function storeAgent(request, env, ctx, row, id, user) {
  if (row && row.owner !== user) throw new Problem(404, "Agent not found.");
  if (Number(request.headers.get("Content-Length")) > maxFilesBytes + 512 * 1024) {
    throw new Problem(413, "Keep attachments under 20 MB total.");
  }
  const form = await request.formData().catch(() => { throw new Problem(400, "Could not read the agent setup."); });
  let input;
  try {
    const data = form.get("configuration");
    if (typeof data !== "string" || data.length > 65536) throw new Error();
    input = JSON.parse(data);
    if (!input || typeof input !== "object") throw new Error();
  } catch {
    throw new Problem(400, "Could not read the agent setup.");
  }

  if (row && input.revision !== row.revision) throw new Problem(409, "This agent changed. Reopen it and try again.");
  const previous = row ? JSON.parse(row.configuration) : null;
  const oldFiles = previous?.knowledgeFiles ?? [];
  const retainedIds = Array.isArray(input.retainedFiles) ? new Set(input.retainedFiles) : new Set();
  const retained = oldFiles.filter((file) => retainedIds.has(file.id));
  const uploads = form.getAll("files");
  if (uploads.some((file) => typeof file === "string" || file.name.length > 255 || !/\.(pdf|txt|md|json|csv)$/i.test(file.name))) {
    throw new Problem(400, "Choose TXT, Markdown, JSON, CSV, or PDF files.");
  }
  if (retained.length + uploads.length > 40 || [...retained, ...uploads].reduce((sum, file) => sum + file.size, 0) > maxFilesBytes) {
    throw new Problem(413, "Use up to 40 files and 20 MB total.");
  }
  const uploaded = uploads.map((file) => ({ id: crypto.randomUUID(), name: file.name, size: file.size, type: file.type }));
  const config = agentConfig(input, retained, uploaded, previous);
  let encrypted = row?.provider === config.model.provider ? row.encrypted_key : null;
  const rawKey = form.get("apiKey");
  if (rawKey !== null) {
    const value = field(rawKey, 1024, true);
    if (!/^[\x21-\x7e]+$/.test(value)) throw new Problem(400, "Enter a valid API key.");
    encrypted = await verifyAndEncrypt(env, config.model.provider, value, user, id, form.get("allowUnverified") === "true");
  }
  const added = [];
  try {
    for (const [index, file] of uploads.entries()) {
      const objectKey = id + "/" + uploaded[index].id;
      await env.AGENT_FILES.put(objectKey, file);
      added.push(objectKey);
    }
    const createdAt = row?.created_at ?? Date.now();
    const revision = row ? row.revision + 1 : 1;
    const configuration = JSON.stringify(config);
    const result = row
      ? await env.DB.prepare("UPDATE agents SET configuration = ?, provider = ?, encrypted_key = ?, revision = ? WHERE id = ? AND owner = ? AND revision = ?")
        .bind(configuration, config.model.provider, encrypted, revision, id, user, row.revision).run()
      : await env.DB.prepare("INSERT OR IGNORE INTO agents (id, owner, configuration, provider, encrypted_key, created_at) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(id, user, configuration, config.model.provider, encrypted, createdAt).run();
    if (result.meta.changes !== 1) throw new Problem(409, "This agent changed. Reopen it and try again.");
    const removed = oldFiles.filter((file) => !retainedIds.has(file.id)).map((file) => id + "/" + file.id);
    if (removed.length) ctx?.waitUntil(env.AGENT_FILES.delete(removed).catch(() => {}));
    return json({ ...config, id, createdAt, connected: Boolean(encrypted), keyVerified: encrypted?.startsWith("v1.") ?? false, revision, access: "owner" });
  } catch (error) {
    if (added.length) await env.AGENT_FILES.delete(added).catch(() => {});
    throw error;
  }
}

async function handleApi(request, env, ctx, user) {
  const url = new URL(request.url);
  if (request.method !== "GET" && !origins.has(request.headers.get("Origin"))) throw new Problem(403, "Invalid request origin.");
  if (!env.DB || !env.AGENT_FILES) {
    console.error("Oddjobs runtime bindings", { database: Boolean(env.DB), files: Boolean(env.AGENT_FILES) });
    throw new Problem(503, "Agent storage is temporarily unavailable.");
  }

  const parts = url.pathname.slice(api.length).replace(/^\//, "").split("/");
  const [id, action, requester] = parts;
  if (!id && request.method === "GET") {
    const list = await env.DB.batch([
      env.DB.prepare("SELECT * FROM agents WHERE owner = ? ORDER BY created_at DESC").bind(user),
      env.DB.prepare("SELECT a.id, a.configuration, a.encrypted_key, r.status FROM agent_requests r JOIN agents a ON a.id = r.agent_id WHERE r.requester = ? ORDER BY r.requested_at DESC").bind(user),
    ]);
    return json({ owned: list[0].results.map(ownerEntry), access: list[1].results.map((row) => sharedEntry(row, row.status)) });
  }
  if (!uuid.test(id) || parts.length > 3) throw new Problem(404, "Agent not found.");
  const row = await env.DB.prepare("SELECT * FROM agents WHERE id = ?").bind(id).first();
  if (!action && request.method === "PUT") return storeAgent(request, env, ctx, row, id, user);
  if (!row) throw new Problem(404, "Agent not found.");
  const owner = row.owner === user;
  if (action === "chat" && !requester && request.method === "POST") {
    return json(await runAgentChat(request, env, row, user));
  }
  if (!action && request.method === "GET") {
    if (owner) return json(ownerEntry(row));
    const result = await env.DB.prepare("SELECT status FROM agent_requests WHERE agent_id = ? AND requester = ?").bind(id, user).first();
    return json(sharedEntry(row, result?.status ?? "available"));
  }
  if (action === "access" && !requester && request.method === "POST") {
    if (owner) throw new Problem(400, "You already own this agent.");
    const body = await request.json().catch(() => ({}));
    const name = field(body.name || "Oddjobs member", 80) || "Oddjobs member";
    await env.DB.prepare("INSERT OR IGNORE INTO agent_requests (agent_id, requester, display_name, status, requested_at) VALUES (?, ?, ?, 'pending', ?)")
      .bind(id, user, name, Date.now()).run();
    const state = await env.DB.prepare("SELECT status FROM agent_requests WHERE agent_id = ? AND requester = ?").bind(id, user).first();
    return json(sharedEntry(row, state.status));
  }
  if (action !== "access" || !owner) throw new Problem(404, "Agent not found.");
  if (!requester && request.method === "GET") {
    const result = await env.DB.prepare("SELECT requester, display_name, status FROM agent_requests WHERE agent_id = ? ORDER BY requested_at DESC")
      .bind(id).all();
    return json(result.results);
  }
  if (requester && request.method === "PATCH") {
    const body = await request.json().catch(() => ({}));
    const transition = { approved: "pending", denied: "pending", revoked: "approved" };
    if (!Object.hasOwn(transition, body.status)) throw new Problem(400, "Choose a valid access decision.");
    const result = await env.DB.prepare("UPDATE agent_requests SET status = ? WHERE agent_id = ? AND requester = ? AND status = ?")
      .bind(body.status, id, requester, transition[body.status]).run();
    if (result.meta.changes !== 1) throw new Problem(409, "That request changed. Reopen the access panel.");
    return json({ status: body.status });
  }
  throw new Problem(404, "Agent not found.");
}

// Advisory crawler policy is also published at /robots.txt.
// User agents can be spoofed. Never use this filter as authentication.
const restrictedClients = /\b(GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|Claude-User|Claude-SearchBot|anthropic-ai|Claude-Web|PerplexityBot|Perplexity-User|CCBot|Bytespider|Amazonbot|Applebot-Extended|Google-Extended|Google-CloudVertexBot|cohere-ai|meta-externalagent|meta-externalfetcher|FacebookBot|Diffbot|YouBot|AI2Bot|Ai2Bot-Dolma|Omgilibot|Timpibot|PetalBot|ImagesiftBot|Webzio-Extended|MistralAI-User|DuckAssistBot|GrokBot|xAI-Grok|ClaudeCode|Claude-Code|CursorBot|OpenAI-Codex|HeadlessChrome|PhantomJS|Playwright|Puppeteer|Scrapy|HTTrack|wget|curl|python-requests|python-httpx|Go-http-client)\b/i;

const accessPath = "/api/oddjobs/access";
const adminId = "user_3NBQMubphfEERZzxQaWs1AybThS";
const origins = new Set([siteOrigin, "https://kage.work", "https://www.kage.work"]);
async function membership(request, env) {
  const claims = await authenticatedUser(request);
  if (claims.sub === adminId) return { user: claims.sub, admin: true, allowed: true };
  const verified = claims.kage_verified === true || claims.kage_verified === "true";
  const email = verified && typeof claims.kage_email === "string" && claims.kage_email.trim().toLowerCase();
  const record = email && await env.DB.prepare("SELECT status FROM platform_access WHERE email=?").bind(email).first();
  return { user: claims.sub, admin: false, allowed: record?.status === "approved", status: record?.status || null };
}

async function accessApi(request, env, url) {
  const method = request.method;
  if (method === "POST" || method === "PATCH") {
    if (request.headers.get("Content-Type")?.split(";")[0] !== "application/json" ||
        !request.headers.has("Content-Length") || Number(request.headers.get("Content-Length")) > 1024)
      throw new Problem(400, "Invalid request.");
  }
  if (method === "POST") {
    const body = await request.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    if (email.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) throw new Problem(400, "Enter a valid email address.");
    const now = Date.now();
    const bucket = Math.floor(now / 600000);
    const digest = await crypto.subtle.digest("SHA-256",text.encode(bucket + ":" + (request.headers.get("CF-Connecting-IP") || "shared")));
    const key = Array.from(new Uint8Array(digest)).join(".");
    const [,count] = await env.DB.batch([
      env.DB.prepare("DELETE FROM access_throttle WHERE expires <= ?").bind(now),
      env.DB.prepare("INSERT INTO access_throttle VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1 RETURNING attempts").bind(key,(bucket+1)*600000)
    ]);
    if (count.results[0].attempts > 20) throw new Problem(429,"Please try again in ten minutes.");
    await env.DB.prepare("INSERT INTO platform_access(id,email,requested_at,updated_at) VALUES(?,?,?,?) ON CONFLICT(email) DO NOTHING").bind(crypto.randomUUID(),email,now,now).run();
    return json({received:true});
  }
  const member = await membership(request, env);
  if (method === "GET" && !url.searchParams.has("list")) return json(member);
  if (!member.admin) throw new Problem(403, "Admin access required.");
  if (method === "GET") {
    const offset = Math.max(0,parseInt(url.searchParams.get("offset"),10)||0);
    const rows = await env.DB.prepare("SELECT id,email,status,requested_at FROM platform_access ORDER BY requested_at DESC,id LIMIT 101 OFFSET ?").bind(offset).all();
    return json({rows:rows.results.slice(0,100),more:rows.results.length>100});
  }
  if (method === "PATCH") {
    const body = await request.json().catch(()=>null);
    if (!uuid.test(body?.id) || !["approved","declined","revoked"].includes(body?.status)) throw new Problem(400,"Invalid decision.");
    const result = await env.DB.prepare("UPDATE platform_access SET status=?,updated_at=? WHERE id=?").bind(body.status,Date.now(),body.id).run();
    if (!result.meta.changes) throw new Problem(404,"Request not found.");
    return json({saved:true});
  }
  throw new Problem(405,"Unsupported method.");
}

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname !== "/robots.txt" && restrictedClients.test(request.headers.get("User-Agent") || "")) {
      return new Response(request.method === "HEAD" ? null : "Automated retrieval is restricted.", {
        status: 403, headers: { "Cache-Control": "no-store", "Vary": "User-Agent" }
      });
    }
    const isCompany = pathname === companyApi || pathname.startsWith(companyApi + "/");
    const isTeam = pathname === teamApi;
    const isWork = pathname === workApi || pathname.startsWith(workApi + "/");
    if (pathname !== accessPath && !isCompany && !isTeam && !isWork && pathname !== api && !pathname.startsWith(api + "/")) return env.ASSETS.fetch(request);
    try {
      if (request.method !== "GET" && !origins.has(request.headers.get("Origin"))) throw new Problem(403, "Invalid origin.");
      if (pathname === accessPath) return await accessApi(request, env, new URL(request.url));
      const member = await membership(request, env);
      if (!member.allowed) throw new Problem(403, "Request access to KAGE first.");
      if (isWork) {
        if (!env.DB) throw new Problem(503, "The work board is temporarily unavailable.");
        if (request.method !== "GET" && !origins.has(request.headers.get("Origin"))) throw new Problem(403, "Invalid request origin.");
        if (Number(request.headers.get("Content-Length")) > 20000) throw new Problem(413, "This listing is too long.");
        return await handleWork(request, env, member.user);
      }
      if (isTeam) {
        if (!env.DB) throw new Problem(503, "Agent teams are temporarily unavailable.");
        if (request.method !== "GET" && !origins.has(request.headers.get("Origin"))) throw new Problem(403, "Invalid request origin.");
        return await handleTeam(request, env, member.user);
      }
      if (isCompany) {
        if (!env.DB || !env.AGENT_FILES) throw new Problem(503, "Company profiles are temporarily unavailable.");
        if (request.method !== "GET" && !origins.has(request.headers.get("Origin"))) throw new Problem(403, "Invalid request origin.");
        return await handleCompany(request, env, ctx, member.user);
      }
      return await handleApi(request, env, ctx, member.user);
    } catch (error) {
      if (error instanceof Problem || error instanceof ChatError || error instanceof CompanyError) return json({ error: error.message, canSaveUnverified: error.canSaveUnverified }, error.status);
      console.error("Oddjobs agent API operation failed", {
        method: request.method,
        databaseError: /D1_ERROR|SQLITE/.test(error?.message || ""),
        exception: error?.name,
      });
      return json({ error: "Oddjobs could not complete this request. Try again." }, 500);
    }
  },
};
