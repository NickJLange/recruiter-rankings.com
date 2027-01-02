-- RR-41: firm pages were keyed by companies.id, a sequential integer, so /firm/1,
-- /firm/2, ... enumerated every firm and the JSON API and sitemap leaked creation
-- order. Firms now get a random 128-bit public slug (32 hex characters) and every
-- public surface uses it. rr_random_slug() takes only the fully random nibbles of
-- two gen_random_uuid() values (a CSPRNG, built into PostgreSQL 13+): 30 from the
-- first and 2 from the second, skipping the fixed version and variant nibbles.
--
-- rr41_firm_legacy_ids records the ids that were public before this migration, so
-- old /firm/<id> links keep redirecting to the slug; firms created afterwards are
-- never reachable by id, which keeps the redirect from re-opening enumeration.
--
-- verify: SELECT (SELECT count(*) FROM information_schema.columns WHERE table_name = 'companies' AND column_name = 'public_slug') = 1 AND to_regclass('public.rr41_firm_legacy_ids') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM companies WHERE public_slug IS NULL OR public_slug !~ '^[0-9a-f]{32}$')

CREATE OR REPLACE FUNCTION public.rr_random_slug() RETURNS text LANGUAGE sql VOLATILE AS $$
  SELECT substr(a, 1, 12) || substr(a, 14, 3) || substr(a, 18, 15) || substr(b, 1, 2)
  FROM (SELECT replace(gen_random_uuid()::text, '-', '') AS a, replace(gen_random_uuid()::text, '-', '') AS b) u
$$;

ALTER TABLE companies ADD COLUMN IF NOT EXISTS public_slug character varying;
UPDATE companies SET public_slug = rr_random_slug() WHERE public_slug IS NULL;
ALTER TABLE companies ALTER COLUMN public_slug SET DEFAULT rr_random_slug();
ALTER TABLE companies ALTER COLUMN public_slug SET NOT NULL;
ALTER TABLE companies DROP CONSTRAINT IF EXISTS companies_public_slug_format;
ALTER TABLE companies ADD CONSTRAINT companies_public_slug_format CHECK (public_slug ~ '^[0-9a-f]{32}$');
CREATE UNIQUE INDEX IF NOT EXISTS companies_public_slug_idx ON companies (public_slug);

CREATE TABLE IF NOT EXISTS rr41_firm_legacy_ids (
  company_id bigint PRIMARY KEY REFERENCES companies(id) ON DELETE CASCADE
);
INSERT INTO rr41_firm_legacy_ids (company_id) SELECT id FROM companies ON CONFLICT DO NOTHING;
