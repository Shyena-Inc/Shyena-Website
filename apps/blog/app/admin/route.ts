export function GET(): Response {
  const admin = process.env.NEXT_PUBLIC_BLOG_CMS_ADMIN_URL;
  const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };
  if (!admin) return new Response("The editorial workspace is unavailable.", { status: 404, headers });
  return new Response(null, { status: 302, headers: { ...headers, Location: new URL(admin).href } });
}
