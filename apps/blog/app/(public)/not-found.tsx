import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" tabIndex={-1} className="journal-wrap journal-empty">
      <h1>Article not found</h1>
      <p>This article may have been moved or withdrawn.</p>
      <Link href="/" prefetch={false}>
        Browse the security journal
      </Link>
    </main>
  );
}
