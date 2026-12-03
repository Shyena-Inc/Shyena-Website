import { ImageResponse } from "next/og";

import { getPublished } from "../../../../lib/posts";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const post = await getPublished((await context.params).slug);
  if (!post) return new Response(null, { status: 404 });

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width: "100%",
        height: "100%",
        padding: "68px 80px",
        background: "#141b2e",
        color: "#f0f2f7",
        borderTop: "14px solid #86a9ff",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          color: "#b7cbff",
          fontSize: 27,
        }}
      >
        <span>Shyena Technologies</span>
        <span>Security journal</span>
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          height: 350,
          overflow: "hidden",
          maxWidth: 1000,
          fontSize: post.title.length > 90 ? 48 : 62,
          fontWeight: 700,
          lineHeight: 1.12,
        }}
      >
        {post.title}
      </div>
      <div style={{ display: "flex", fontSize: 26, color: "#b7cbff" }}>
        {post.category}
      </div>
    </div>,
    { width: 1200, height: 630, headers: { "Cache-Control": "no-store" } },
  );
}
