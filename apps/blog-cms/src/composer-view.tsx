import { Badge } from "./next-forge/badge";
import { Button } from "./next-forge/button";
import { Input } from "./next-forge/input";
import { Textarea } from "./next-forge/textarea";

const publishingFields = [
  ["slug", "URL slug"],
  ["category", "Category"],
  ["author", "Author"],
  ["date", "Publication date"],
] as const;

const formatting = [
  ["heading", "H2", "Heading"],
  ["bold", "B", "Bold"],
  ["italic", "I", "Italic"],
  ["list", "List", "List item"],
  ["link", "Link", "Link"],
  ["code", "Code", "Code block"],
] as const;

type ComposerProps = {
  action: string;
  values: Record<"title" | "slug" | "description" | "category" | "author" | "date" | "body", string>;
  version: string;
  isLive: boolean;
  csrf: string;
  message: string;
  previewHtml?: string;
  status: number;
  dirty?: boolean;
};

export function ComposerView({
  action, values, version, isLive, csrf, message, previewHtml, status, dirty = false,
}: ComposerProps) {
  const hasPreview = previewHtml !== undefined;

  return (
    <div className="velora-composer">
      <header className="composer-heading">
        <a className="composer-back" href="/admin/blog">
          <svg aria-hidden="true" viewBox="0 0 16 16" fill="none"><path d="M13 8H3m0 0 4-4M3 8l4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          All articles
        </a>
        <div className="composer-heading-row">
          <h1>{version ? "Edit article" : "New article"}</h1>
          <Badge variant={isLive ? "secondary" : "outline"} className={isLive ? "live" : "draft"}>
            <span className="status-dot" aria-hidden="true" />
            {isLive ? "Published" : "Draft"}
          </Badge>
        </div>
      </header>
      {message && <p className={status >= 400 ? "notice error" : "notice"} role="status">{message}</p>}
      <form id="article-form" action={action} method="post" data-initial-dirty={dirty ? "true" : "false"}>
        <input type="hidden" name="version" value={version} />
        <input type="hidden" name="_csrf" value={csrf} />
        <div className="composer-intro">
          <label htmlFor="title">Title</label>
          <Input id="title" name="title" defaultValue={values.title} placeholder="Article title" required />
          <label htmlFor="description">Summary</label>
          <Textarea id="description" name="description" defaultValue={values.description} placeholder="A short summary of the article" rows={2} required />
        </div>
        <section id="composer" className="composer-surface" data-mode={hasPreview ? "split" : "write"} aria-label="Article body">
          <div className="composer-top">
            <div className="composer-modes" role="group" aria-label="Writing view">
              <Button type="button" size="sm" variant="ghost" data-editor-mode="write" aria-pressed={!hasPreview} aria-controls="writing-panel" hidden>Write</Button>
              <Button type="button" size="sm" variant="ghost" data-editor-mode="split" aria-pressed={hasPreview} aria-controls="writing-panel preview-panel" hidden>Split</Button>
              <div id="velora-preview-action">
                <Button type="submit" size="sm" variant="outline" name="intent" value="preview" formNoValidate aria-controls="preview-panel">Preview</Button>
              </div>
            </div>
            <div className="composer-tools" role="group" aria-label="Markdown formatting">
              {formatting.map(([key, text, label]) => (
                <Button key={key} type="button" size="sm" variant="ghost" title={label} aria-label={label} data-markdown-format={key} hidden>{text}</Button>
              ))}
            </div>
          </div>
          <div className="composer-columns">
            <div className="writing-panel" id="writing-panel">
              <label className="composer-sr-only" htmlFor="body">Article Markdown</label>
              <Textarea id="body" name="body" defaultValue={values.body} placeholder="Start writing in Markdown" rows={19} required spellCheck={false} />
            </div>
            <section className="composer-preview" id="preview-panel" aria-label="Article preview" hidden={!hasPreview}>
              <h2>Article preview</h2>
              <p id="preview-status" role="status" hidden />
              <article id="preview-content">
                {hasPreview && <>
                  <h3>{values.title}</h3>
                  <p className="preview-summary">{values.description}</p>
                  <div dangerouslySetInnerHTML={{ __html: previewHtml }} />
                </>}
              </article>
            </section>
          </div>
        </section>
        <details className="composer-publishing" open={publishingFields.some(([key]) => !values[key].trim())}>
          <summary>
            <span>Publishing details</span>
            <svg aria-hidden="true" viewBox="0 0 16 16" fill="none"><path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </summary>
          <div className="composer-details">
            {publishingFields.map(([key, label]) => (
              <div key={key}>
                <label htmlFor={key}>{label}</label>
                <Input id={key} type={key === "date" ? "date" : "text"} name={key} defaultValue={values[key]} required />
              </div>
            ))}
          </div>
        </details>
        <footer className="composer-actions">
          <div className="composer-save-state">
            <p id="composer-unsaved" role="status" className="composer-dirty">{dirty ? "Unsaved changes" : ""}</p>
            {version && <p className="composer-publish-note">Publishing uses the last saved draft.</p>}
          </div>
          <div className="composer-action-buttons">
            <Button type="submit" name="intent" value="save">Save draft</Button>
            {version && <Button type="submit" variant="outline" name="intent" value="publish" formNoValidate>Publish saved draft</Button>}
            {isLive && <Button type="submit" variant="ghost" className="unpublish" name="intent" value="unpublish" formNoValidate>Unpublish</Button>}
          </div>
        </footer>
        {version && <details className="composer-delete">
          <summary>Delete article</summary>
          <div className="composer-delete-content">
            <p>Deleting removes this article from the blog and sitemap immediately. Its revision history is retained.</p>
            <label className="composer-confirm-delete">
              <input type="checkbox" name="confirmDelete" value="yes" />
              I understand this removes the article.
            </label>
            <Button type="submit" variant="destructive" name="intent" value="delete" formNoValidate>Confirm deletion</Button>
          </div>
        </details>}
      </form>
    </div>
  );
}
