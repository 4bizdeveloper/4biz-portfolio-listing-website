import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

export function createPrismaClient() {
  const provider = process.env.DATABASE_PROVIDER ?? "sqlite";
  const connectionString = process.env.DATABASE_URL ?? "file:./dev.db";
  if (provider === "sqlite") return new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: connectionString }) });
  if (provider === "postgresql" || provider === "cockroachdb") return new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 5, connectionTimeoutMillis: 5_000 }) });
  if (provider === "mysql") {
    const url = new URL(connectionString);
    return new PrismaClient({ adapter: new PrismaMariaDb({
      host: url.hostname,
      port: Number(url.port || 3306),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: url.pathname.replace(/^\//, ""),
      connectionLimit: 5,
    }) });
  }
  throw new Error("Unsupported DATABASE_PROVIDER: " + provider);
}
