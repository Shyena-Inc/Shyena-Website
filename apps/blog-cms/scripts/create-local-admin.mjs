import { bootstrapDocumentTypes, RbacService } from "@sonicjs-cms/core";
import { getPlatformProxy } from "wrangler";

const emitSql = process.argv.includes("--emit-sql");
const localTest = process.argv.includes("--local-test");
if (emitSql && localTest) throw new Error("Test accounts can only be created in the local database.");
const minimumLength = localTest ? 8 : 16;

const email = process.env.BLOG_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.BLOG_ADMIN_PASSWORD;
if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !password || password.length < minimumLength) {
  throw new Error(`Set BLOG_ADMIN_EMAIL and BLOG_ADMIN_PASSWORD (minimum ${minimumLength} characters).`);
}

const iterationCount = 100000;
const salt = crypto.getRandomValues(new Uint8Array(16));
const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
const digest = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iterationCount }, key, 256);
const passwordHash = `pbkdf2:${iterationCount}:${Buffer.from(salt).toString("hex")}:${Buffer.from(digest).toString("hex")}`;

const id = crypto.randomUUID();
const now = Date.now();

if (emitSql) {
  const literal = (value) => `'${String(value).replaceAll("'", "''")}'`;
  const emailSql = literal(email);
  const idSql = literal(id);
  const role = "(SELECT slug FROM documents WHERE type_id = 'rbac_role' AND is_current_draft = 1 AND deleted_at IS NULL AND slug = 'role-admin')";
  console.log(`-- Apply with D1 only after the CMS has started and SonicJS roles exist.
INSERT INTO auth_user (id, email, first_name, last_name, role, is_active, created_at, updated_at, name)
SELECT ${idSql}, ${emailSql}, 'Blog', 'Administrator', 'admin', 1, ${now}, ${now}, 'Blog Administrator'
WHERE ${role} IS NOT NULL AND NOT EXISTS (SELECT 1 FROM auth_user WHERE email = ${emailSql});
INSERT INTO auth_account (id, user_id, account_id, provider_id, password, created_at, updated_at)
SELECT ${literal(crypto.randomUUID())}, ${idSql}, ${idSql}, 'credential', ${literal(passwordHash)}, ${now}, ${now}
WHERE EXISTS (SELECT 1 FROM auth_user WHERE id = ${idSql});
INSERT INTO documents (id, root_id, type_id, slug, data)
SELECT ${literal(`admin-role-${id}`)}, ${literal(`admin-role-${id}`)}, 'rbac_user_roles', ${idSql}, json_object('roleIds', json_array(${role}))
WHERE EXISTS (SELECT 1 FROM auth_user WHERE id = ${idSql});`);
  process.exit(0);
}

const { env, dispose } = await getPlatformProxy({ remoteBindings: false });
try {
  if (localTest && (env.ENVIRONMENT !== "development" || env.BLOG_CMS_LOCAL_ACCESS !== "true")) {
    throw new Error("Test account setup requires the local development configuration.");
  }
  await bootstrapDocumentTypes(env.DB);
  const rbac = new RbacService(env.DB);
  await rbac.ensureSystemRbacSeed();
  const existing = await env.DB.prepare("SELECT id FROM auth_user WHERE email = ?").bind(email).first();
  if (existing) throw new Error("An account already exists for that address.");


  await env.DB.batch([
    env.DB.prepare(`INSERT INTO auth_user (id, email, first_name, last_name, role, is_active, created_at, updated_at, name)
      VALUES (?, ?, 'Blog', 'Administrator', 'admin', 1, ?, ?, 'Blog Administrator')`).bind(id, email, now, now),
    env.DB.prepare(`INSERT INTO auth_account (id, user_id, account_id, provider_id, password, created_at, updated_at)
      VALUES (?, ?, ?, 'credential', ?, ?, ?)`).bind(crypto.randomUUID(), id, id, passwordHash, now, now),
  ]);
  await rbac.addUserRoleByName(id, "admin");
  console.log("Local CMS administrator created.");
} finally {
  await dispose();
}
