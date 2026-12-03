import { DocumentsService } from "@sonicjs-cms/core";
import { Marked } from "marked";

import { articleEditor, articleList, editorialMessage, editorPath, fields, type Values } from "./editorial-view";

import { editorialCss, editorialJs } from "../.generated/editorial-assets";
import type { ArticleRow } from "./editorial-index";

const reserved = new Set(["admin", "api", "sitemap", "sitemap-xml", "rss", "feed"]);
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const markup = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escape = (input: string) => input.replace(/[&<>"']/g, (value) => markup[value as keyof typeof markup]);
const markdown = new Marked({
  renderer: {
    html(token) { return escape(token.raw); },
    link(token) {
      if (!/^(https?:\/\/|mailto:|\/(?!\/)|#)/i.test(token.href)) return escape(token.text);
      return false;
    },
    image() { return ""; },
  },
});

type Row = { id: string; root_id: string; slug: string; title: string; data: string; is_published: number };
const empty = {
  title: "", slug: "", description: "", category: "", author: "Shyena Technologies Pvt. Ltd.",
  date: "", body: "",
};

function rowValues(row: Row): Values {
  return { ...empty, ...JSON.parse(row.data), slug: row.slug, title: row.title };
}

async function form(action: string, values: Values, version: string, isLive: boolean, csrf: string, message = "", preview = false, status = 200, dirty = false) {
  const previewHtml = preview ? await markdown.parse(values.body) : undefined;
  return articleEditor({ action, values, version, isLive, csrf, message, previewHtml, status, dirty });
}

function validation(values: Values) {
  if (fields.some((field) => !values[field].trim())) return "Complete all article fields.";
  if (values.slug.length > 100 || !slugPattern.test(values.slug) || reserved.has(values.slug)) return "Choose a URL slug with lowercase words separated by hyphens.";
  if (values.title.length > 150 || values.description.length > 300 || values.category.length > 80 || values.author.length > 120 || values.body.length > 200000) return "One or more article fields exceed the allowed length.";
  const date = new Date(values.date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.date) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== values.date) return "Enter a valid publication date.";
}

function readDraft(db: D1Database, rootId: string) {
  return db.prepare(`SELECT id, root_id, slug, title, data, is_published FROM documents
    WHERE root_id = ? AND type_id = 'posts' AND tenant_id = 'default' AND deleted_at IS NULL AND is_current_draft = 1`).bind(rootId).first<Row>();
}

function readPublished(db: D1Database, rootId: string) {
  return db.prepare(`SELECT id FROM documents WHERE root_id = ? AND type_id = 'posts'
    AND tenant_id = 'default' AND is_published = 1 AND deleted_at IS NULL`).bind(rootId).first<{ id: string }>();
}

export async function editorial(request: Request, db: D1Database, userId: string, formData: () => Promise<FormData>) {
  const url = new URL(request.url);
  const csrf = request.headers.get("Cookie")?.match(/(?:^|; *)csrf_token=([^;]+)/)?.[1] ?? "";
  const entry = url.pathname.slice(editorPath.length).replace(/^\/|\/$/g, "");
  if (entry === "editor.js" && request.method === "GET") {
    return new Response(editorialJs, { headers: { "Content-Type": "application/javascript; charset=utf-8" } });
  }
  if (entry === "workspace.css" && request.method === "GET") {
    return new Response(editorialCss, { headers: { "Content-Type": "text/css; charset=utf-8" } });
  }
  if (!entry && request.method === "GET") {
    const { results } = await db.prepare(`SELECT drafts.root_id, drafts.title, json_extract(drafts.data, '$.date') AS date,
      json_extract(drafts.data, '$.description') AS description, json_extract(drafts.data, '$.category') AS category,
      CASE WHEN live.id IS NULL THEN 0 ELSE 1 END AS is_published
      FROM documents drafts LEFT JOIN documents live ON live.root_id = drafts.root_id AND live.is_published = 1 AND live.deleted_at IS NULL
      WHERE drafts.type_id = 'posts' AND drafts.tenant_id = 'default' AND drafts.is_current_draft = 1 AND drafts.deleted_at IS NULL
      ORDER BY drafts.updated_at DESC`).all<ArticleRow>();
    return articleList(results, url.searchParams.get("notice") === "deleted");
  }
  if (!/^[a-zA-Z0-9_-]{1,160}$/.test(entry)) return editorialMessage("Article unavailable", 404);

  const isNew = entry === "new";
  const row = isNew ? null : await readDraft(db, entry);
  if (!isNew && !row) return editorialMessage("Article unavailable", 404);

  const live = row && await readPublished(db, entry);
  const version = row ? `${row.id}:${live?.id ?? ""}` : "";
  const action = `${editorPath}/${entry}`;
  const saved = row ? rowValues(row) : {
    ...empty,
    date: new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kathmandu", dateStyle: "short" }).format(new Date()),
  };
  if (request.method === "GET") {
    const messages: Record<string, string> = { saved: "Draft saved.", published: "Article published.", unpublished: "Article unpublished." };
    const notice = url.searchParams.get("notice") ?? "";
    return form(action, saved, version, Boolean(live), csrf, Object.hasOwn(messages, notice) ? messages[notice] : "");
  }
  if (request.method !== "POST") return editorialMessage("Method unavailable", 405);
  if (Number(request.headers.get("Content-Length")) > 1_000_000) return editorialMessage("Article is too large", 413);
  const input = await formData();
  // SonicJS also accepts Better Auth sessions, so require the CSRF token for every editor form.
  if (!csrf || input.get("_csrf") !== csrf) return editorialMessage("Reload the editor and try again", 403);
  const values = Object.fromEntries(fields.map((field) => [field, String(input.get(field) ?? "")])) as Values;
  const intent = input.get("intent");
  const dirty = fields.some((field) => values[field] !== saved[field]);
  if (intent === "preview") return form(action, values, String(input.get("version") ?? ""), Boolean(live), csrf, "", true, 200, dirty);
  if (intent !== "save" && intent !== "publish" && intent !== "unpublish" && intent !== "delete") return editorialMessage("Action unavailable", 400);
  const error = validation(intent === "save" ? values : saved);
  if (intent === "delete" && input.get("confirmDelete") !== "yes") {
    return form(action, values, version, Boolean(live), csrf, "Confirm the deletion before continuing.", false, 400, dirty);
  }
  if (error && (intent === "save" || intent === "publish")) {
    return form(action, values, version, Boolean(live), csrf, error, false, 400, dirty);
  }

  const svc = new DocumentsService(db as ConstructorParameters<typeof DocumentsService>[0], { versioning: true, tenantId: "default" });
  const redirect = (id: string, notice: string) => new Response(null, { status: 303, headers: { Location: `${editorPath}/${encodeURIComponent(id)}?notice=${notice}` } });
  const failed = (message: string, code: number) => form(action, values, String(input.get("version") ?? ""), Boolean(live), csrf, message, false, code, dirty);
  let lease: string | undefined;
  try {
    const { title, slug, ...data } = values;
    if (isNew && intent === "save") {
      const created = await svc.create({ typeId: "posts", tenantId: "default", locale: "default",
        parentRootId: "", sortOrder: 0, visible: true, metadata: {}, publishOnCreate: false,
        title, slug, data }, userId);
      return redirect(created.rootId, "saved");
    }
    if (!row) return failed("Save a draft before publishing.", 400);
    if (input.get("version") !== version) return failed("Another editor saved this article. Reload it before making changes.", 409);

    const token = crypto.randomUUID();
    const locked = await db.prepare(`INSERT INTO shyena_editor_leases (root_id, token, expires_at)
      SELECT ?, ?, unixepoch() + 300 WHERE EXISTS (SELECT 1 FROM documents
        WHERE id = ? AND root_id = ? AND is_current_draft = 1 AND deleted_at IS NULL)
      ON CONFLICT (root_id) DO UPDATE SET token = excluded.token, expires_at = excluded.expires_at
      WHERE shyena_editor_leases.expires_at <= unixepoch()`).bind(entry, token, row.id, entry).run();
    if (!locked.meta.changes) return failed("Another editor is updating this article. Reload before retrying.", 409);
    lease = token;
    const currentLive = await readPublished(db, entry);
    if (currentLive?.id !== live?.id) return failed("Publication changed. Reload the article before retrying.", 409);
    if (intent === "delete") {
      await db.batch([
        db.prepare(`DELETE FROM documents_fts WHERE document_id IN (
          SELECT id FROM documents WHERE root_id = ? AND type_id = 'posts' AND tenant_id = 'default'
        )`).bind(entry),
        db.prepare(`UPDATE documents SET deleted_at = unixepoch(), updated_at = unixepoch()
          WHERE root_id = ? AND type_id = 'posts' AND tenant_id = 'default' AND deleted_at IS NULL`).bind(entry),
      ]);
      return new Response(null, { status: 303, headers: { Location: `${editorPath}?notice=deleted` } });
    }
    if (intent === "save") {
      await svc.saveDraft(entry, { title, slug, data }, userId);
      return redirect(entry, "saved");
    }
    if (intent === "publish") {
      await svc.publish(row.id, userId);
      return redirect(entry, "published");
    }
    if (!currentLive) return failed("The article is already unpublished.", 409);
    await svc.unpublish(currentLive.id);
    return redirect(entry, "unpublished");
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("slug is fixed")) return failed("The article URL is fixed after its first publication.", 409);
    if (message.includes("UNIQUE")) return failed("This slug is already in use or the article was edited elsewhere.", 409);
    console.error("Article write failed", { intent });
    return failed("The article could not be updated. Retry after checking the current version.", 503);
  } finally {
    if (lease) await db.prepare("DELETE FROM shyena_editor_leases WHERE root_id = ? AND token = ?").bind(entry, lease).run();
  }
}
