import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownRightIcon, ArrowUpRightIcon } from "lucide-react";

import { BlogAnalytics } from "../../lib/blog-analytics";
import {
  formatPublicationDate,
  journalOrigin as origin,
  readingMinutes,
} from "../../lib/journal-presentation";
import { listPublished, type BlogPost } from "../../lib/posts";

export const dynamic = "force-dynamic";

const title = "Cybersecurity insights";
const description =
  "Practical notes on hardware, connected devices, and operational technology security.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: new URL("/blog", origin) },
  openGraph: {
    title,
    description,
    url: new URL("/blog", origin),
    type: "website",
    images: ["/opengraph-image"],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/opengraph-image"],
  },
};

function PostDetails({ post }: { post: BlogPost }) {
  return (
    <div className="journal-details">
      <span className="journal-badge">{post.category}</span>
      <time dateTime={post.date}>{formatPublicationDate(post.date)}</time>
      <span>{readingMinutes(post.body)} min read</span>
    </div>
  );
}

export default async function JournalPage() {
  const [featured, ...archive] = await listPublished();

  return (
    <main id="main" tabIndex={-1} className="journal-wrap">
      <BlogAnalytics path="/blog" />
      <header className="journal-intro">
        <div>
          <h1>Security journal</h1>
        </div>
        <p>{description}</p>
      </header>

      {featured ? (
        <>
          <section aria-labelledby="latest-heading" className="journal-feature">
            <div className="journal-feature-label">
              <h2 id="latest-heading" className="journal-kicker">
                Latest article
              </h2>
              <ArrowDownRightIcon aria-hidden="true" />
            </div>
            <article>
              <PostDetails post={featured} />
              <h3>
                <Link href={`/${featured.slug}`} prefetch={false}>
                  {featured.title}
                </Link>
              </h3>
              <p>{featured.description}</p>
            </article>
          </section>
          {archive.length > 0 && (
            <section
              aria-labelledby="archive-heading"
              className="journal-archive"
            >
              <h2 id="archive-heading">Article archive</h2>
              <ul>
                {archive.map((post) => (
                  <li key={post.slug}>
                    <article>
                      <PostDetails post={post} />
                      <h3>
                        <Link href={`/${post.slug}`} prefetch={false}>
                          {post.title}
                          <ArrowUpRightIcon aria-hidden="true" />
                        </Link>
                      </h3>
                      <p>{post.description}</p>
                    </article>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      ) : (
        <p className="journal-empty">No articles have been published yet.</p>
      )}
    </main>
  );
}
