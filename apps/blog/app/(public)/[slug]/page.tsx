import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRightIcon, ChevronDownIcon, ChevronRightIcon } from "lucide-react";
import { notFound } from "next/navigation";
import { cache } from "react";

import { BlogAnalytics } from "../../../lib/blog-analytics";
import {
  formatPublicationDate,
  journalOrigin as origin,
  readingMinutes,
} from "../../../lib/journal-presentation";
import { headings, Markdown } from "../../../lib/markdown";
import { getPublished, listPublished } from "../../../lib/posts";

export const dynamic = "force-dynamic";

const company = "Shyena Technologies Pvt. Ltd.";
const articleUrl = (slug: string) => new URL(`/blog/${slug}`, origin).href;
const readPost = cache(getPublished);
const relatedServices: Record<string, { anchor: string; name: string }> = {
  "hardware-vapt-review": {
    anchor: "service-hardware-vapt",
    name: "Hardware VAPT",
  },
  "iot-device-security-review": {
    anchor: "service-iot-security",
    name: "IoT security testing",
  },
  "ot-security-assessment-scope": {
    anchor: "service-ot-ics",
    name: "OT / ICS assessment",
  },
};

type ArticleProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({
  params,
}: ArticleProps): Promise<Metadata> {
  const post = await readPost((await params).slug);
  if (!post)
    return {
      title: "Article not found",
      robots: { index: false, follow: false },
    };

  const { title, description, date, author, slug } = post;
  const url = articleUrl(slug);
  const images = [
    { url: `${url}/social-card`, width: 1200, height: 630, alt: title },
  ];
  return {
    title,
    description,
    alternates: { canonical: url },
    authors: [{ name: author }],
    openGraph: {
      type: "article",
      title,
      description,
      url,
      publishedTime: date,
      authors: [author],
      images,
    },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export default async function JournalArticle({ params }: ArticleProps) {
  const post = await readPost((await params).slug);
  if (!post) notFound();

  const url = articleUrl(post.slug);
  const related = (await listPublished())
    .filter(({ slug }) => slug !== post.slug)
    .sort(
      (a, b) =>
        Number(b.category === post.category) -
        Number(a.category === post.category),
    )
    .slice(0, 2);
  const service = relatedServices[post.slug];
  const sections = headings(post.body);
  const organization = { "@type": "Organization", name: company, url: origin };
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: post.title,
        description: post.description,
        mainEntityOfPage: url,
        image: `${url}/social-card`,
        datePublished: post.date,
        author:
          post.author === company
            ? organization
            : { "@type": "Person", name: post.author },
        publisher: organization,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: origin },
          {
            "@type": "ListItem",
            position: 2,
            name: "Security journal",
            item: new URL("/blog", origin).href,
          },
          { "@type": "ListItem", position: 3, name: post.title, item: url },
        ],
      },
    ],
  };

  return (
    <main id="main" tabIndex={-1} className="journal-wrap journal-reading">
      <BlogAnalytics path={`/blog/${post.slug}`} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <nav aria-label="Breadcrumb" className="journal-breadcrumb">
        <Link href="/" prefetch={false}>
          Security journal
        </Link>
        <ChevronRightIcon aria-hidden="true" />
        <span aria-current="page">{post.title}</span>
      </nav>

      <article>
        <header className="journal-article-header">
          <div className="journal-article-title">
            <span className="journal-badge">{post.category}</span>
            <h1>{post.title}</h1>
            <p>{post.description}</p>
          </div>
          <dl className="journal-article-byline">
            <div>
              <dt>Written by</dt>
              <dd>{post.author}</dd>
            </div>
            <div>
              <dt>Published</dt>
              <dd>
                <time dateTime={post.date}>{formatPublicationDate(post.date)}</time>
              </dd>
            </div>
            <div>
              <dt>Reading time</dt>
              <dd>{readingMinutes(post.body)} min</dd>
            </div>
          </dl>
        </header>

        <div className="journal-article-grid">
          {sections.length > 1 && (
            <aside className="journal-toc">
              <details open>
                <summary>
                  In this article
                  <ChevronDownIcon aria-hidden="true" />
                </summary>
                <nav aria-label="Article sections">
                  <ul>
                    {sections.map(({ id, title: heading, depth }) => (
                      <li
                        key={id}
                        className={depth === 3 ? "journal-toc-nested" : undefined}
                      >
                        <a href={`#${id}`}>{heading}</a>
                      </li>
                    ))}
                  </ul>
                </nav>
              </details>
            </aside>
          )}
          <div className="journal-article-content">
            <Markdown source={post.body} />
            {service && (
              <footer className="journal-service">
                <a href={`/#${service.anchor}`}>
                  Explore Shyenaâ€™s {service.name} service{" "}
                  <ArrowUpRightIcon aria-hidden="true" />
                </a>
              </footer>
            )}
          </div>
        </div>
      </article>

      {related.length > 0 && (
        <section className="journal-related" aria-labelledby="related-heading">
          <h2 id="related-heading">More from the journal</h2>
          <ul>
            {related.map((item) => (
              <li key={item.slug}>
                <article>
                  <div className="journal-details">
                    <span className="journal-kicker">{item.category}</span>
                    <span>{readingMinutes(item.body)} min read</span>
                  </div>
                  <h3>
                    <Link href={`/${item.slug}`} prefetch={false}>
                      {item.title}
                      <ArrowUpRightIcon aria-hidden="true" />
                    </Link>
                  </h3>
                  <p>{item.description}</p>
                </article>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
