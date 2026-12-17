# ADEK Studio Academy LMS setup

## Architecture

- Existing marketing website remains on the current production branch and Netlify site.
- LMS work is isolated on `feature/lms-foundation`.
- Supabase provides authentication, database, row-level security and course data.
- Cloudflare Workers will host a separate LMS preview deployment. The existing marketing website remains on Netlify.

## Cloudflare Workers preview

The TanStack Start app uses SSR, so deploy it as a Cloudflare Worker rather than a static Pages site. The development branch uses `@cloudflare/vite-plugin` and Wrangler; the Netlify adapter is removed from this branch only. The production `main` branch and existing Netlify deployment are not changed.

After connecting the GitHub repository in Cloudflare Workers Builds, select `feature/lms-foundation` as the production branch for this separate preview Worker. Set the build command to `npm run build` and deploy command to `npx wrangler deploy`. Add the two Supabase browser environment variables below to the Workers Builds build environment so Vite can embed them during the build. These are public browser configuration values, not server secrets. Do not configure a custom domain until the LMS is approved.

## Supabase project configuration

Project URL and publishable key were supplied by the project owner and should be entered as environment variables in the preview host. Do not commit live credentials to Git.

Required browser environment variables:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

For this Vite app, add them in the Cloudflare Workers Builds settings as build environment variables (not only as runtime Worker variables), then trigger a new deployment after changing them.

The publishable key is intended for browser use. Never use a Supabase secret key or legacy `service_role` key in client-side code, source control, or a `VITE_` variable.

## Apply the database foundation

1. Open the Supabase dashboard for the academy project.
2. Open SQL Editor and create a new query.
3. Copy the complete SQL from `supabase/migrations/202612170001_initial_lms_schema.sql`.
4. Run it once and confirm it completes without errors.
5. Once the course list is approved, run the separate course-seed migration described below. Do not manually add course records that duplicate the seed.

The migration creates profiles, student/admin roles, courses, modules, lessons, enrolments and lesson progress. It enables row-level security. A new authenticated account receives a student profile and student role automatically.

## Grant the first administrator

After the owner has registered their own account through the LMS, verify the account's UUID in Supabase Authentication > Users. Then run this SQL in the SQL Editor, replacing the placeholder with that exact UUID:

```sql
insert into public.user_roles (user_id, role)
values ('REPLACE-WITH-VERIFIED-USER-UUID', 'admin')
on conflict (user_id) do update set role = excluded.role;
```

Do not expose admin role assignment in the public registration form. Only a trusted administrator should run this SQL.

## Current implementation boundary

This migration is the database foundation only. It does not claim that registration, login, payments, course delivery or admin screens are already live. Those application features must be implemented and tested against this schema before any production release.


## LMS portal and course catalogue

The first LMS interface is available at `/lms` on the development branch. It supports student account creation/sign-in, course enrolment requests, and an admin enrolment queue. Admins can activate enrolments, mark payments as paid after independently verifying the transaction, and create manual enrolments using a student's Supabase Auth user UUID.

After the initial schema migration, run `supabase/migrations/202612170002_seed_lms_courses.sql` in the Supabase SQL Editor to publish the current academy course catalogue. This is a separate migration; do not rerun the initial schema migration.

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in the LMS preview environment. The portal uses only the publishable key in the browser. Never expose a service-role/secret key.

The current portal is an initial enrolment and administration slice. Lesson authoring, lesson playback/resources, and student lesson-progress screens remain subsequent implementation work.
