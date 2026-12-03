import { createSonicJSApp, registerCollections, type Bindings } from "@sonicjs-cms/core";
import { createRemoteJWKSet, jwtVerify } from "jose";

import { editorial } from "./editorial";
import { posts } from "./posts";

interface Env extends Bindings {
  BLOG_ACCESS_TEAM_DOMAIN?: string;
  BLOG_ACCESS_AUDIENCE?: string;
  BLOG_CMS_ORIGIN?: string;
  BLOG_CMS_LOCAL_ACCESS?: string;
}

registerCollections([posts]);

const cms = createSonicJSApp({
  name: "Shyena Blog CMS",
  middleware: {
    afterAuth: [async (context, next) => {
      const path = context.req.path.replace(/\/+$/, "");
      const actor = context.get("user") as { userId: string; role: string; email?: string } | undefined;
      const accessEmail = context.req.header("X-Shyena-Access-Email");
      if (actor && accessEmail && actor.email?.toLowerCase() !== accessEmail) {
        context.res = new Response("Sign in with your approved CMS email.", { status: 403 });
        return;
      }
      if (actor && ["admin", "editor"].includes(actor.role) &&
        ["GET", "HEAD"].includes(context.req.method)) {
        const model = context.req.query("model");
        const legacyList = path === "/admin/content" && (!model || model === "doc:posts");
        const legacyArticle = /^\/admin\/content\/documents\/posts\/([a-z0-9_-]+)(?:\/edit)?$/i.exec(path);
        if (path === "/admin" || legacyList || legacyArticle) {
          context.res = context.redirect(legacyArticle ? `/admin/blog/${legacyArticle[1]}` : "/admin/blog");
          return;
        }
      }
      if (path !== "/admin/blog" && !path.startsWith("/admin/blog/")) return await next();
      if (!actor) {
        context.res = context.redirect("/auth/login");
        return;
      }
      const database = context.env.DB as D1Database;
      const account = await database.prepare(
        "SELECT role, email FROM auth_user WHERE id = ? AND is_active = 1",
      ).bind(actor.userId).first<{ role: string; email: string }>();
      if (!account || !["admin", "editor"].includes(account.role) ||
        (accessEmail && account.email.toLowerCase() !== accessEmail)) {
        context.res = new Response("Editor access required.", { status: 403 });
        return;
      }
      context.res = await editorial(context.req.raw, context.env.DB, actor.userId, () => context.req.formData());
    }],
  },
  auth: {
    extendBetterAuth: (options) => ({
      ...options,
      disabledPaths: [...options.disabledPaths, "/sign-up/email"],
      emailAndPassword: { ...options.emailAndPassword, disableSignUp: true },
    }),
  },
});

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const teamPattern = /^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/;
const readHost = "blog-cms.internal";
const generalSettingsPath = "/admin/settings/general";
const kathmandu = "Asia/Kathmandu";
const privateHeaders = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };
const jwksByIssuer = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

type PublishedRow = { slug: string; title: string; data: string; version: number };

function asPost(row: PublishedRow) {
  const { description, category, author, date, body } = JSON.parse(row.data);
  return { slug: row.slug, title: row.title, description, category, author, date, body, version: row.version };
}

async function published(request: Request, env: Env, slug: string | undefined) {
  if (request.method !== "GET") return new Response(null, { status: 405, headers: { Allow: "GET" } });
  if (slug && !slugPattern.test(slug)) return new Response(null, { status: 404 });
  const select = `SELECT slug, title, data, version_number AS version FROM documents
    WHERE type_id = 'posts' AND tenant_id = 'default' AND locale = 'default'
      AND is_published = 1 AND status = 'published' AND visible = 1 AND deleted_at IS NULL`;
  const session = env.DB.withSession("first-primary");
  if (slug) {
    const row = await session.prepare(`${select} AND slug = ?`).bind(slug).first<PublishedRow>();
    return row ? Response.json({ post: asPost(row) }, { headers: privateHeaders }) : new Response(null, { status: 404, headers: privateHeaders });
  }
  const { results } = await session.prepare(`${select} ORDER BY json_extract(data, '$.date') DESC, slug`).all<PublishedRow>();
  return Response.json({ posts: results.map(asPost) }, { headers: privateHeaders });
}

