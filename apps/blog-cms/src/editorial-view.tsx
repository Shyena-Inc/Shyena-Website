import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server.edge";

import { ComposerView } from "./composer-view";
import { ArticleRows, editorPath, type ArticleRow } from "./editorial-index";
import { Button } from "./next-forge/button";

export { editorPath };
export const fields = ["title", "slug", "description", "category", "author", "date", "body"] as const;
export type Values = Record<(typeof fields)[number], string>;

function editorialResponse(content: ReactNode, status = 200) {
  const html = renderToStaticMarkup(
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex,nofollow" />
        <title>Shyena Blog CMS</title>
        <link rel="stylesheet" href={`${editorPath}/workspace.css`} />
        <script src={`${editorPath}/editor.js`} defer />
      </head>
      <body>
        <div className="workspace">
          <aside className="workspace-rail">
            <a className="workspace-brand" href={editorPath}>Shyena<span>Blog CMS</span></a>
            <nav aria-label="CMS navigation">
              <a href={editorPath} aria-current="page">Articles</a>
              <a href="/admin/dashboard">CMS dashboard</a>
              <a href="/admin/settings/general">Settings</a>
            </nav>
          </aside>
          <main>{content}</main>
        </div>
      </body>
    </html>,
  );
  return new Response(`<!doctype html>${html}`, { status, headers: {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "private, no-store",
    "X-Robots-Tag": "noindex, nofollow",
  } });
}

export function editorialMessage(message: string, status: number) {
  return editorialResponse(<h1>{message}</h1>, status);
}

export function articleList(rows: ArticleRow[], deleted = false) {
  return editorialResponse(
    <section className="index-page">
      <header className="index-heading">
        <h1>Articles</h1>
        <Button asChild><a href={`${editorPath}/new`}>New article</a></Button>
      </header>
      {deleted && <p className="index-notice" role="status">Article deleted.</p>}
      <div id="editorial-index-root"><ArticleRows rows={rows} empty="No articles yet." /></div>
      <script id="editorial-index-data" type="application/json" dangerouslySetInnerHTML={{
        __html: JSON.stringify(rows).replace(/</g, "\\u003c"),
      }} />
    </section>,
  );
}

export function articleEditor(props: Parameters<typeof ComposerView>[0]) {
  return editorialResponse(<ComposerView {...props} />, props.status);
}
