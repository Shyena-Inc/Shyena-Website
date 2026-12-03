import type { Metadata } from "next";
import Link from "next/link";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import type { ReactNode } from "react";

import { journalOrigin } from "../../lib/journal-presentation";
import { JournalTheme, JournalThemeToggle } from "../../lib/journal-theme";
import "./globals.css";
import "@shyena/website-analytics/styles.css";

const company = "Shyena Technologies Pvt. Ltd.";
const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  variable: "--font-journal-sans",
});
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-journal-mono",
  weight: "400",
});

export const metadata: Metadata = {
  metadataBase: new URL(journalOrigin),
  title: { default: "Security journal", template: `%s | ${company}` },
  icons: { icon: "/icon.svg" },
};

const siteHome = "/";
const services = "/#services";
const contact = "/contact";
const privacy = "/privacy";

export default function JournalLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plexSans.variable} ${plexMono.variable}`}
    >
      <body>
        <JournalTheme>
          <a href="#main" className="journal-skip">
            Skip to content
          </a>
          <header className="journal-site-header">
            <div className="journal-wrap journal-site-header-inner">
              <a
                href={siteHome}
                className="journal-wordmark"
                aria-label="Shyena Technologies home"
              >
                Shyena
              </a>
              <nav aria-label="Main navigation">
                <a href={services}>Services</a>
                <Link href="/" prefetch={false}>
                  Journal
                </Link>
                <a href={contact}>Contact</a>
              </nav>
              <JournalThemeToggle />
            </div>
          </header>
          {children}
          <footer className="journal-site-footer">
            <div className="journal-wrap">
              <a href={siteHome}>{company}</a>
              <a href={privacy}>Privacy</a>
              <button type="button" data-analytics-preferences>Analytics preferences</button>
            </div>
          </footer>
        </JournalTheme>
      </body>
    </html>
  );
}
