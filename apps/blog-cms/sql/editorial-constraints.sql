CREATE TRIGGER IF NOT EXISTS shyena_post_slug_insert
BEFORE INSERT ON documents WHEN NEW.type_id = 'posts'
BEGIN
  SELECT CASE
    WHEN NEW.slug IS NULL OR length(NEW.slug) NOT BETWEEN 1 AND 100
      OR NEW.slug GLOB '*[^a-z0-9-]*' OR NEW.slug LIKE '-%' OR NEW.slug LIKE '%-' OR instr(NEW.slug, '--')
      OR NEW.slug IN ('admin', 'api', 'sitemap', 'sitemap-xml', 'rss', 'feed')
    THEN RAISE(ABORT, 'Enter a valid, unreserved blog slug.')
  END;
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM documents AS old_version WHERE old_version.root_id = NEW.root_id
      AND old_version.published_at IS NOT NULL AND old_version.slug <> NEW.slug
  ) THEN RAISE(ABORT, 'An article slug is fixed after its first publication.') END;
END;

CREATE TRIGGER IF NOT EXISTS shyena_post_slug_update
BEFORE UPDATE OF slug ON documents WHEN NEW.type_id = 'posts' AND NEW.slug IS NOT OLD.slug
BEGIN
  SELECT CASE
    WHEN NEW.slug IS NULL OR length(NEW.slug) NOT BETWEEN 1 AND 100
      OR NEW.slug GLOB '*[^a-z0-9-]*' OR NEW.slug LIKE '-%' OR NEW.slug LIKE '%-' OR instr(NEW.slug, '--')
      OR NEW.slug IN ('admin', 'api', 'sitemap', 'sitemap-xml', 'rss', 'feed')
    THEN RAISE(ABORT, 'Enter a valid, unreserved blog slug.')
  END;
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM documents AS old_version WHERE old_version.root_id = NEW.root_id
      AND old_version.published_at IS NOT NULL AND old_version.slug <> NEW.slug
  ) THEN RAISE(ABORT, 'An article slug is fixed after its first publication.') END;
END;

CREATE TRIGGER IF NOT EXISTS shyena_post_publish_fields
BEFORE UPDATE OF is_published ON documents WHEN NEW.type_id = 'posts' AND NEW.is_published = 1
BEGIN
  SELECT CASE WHEN length(trim(COALESCE(NEW.title, ''))) NOT BETWEEN 1 AND 150
    OR length(trim(COALESCE(json_extract(NEW.data, '$.description'), ''))) NOT BETWEEN 1 AND 300
    OR length(trim(COALESCE(json_extract(NEW.data, '$.category'), ''))) NOT BETWEEN 1 AND 80
    OR length(trim(COALESCE(json_extract(NEW.data, '$.author'), ''))) NOT BETWEEN 1 AND 120
    OR length(trim(COALESCE(json_extract(NEW.data, '$.body'), ''))) NOT BETWEEN 1 AND 200000
    OR COALESCE(date(json_extract(NEW.data, '$.date'), '+0 days'), '') <> substr(COALESCE(json_extract(NEW.data, '$.date'), 'invalid'), 1, 10)
  THEN RAISE(ABORT, 'Complete the article title, summary, author, category, valid date, and Markdown body before publishing.') END;
END;

CREATE TABLE IF NOT EXISTS shyena_editor_leases (
  root_id TEXT PRIMARY KEY,
  token TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