async function accessIdentity(request: Request, url: URL, env: Env) {
  if (env.ENVIRONMENT === "development" && env.BLOG_CMS_LOCAL_ACCESS === "true" &&
    ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)) return { email: undefined };
  if (url.origin !== env.BLOG_CMS_ORIGIN || (env.JWT_SECRET?.length ?? 0) < 32 ||
    (env.BETTER_AUTH_SECRET?.length ?? 0) < 32) return null;
  const issuer = env.BLOG_ACCESS_TEAM_DOMAIN;
  const audience = env.BLOG_ACCESS_AUDIENCE;
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!issuer || !teamPattern.test(issuer) || !audience || !token) return null;

  try {
    let jwks = jwksByIssuer.get(issuer);
    if (!jwks) {
      jwks = createRemoteJWKSet(new URL("/cdn-cgi/access/certs", issuer));
      jwksByIssuer.set(issuer, jwks);
    }
    const { payload } = await jwtVerify(token, jwks, {
      issuer, audience, algorithms: ["RS256"], requiredClaims: ["exp", "sub"],
    });
    return typeof payload.email === "string" && payload.email ? { email: payload.email.toLowerCase() } : null;
  } catch {
    return null;
  }
}

export default {
  async fetch(request: Request, env: Env, context: ExecutionContext) {
    const url = new URL(request.url);
    if (url.hostname === readHost) {
      const match = /^\/published-posts(?:\/([^/]+))?$/.exec(url.pathname);
      if (!match) return new Response(null, { status: 404 });
      return await published(request, env, match[1]);
    }
    const identity = await accessIdentity(request, url, env);
    if (!identity) {
      return new Response("Access denied.", { status: 403, headers: privateHeaders });
    }

    const path = url.pathname.replace(/\/+$/, "").toLowerCase();
    if (/^\/auth\/(?:register|seed-admin|sign-up)(?:\/|$)/.test(path) || /^\/join(?:\/|$)/.test(path)) {
      return new Response(null, { status: 404, headers: privateHeaders });
    }
    const allowedWrite = /^(?:\/admin\/blog|\/auth)(?:\/|$)/.test(path) ||
      (path === generalSettingsPath && request.method === "POST");
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method) &&
      (request.headers.get("Origin") !== url.origin || !allowedWrite)) {
      return new Response("Use the CMS forms to make changes.", { status: 403, headers: privateHeaders });
    }
    const headers = new Headers(request.headers);
    headers.delete("X-Shyena-Access-Email");
    if (identity.email) headers.set("X-Shyena-Access-Email", identity.email);
    const response = await cms.fetch(new Request(request, { headers }), env, context);
    const output = new Response(response.body, response);
    for (const [key, value] of Object.entries(privateHeaders)) output.headers.set(key, value);
    if (request.method === "GET" && path === generalSettingsPath && output.ok &&
      output.headers.get("Content-Type")?.includes("text/html")) {
      const settings = await env.DB.prepare(`SELECT json_extract(data, '$.timezone') AS timezone FROM documents
        WHERE type_id = 'site_settings' AND tenant_id = 'default' AND slug = 'general'
          AND is_current_draft = 1 AND deleted_at IS NULL`).first<{ timezone: string }>();
      return new HTMLRewriter().on('select[name="timezone"]', {
        element(select) {
          const selected = settings?.timezone === kathmandu ? " selected" : "";
          select.append(`<option value="${kathmandu}"${selected}>Kathmandu (UTC+05:45)</option>`, { html: true });
        },
      }).transform(output);
    }
    return output;
  },
} satisfies ExportedHandler<Env>;
