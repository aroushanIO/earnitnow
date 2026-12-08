export const companyApi = "/api/oddjobs/company";
const maxImage = 5 * 1024 * 1024;

export class CompanyError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function response(value) {
  return Response.json(value, { headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}

function required(form, field, label, max) {
  const value = form.get(field);
  if (typeof value !== "string" || !value.trim() || value.length > max) {
    throw new CompanyError(400, "Enter a valid " + label + ".");
  }
  return value.trim();
}

function webLink(value, label, hosts) {
  if (!value) return "";
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(value) ? value : "https://" + value);
    if (url.protocol !== "https:" || url.username || url.password || !url.hostname.includes(".")
      || (hosts && !hosts.includes(url.hostname.replace(/^www\./, "")))) throw new Error();
    return url.href;
  } catch {
    throw new CompanyError(400, "Enter a valid HTTPS " + label + ".");
  }
}

async function imageType(file) {
  if (!file || typeof file === "string" || file.size < 12 || file.size > maxImage) {
    throw new CompanyError(400, "Choose a JPG, PNG, or WebP image up to 5 MB.");
  }
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const matches = (signature, offset = 0) => signature.every((byte, index) => bytes[offset + index] === byte);
  if (matches([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10])) return "image/png";
  if (matches([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (matches([0x52, 0x49, 0x46, 0x46]) && matches([0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  throw new CompanyError(400, "Choose a JPG, PNG, or WebP image up to 5 MB.");
}

function profile(row) {
  return row ? {
    ...JSON.parse(row.details),
    handle: row.handle,
    revision: row.revision,
    hasLogo: true,
    hasContactPhoto: Boolean(row.contact_photo_key),
  } : null;
}

export async function handleCompany(request, env, ctx, owner) {
  const pathname = new URL(request.url).pathname;
  const current = await env.DB.prepare("SELECT * FROM company_profiles WHERE owner = ?").bind(owner).first();
  if (request.method === "GET") {
    if (pathname === companyApi) return response(profile(current));
    const key = pathname === companyApi + "/logo" ? current?.logo_key
      : pathname === companyApi + "/contact-photo" ? current?.contact_photo_key : null;
    const object = key && await env.AGENT_FILES.get(key);
    if (!object) throw new CompanyError(404, "Image not found.");
    return new Response(object.body, { headers: {
      "Content-Type": object.httpMetadata.contentType,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    } });
  }
  if (pathname !== companyApi || request.method !== "PUT") throw new CompanyError(404, "Company profile not found.");
  if (Number(request.headers.get("Content-Length")) > maxImage * 2 + 65536) {
    throw new CompanyError(413, "Each image must be 5 MB or smaller.");
  }
  const form = await request.formData().catch(() => { throw new CompanyError(400, "Could not read the company profile."); });
  const revision = Number(form.get("revision") || 0);
  if ((current?.revision ?? 0) !== revision) throw new CompanyError(409, "This profile changed. Reopen the form and try again.");
  const handle = required(form, "handle", "company username", 32).toLowerCase();
  const contactHandle = required(form, "contactHandle", "contact username", 32);
  if (!/^[a-z0-9_-]{3,32}$/.test(handle) || !/^[a-z0-9_]{3,32}$/i.test(contactHandle)) {
    throw new CompanyError(400, "Use 3–32 letters, numbers, or underscores for usernames. Company usernames can also use hyphens.");
  }
  const details = {
    name: required(form, "name", "company name", 100),
    bio: required(form, "bio", "short bio", 500),
    website: webLink(required(form, "website", "website", 300), "website"),
    social: webLink(required(form, "social", "company social link", 300), "company social link"),
    contactName: required(form, "contactName", "contact name", 120),
    contactHandle,
    x: webLink(String(form.get("x") || "").trim().slice(0, 300), "X profile", ["x.com", "twitter.com"]),
    telegram: webLink(String(form.get("telegram") || "").trim().slice(0, 300), "Telegram profile", ["t.me", "telegram.me"]),
  };
  const conflict = await env.DB.prepare("SELECT 1 FROM company_profiles WHERE handle = ? AND owner != ?").bind(handle, owner).first();
  if (conflict) throw new CompanyError(409, "That company username is already taken.");
  const images = [
    { file: form.get("logo"), old: current?.logo_key },
    { file: form.get("contactPhoto"), old: current?.contact_photo_key },
  ];
  if (!images[0].file && !images[0].old) throw new CompanyError(400, "Upload a company logo.");
  const types = await Promise.all(images.map(({ file }) => file ? imageType(file) : null));
  const keys = images.map(({ old }, index) => types[index] ? "company/" + owner + "/" + crypto.randomUUID() : old ?? null);
  const uploaded = [];
  try {
    for (const [index, kind] of types.entries()) {
      if (!kind) continue;
      await env.AGENT_FILES.put(keys[index], images[index].file, { httpMetadata: { contentType: kind } });
      uploaded.push(keys[index]);
    }
    const values = [handle, JSON.stringify(details), ...keys, revision + 1, owner];
    const result = current
      ? await env.DB.prepare("UPDATE OR IGNORE company_profiles SET handle=?, details=?, logo_key=?, contact_photo_key=?, revision=? WHERE owner=? AND revision=?")
        .bind(...values, revision).run()
      : await env.DB.prepare("INSERT OR IGNORE INTO company_profiles (handle, details, logo_key, contact_photo_key, revision, owner) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(...values).run();
    if (result.meta.changes !== 1) throw new CompanyError(409, "This profile changed or the company username was taken. Reopen the form and try again.");
  } catch (error) {
    if (uploaded.length) await env.AGENT_FILES.delete(uploaded).catch(() => {});
    throw error;
  }
  const oldKeys = images.flatMap(({ old }, index) => old && types[index] ? [old] : []);
  if (oldKeys.length) ctx?.waitUntil(env.AGENT_FILES.delete(oldKeys).catch(() => {}));
  return response(profile({ handle, details: JSON.stringify(details), logo_key: keys[0], contact_photo_key: keys[1], revision: revision + 1 }));
}
