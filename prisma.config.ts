import "dotenv/config";
import { defineConfig, env } from "prisma/config";

const provider = process.env.DATABASE_PROVIDER ?? "sqlite";
const providers = ["sqlite", "postgresql", "mysql", "cockroachdb"] as const;
if (!providers.includes(provider as (typeof providers)[number])) throw new Error("DATABASE_PROVIDER must be sqlite, postgresql, mysql, or cockroachdb.");
const schema = provider === "sqlite" ? "prisma/schema.prisma" : "prisma/schema." + provider + ".prisma";

export default defineConfig({
  schema,
  migrations: { path: "prisma/migrations/" + provider, seed: "tsx prisma/seed.ts" },
  datasource: { url: env("DATABASE_URL") },
});
