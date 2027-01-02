import pool from '@/lib/db';
import { assertTestDatabaseUrl, guardDestructiveSetup, type TestExecutor } from './db-guard';
import { invalidatePublicAggregates } from '../../reviews/reviews';

// First line of defense, at import time: the URL must name a *_test database.
// guardDestructiveSetup (same module) adds the server-side name and marker
// checks that every destructive setup runs before touching anything.
assertTestDatabaseUrl(process.env.DATABASE_URL);

// Truncate the legacy tables. Always gated: a probe pool pointed at a database
// without the test marker refuses before a single row goes away.
export async function resetDb(executor: TestExecutor = pool) {
  await guardDestructiveSetup(executor);
  await executor.query(
    `TRUNCATE takedown_requests, review_metrics, experiences, interactions, recruiters, companies, users
     RESTART IDENTITY CASCADE`
  );
  // The store memoizes the public aggregates; a test must never inherit the previous
  // test's numbers, because reseeded rows with the same ids carry different data.
  invalidatePublicAggregates();
}

export async function insertCompany(name: string): Promise<number> {
  const r = await pool.query(
    `INSERT INTO companies (name, created_at, updated_at) VALUES ($1, now(), now()) RETURNING id`,
    [name]
  );
  return Number(r.rows[0].id);
}

// RR-41: the current slug behind a legacy recruiter handle (the RR-31 fixture's and
// the snapshot's 8-hex slugs), read from the one table every surface redirects by.
export async function recruiterSlug(legacy: string): Promise<string> {
  const r = await pool.query(`SELECT r.public_slug FROM rr41_recruiter_legacy_slugs l
    JOIN recruiters r ON r.id = l.recruiter_id WHERE l.legacy_slug = $1`, [legacy]);
  if (!r.rows[0]) throw new Error(`no recruiter for legacy slug ${legacy}`);
  return String(r.rows[0].public_slug);
}

// RR-41: the public slug a firm is addressed by on every public surface.
export async function companySlug(id: number): Promise<string> {
  const r = await pool.query('SELECT public_slug FROM companies WHERE id = $1', [id]);
  return String(r.rows[0].public_slug);
}

export async function insertRecruiter(
  attrs: { name: string; slug: string; companyId?: number; region?: string }
): Promise<number> {
  const r = await pool.query(
    `INSERT INTO recruiters (name, public_slug, company_id, region, created_at, updated_at)
     VALUES ($1, $2, $3, $4, now(), now()) RETURNING id`,
    [attrs.name, attrs.slug, attrs.companyId ?? null, attrs.region ?? null]
  );
  return Number(r.rows[0].id);
}

let userCounter = 0;

export async function insertExperience(
  recruiterId: number,
  attrs: { rating: number; status?: string; metrics?: Record<string, number> }
): Promise<void> {
  userCounter += 1;
  const user = await pool.query(
    `INSERT INTO users (email_hmac, created_at, updated_at) VALUES ($1, now(), now()) RETURNING id`,
    [`test-hmac-${process.pid}-${userCounter}`]
  );
  const interaction = await pool.query(
    `INSERT INTO interactions (recruiter_id, target_id, occurred_at, created_at, updated_at)
     VALUES ($1, $2, now(), now(), now()) RETURNING id`,
    [recruiterId, user.rows[0].id]
  );
  const experience = await pool.query(
    `INSERT INTO experiences (interaction_id, rating, status, created_at, updated_at)
     VALUES ($1, $2, $3, now(), now()) RETURNING id`,
    [interaction.rows[0].id, attrs.rating, attrs.status ?? 'approved']
  );
  for (const [dimension, score] of Object.entries(attrs.metrics ?? {})) {
    await pool.query(
      `INSERT INTO review_metrics (experience_id, dimension, score, created_at, updated_at)
       VALUES ($1, $2, $3, now(), now())`,
      [experience.rows[0].id, dimension, score]
    );
  }
}

export { pool };
