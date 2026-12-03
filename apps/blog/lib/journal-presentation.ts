export const journalOrigin =
  process.env.NEXT_PUBLIC_BLOG_ORIGIN ?? "https://shyenasec.com";

export function formatPublicationDate(date: string) {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(date));
}

export function readingMinutes(body: string) {
  return Math.max(1, Math.ceil(body.trim().split(/\s+/).length / 220));
}
