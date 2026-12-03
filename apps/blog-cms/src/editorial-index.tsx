import { useState } from "react";

import { AnimatedTabs } from "../../../src/components/velora/animated-tabs";
import { Badge } from "./next-forge/badge";
import { Input } from "./next-forge/input";

export const editorPath = "/admin/blog";

export type ArticleRow = {
  root_id: string;
  title: string;
  description: string | null;
  category: string | null;
  date: string | null;
  is_published: number;
};

export function PublicationStatus({ live }: { live: boolean }) {
  return (
    <Badge variant={live ? "secondary" : "outline"} className={live ? "live" : "draft"}>
      <span className="status-dot" aria-hidden="true" />
      {live ? "Published" : "Draft"}
    </Badge>
  );
}

const dateLabel = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

export function ArticleRows({ rows, empty }: { rows: ArticleRow[]; empty: string }) {
  if (!rows.length) return <p className="index-empty" role="status">{empty}</p>;
  return (
    <ul className="article-index" aria-label="Articles">
      {rows.map((row) => {
        const href = `${editorPath}/${encodeURIComponent(row.root_id)}`;
        const title = row.title || "Untitled article";
        const date = row.date && /^\d{4}-\d{2}-\d{2}$/.test(row.date) ? new Date(row.date) : null;
        return (
          <li className="article-entry" key={row.root_id}>
            <div className="article-copy">
              <div className="article-context">
                {row.category && <span>{row.category}</span>}
                {date && !Number.isNaN(date.getTime()) && <time dateTime={row.date ?? undefined}>{dateLabel.format(date)}</time>}
              </div>
              <h2><a href={href}>{title}</a></h2>
              {row.description && <p>{row.description}</p>}
            </div>
            <div className="article-actions">
              <PublicationStatus live={Boolean(row.is_published)} />
              <a className="entry-edit" href={href} aria-label={`Edit ${title}`}>Edit <span aria-hidden="true">→</span></a>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function EditorialIndex({ rows }: { rows: ArticleRow[] }) {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const draft = rows.filter((row) => !row.is_published);
  const published = rows.filter((row) => row.is_published);
  const groups = [
    { title: "All", value: "all", rows },
    { title: "Drafts", value: "draft", rows: draft },
    { title: "Published", value: "published", rows: published },
  ];
  return (
    <div className="editorial-index">
      <div className="index-search">
        <label htmlFor="article-search">Search articles</label>
        <Input id="article-search" type="search" placeholder="Search by title" autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)} />
      </div>
      <AnimatedTabs
        className="index-tabs"
        aria-label="Filter by publication status"
        listClassName="index-tab-list"
        panelClassName="index-panel"
        peek={0}
        tabs={groups.map((group) => ({
          value: group.value,
          title: <>{group.title} <span className="tab-count">{group.rows.length}</span></>,
          content: <ArticleRows rows={group.rows.filter((row) => row.title.toLowerCase().includes(needle))} empty={needle ? "No articles match this search." : group.value === "all" ? "No articles yet." : `No ${group.title.toLowerCase()} yet.`} />,
        }))}
      />
    </div>
  );
}
