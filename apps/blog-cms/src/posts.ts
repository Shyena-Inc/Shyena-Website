import type { CollectionConfig } from "@sonicjs-cms/core";

export const posts: CollectionConfig = {
  name: "posts",
  slug: "posts",
  displayName: "Articles",
  description: "Write and publish articles for the Shyena blog.",
  managed: true,
  isActive: true,
  versioning: true,
  cache: { enabled: false },
  listFields: ["title", "category", "status", "date"],
  searchFields: ["title", "body"],
  schema: {
    type: "object",
    properties: {
      title: { type: "string", title: "Title", required: true, maxLength: 150 },
      slug: { type: "slug", title: "URL slug", required: true, maxLength: 100 },
      description: { type: "textarea", title: "Summary", required: true, maxLength: 300 },
      category: { type: "string", title: "Category", required: true, maxLength: 80 },
      author: { type: "string", title: "Author", required: true, maxLength: 120 },
      date: { type: "date", title: "Publication date", required: true },
      body: { type: "markdown", title: "Article body", required: true, maxLength: 200000 },
    },
    required: ["title", "slug", "description", "category", "author", "date", "body"],
  },
};
