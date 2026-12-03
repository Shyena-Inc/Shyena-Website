import { readdir, readFile } from "node:fs/promises";
import { parse } from "yaml";

const content = new URL("../../../content/posts/", import.meta.url);
const filenames = (await readdir(content)).filter((name) => name.endsWith(".md")).sort();
const sql = (value) => `'${String(value).replaceAll("'", "''")}'`;
const author = "Shyena Technologies Pvt. Ltd.";

if (!filenames.length) throw new Error("No migration source articles found.");
const statements = [
  "-- Run after starting SonicJS at least once so its document type is registered.",
  "-- Published posts are migrated once. Existing CMS drafts and published revisions win.",
];

for (const name of filenames) {
  const source = await readFile(new URL(name, content), "utf8");
  const frontmatter = /^---\s*\r?\n([\s\S]+?)\r?\n---\s*\r?\n([\s\S]*)$/.exec(source);
  if (!frontmatter) throw new Error(`Missing frontmatter: ${name}`);
  const fields = parse(frontmatter[1]);
  if (fields.published !== true) continue;

  const body = frontmatter[2].trim();
  const { slug, title, description, category, date } = fields;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug !== name.slice(0, -3) ||
    !['title', 'description', 'category', 'date'].every((field) => typeof fields[field] === "string" && fields[field].trim()) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) || !body) {
    throw new Error(`Invalid migration source: ${name}`);
  }

  const id = sql(`shyena-import-${slug}`);
  const record = sql(JSON.stringify({ title, slug, description, category, author, date, body }));
  statements.push(`
INSERT INTO documents (
  id, root_id, type_id, version_number, is_current_draft, is_published, status,
  slug, path, title, data, published_at, created_at, updated_at
)
SELECT ${id}, ${id}, 'posts', 1, 1, 1, 'published',
  ${sql(slug)}, ${sql(`/${slug}`)}, ${sql(title)}, ${record},
  unixepoch(${sql(date)}), unixepoch(), unixepoch()
WHERE NOT EXISTS (SELECT 1 FROM documents WHERE type_id = 'posts' AND (id = ${id} OR slug = ${sql(slug)}));`);
}
console.log(statements.join("\n"));
