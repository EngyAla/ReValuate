import 'dotenv/config';
import { defineConfig } from 'prisma/config';

/**
 * Prisma 7 configuration.
 *
 * The datasource URL is only declared when DATABASE_URL is present so that
 * commands which do not need a database (e.g. `prisma generate`,
 * `prisma migrate diff` on a schema) keep working in CI and on fresh clones.
 * Migration and introspection commands require it to be set.
 */
const datasourceUrl = process.env.DATABASE_URL;
const shadowDatabaseUrl = process.env.SHADOW_DATABASE_URL;

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  ...(datasourceUrl
    ? {
        datasource: {
          url: datasourceUrl,
          ...(shadowDatabaseUrl ? { shadowDatabaseUrl } : {}),
        },
      }
    : {}),
});
