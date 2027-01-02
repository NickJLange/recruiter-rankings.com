import { NextResponse } from 'next/server';
import { legacyRecruiterSlug, publicJson } from '../../../../listings';

// Public JSON mirrors the HTML profile exactly: identity always, aggregates only past the
// five-distinct-approved threshold. Same store function, same rule.
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const profile = await publicJson('recruiter', slug);
  if (!profile) {
    // RR-41: a relative Location, because request.url under `next start` is the
  // server's bind address, not the public host.
  // RR-41: an old 8-hex slug answers 301 to the 128-bit one.
    const current = await legacyRecruiterSlug(slug);
    if (current) return new Response(null, { status: 301, headers: { Location: `/api/recruiter/${current}` } });
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  return NextResponse.json(profile, { headers: { 'Cache-Control': 'no-store' } });
}
