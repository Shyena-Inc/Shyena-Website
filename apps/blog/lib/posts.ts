import { getCloudflareContext } from "@opennextjs/cloudflare";

export type BlogPost = {
  slug: string;
  title: string;
  description: string;
  category: string;
  author: string;
  date: string;
  body: string;
  version: number;
};

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function read(path: string): Promise<Response> {
  const { env } = getCloudflareContext();
  const cms = (env as { BLOG_CMS?: { fetch(url: string): Promise<Response> } }).BLOG_CMS;
  if (!cms) throw new Error("The blog CMS service binding is unavailable.");
  const response = await cms.fetch(`https://blog-cms.internal/published-posts${path}`);
  if (!response.ok && response.status !== 404) {
    throw new Error(`The blog CMS returned HTTP ${response.status}.`);
  }
  return response;
}

export async function listPublished(): Promise<BlogPost[]> {
  const response = await read("");
  if (!response.ok) throw new Error("The published blog feed is missing.");
  const { posts } = (await response.json()) as { posts: BlogPost[] };
  return posts;
}

export async function getPublished(slug: string): Promise<BlogPost | null> {
  if (!slugPattern.test(slug)) return null;
  const response = await read(`/${slug}`);
  if (response.status === 404) return null;
  const { post } = (await response.json()) as { post: BlogPost };
  return post;
}
