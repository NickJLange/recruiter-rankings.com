-- RR-41: recruiter public slugs were 8 hex characters (32 bits), from the legacy
-- seed and from registration, so the whole space could be walked. Every recruiter
-- whose slug is not already a 128-bit slug gets a random one from rr_random_slug()
-- (migration 0009), and its old slug is kept in rr41_recruiter_legacy_slugs so old
-- /recruiter/<slug> links redirect permanently. A legacy slug is never reused as a
-- current one: the lookup table only answers for slugs it recorded here or that
-- the RR-31 fixture records as its handles.
--
-- verify: SELECT to_regclass('public.rr41_recruiter_legacy_slugs') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM recruiters WHERE public_slug !~ '^[0-9a-f]{32}$')

CREATE TABLE IF NOT EXISTS rr41_recruiter_legacy_slugs (
  legacy_slug character varying PRIMARY KEY,
  recruiter_id bigint NOT NULL REFERENCES recruiters(id) ON DELETE CASCADE
);

INSERT INTO rr41_recruiter_legacy_slugs (legacy_slug, recruiter_id)
SELECT public_slug, id FROM recruiters
WHERE public_slug IS NOT NULL AND public_slug !~ '^[0-9a-f]{32}$'
ON CONFLICT DO NOTHING;

UPDATE recruiters SET public_slug = rr_random_slug()
WHERE public_slug IS NOT NULL AND public_slug !~ '^[0-9a-f]{32}$';
