# Shyena blog CMS

This Worker uses the open-source SonicJS login, roles, and versioned document service. It uses D1 alone. Set up access through Cloudflare Zero Trust before connecting the public site. The published read endpoints use the service binding, and the management UI uses the protected CMS hostname.

## Local setup

From `apps/blog-cms`, apply the local migrations with `pnpm db:local`. Copy `.env.example` to the ignored `.dev.vars` file and generate two independent values of at least 32 characters for `JWT_SECRET` and `BETTER_AUTH_SECRET`.

Start the Worker with `pnpm dev` and open [the local CMS sign-in](http://127.0.0.1:8787/auth/login) to register SonicJS document types. Supply the local editor address and a strong test password through `BLOG_ADMIN_EMAIL` and `BLOG_ADMIN_PASSWORD` in the process environment. Run `pnpm admin:local`, then clear those variables. For disposable local accounts only, `pnpm admin:local --local-test` accepts test passwords of at least eight characters. After signing in, open the [article editor](http://127.0.0.1:8787/admin/blog).

Generate migration SQL by writing the output of `node scripts/seed-sql.mjs` to an ignored temporary file with UTF-8 encoding. Apply it with `pnpm exec wrangler d1 execute DB --local --file <file>`. The import keeps existing revisions and includes only the published legacy articles. Have the public blog use the same local database through its configured CMS connection.

## Article workspace

The CMS build bundles the repository's Velora Animated Tabs and Stateful Button locally. Use the CMS package scripts so Wrangler rebuilds these assets. From an article, open Delete article and confirm removal. This removes the article from the public blog and sitemap and retains its stored revision history.

## Cloudflare Free deployment

1. Create or select a D1 database on the Cloudflare Free plan. Replace the all-zero local D1 UUID in `wrangler.jsonc` with the database ID when preparing a deployed configuration. Run `pnpm db:remote` against that database. Keep production, preview, and local databases separate.
2. Attach a dedicated CMS hostname to the Worker. Protect the whole hostname with Cloudflare Access and allow only enrolled editors. Set `BLOG_CMS_ORIGIN` and `BETTER_AUTH_URL` to its canonical HTTPS origin, `BLOG_ACCESS_TEAM_DOMAIN` to the HTTPS team domain, and `BLOG_ACCESS_AUDIENCE` to the application audience. Provision `JWT_SECRET` and `BETTER_AUTH_SECRET` as separate secrets and keep `BLOG_CMS_LOCAL_ACCESS` out of deployment configuration. The access-policy email must match the CMS account.
3. Load the CMS sign-in once through Access to let SonicJS seed its initial document types and roles. For initial production accounts, set the approved email and temporary password in `BLOG_ADMIN_EMAIL` and `BLOG_ADMIN_PASSWORD`. Run `node scripts/create-local-admin.mjs --emit-sql` and send its output to an untracked temporary file with restricted permissions. Review the SQL and apply it to the intended D1 database with `pnpm exec wrangler d1 execute DB --remote --file <file>`. Delete the file and clear the environment variables afterward. Have the editor sign in and verify the assigned account.
4. Import the three legacy articles with the seed command and `--remote`. Attach the public blog Worker’s CMS service binding. Verify that the editor refuses a request without Access and that public article and sitemap changes follow publishing without a deployment.

The preview uses a separate Markdown renderer from the public blog. It displays common headings, emphasis, code, tables, and links, and escapes raw HTML. The editor verifies the saved draft and publication revision before writes. Use the public article after publishing to check typography and layout. Keep the Worker bundle below the Free upload limit and confirm request, CPU, and D1 usage in the Cloudflare dashboard before rollout.

Official references include [SonicJS authentication](https://sonicjs.com/authentication), [D1 setup](https://sonicjs.com/database), and [Cloudflare Access token verification](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/).
