# Shyena blog and editorial workspace

Cloudflare Pages serves the website. The blog Worker at `/blog` reads published articles from the SonicJS CMS Worker through a Cloudflare service binding. SonicJS stores drafts, revisions, and published articles in D1. Editors can publish content from the CMS without deploying either Worker.

## Local development

Install the workspace with `pnpm install --frozen-lockfile`. Use Node 24 or later. Run `pnpm dev` at the repository root to view the Pages fallback. Use the CMS README in `apps/blog-cms` to initialize a local D1 database, provision the local editor, and import the three existing articles.

Start the CMS Worker and run `pnpm --filter shyena-blog dev --port 3001`. The blog is at `http://localhost:3001/blog`. Wrangler's local service registry needs both workers to use the configured name `shyena-blog-cms`. To preview the built blog Worker, use `pnpm --filter shyena-blog build:worker` and `pnpm --filter shyena-blog preview` while the local CMS is running. On Windows use WSL or a Linux runner for the OpenNext build if the adapter cannot create its build links.

## First rollout

1. Use Wrangler dry runs to verify both Worker uploads fit the 64 MiB uncompressed size limit. On staging, check request CPU against the Workers Free 10 ms limit, especially for cold requests and CMS publishing. Use only free Workers, D1, and Access quotas. Stop if Cloudflare requires an upgrade.
2. Create staging and production D1 databases and apply the CMS migrations. Configure independent secrets and an explicit editor allowlist through a Cloudflare Access app on the CMS hostname. Protect the entire CMS hostname, including API, admin and bootstrap routes. Keep the CMS Worker off the public `workers.dev` and preview hostnames.
3. Deploy the CMS first with a CMS-only hostname and provision the first editor through the Access-protected setup. Import the three existing Markdown articles. Set the blog Worker's `BLOG_CMS` service binding to the corresponding CMS environment. Set `NEXT_PUBLIC_BLOG_ORIGIN` and `NEXT_PUBLIC_BLOG_CMS_ADMIN_URL` at build time. The latter is the protected CMS admin URL to which `/blog/admin` redirects.
4. On staging verify the index, three existing URLs, sitemap, assets and social cards. Confirm editor sign-in, drafts, publication, updates, and unpublishing. A draft save must preserve the current public version. Verify publishing updates the article and sitemap without a rebuild.
5. Attach the blog Worker to the apex's blog routes only. Use exact `shyenasec.com/blog` and subtree `shyenasec.com/blog/*` routes, and verify both matches in the account UI. Keep the existing Pages origin active. On Pages set `NEXT_PUBLIC_BLOG_WORKER_ENABLED=true` and redeploy once to advertise `/blog/sitemap.xml` and remove blog articles from the Pages sitemap.
6. Configure analytics separately on the blog Worker build. The blog and Cloudflare Pages share the visitor's consent preference on the production origin. Follow the [analytics release guide](website-analytics.md) before enabling the production container.

## Rollback

Before accepting new CMS posts, remove the blog routes and disable the Pages feature setting to restore the original static blog. After CMS publishing begins, roll back the Worker version or fix its routing while retaining D1. The Pages fallback contains the original articles only. Never reset the production database as part of a rollback.
