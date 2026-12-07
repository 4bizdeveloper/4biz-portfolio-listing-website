# Neighbourhood business directory

A Next.js App Router directory and portfolio builder for independent businesses. It includes searchable local profiles, customer enquiries, moderated reviews, OTP sign-in, subscription plans, Google OAuth, and an admin review workspace.

## Requirements

- Node.js 20.9 or newer
- npm

## Local setup

The repository includes a local `.env` for development. The seeded accounts are:

- Super admin: `admin@example.com` / `Admin!ChangeMe123`
- Sample customer: `owner@example.com` / `Owner!ChangeMe123`

Development OTP codes are printed in the terminal because no paid delivery service is required locally. Replace every credential and `AUTH_SECRET` before deploying. Configure SMTP for email delivery. SMS delivery needs a provider-specific integration before enabling phone OTP in production.

```sh
npm install
npm run db:push
npm run db:seed
npm run dev
```

Open `http://localhost:3000`. For a production build, run `npm run build` and then `npm start`.

## Database and Prisma 7

The default local database is SQLite. Prisma ORM 7 requires a literal connector in each schema file; `provider = env("DATABASE_PROVIDER")` is not valid Prisma schema syntax. `prisma.config.ts` selects a matching schema and migration folder using `DATABASE_PROVIDER`, and the shared client factory selects its driver adapter. Set `DATABASE_PROVIDER` and `DATABASE_URL` together to use `sqlite`, `postgresql`, `mysql`, or `cockroachdb`. The schema fields use portable Prisma scalar types and string-backed roles/statuses. Run `npm run db:push`, `npm run db:seed`, and `npm run build` after switching providers.

For Vercel, set `DATABASE_PROVIDER=postgresql` and point `DATABASE_URL` to a managed PostgreSQL database. The local SQLite file is for development only; serverless storage is ephemeral.

## Billing

Configure a Stripe test key and webhook secret to enable test checkout. Stripe subscription events activate paid access after signature verification. With no Stripe keys, local development uses a preview-only plan switch; production refuses checkout.

## Environment

See `.env.example` for the required application, database, OAuth, email, SMS, and Stripe variables. `.env` is ignored by git.
