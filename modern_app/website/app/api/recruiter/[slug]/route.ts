import { NextResponse } from 'next/server';
import { legacyRecruiterSlug, publicJson } from '../../../../listings';

// Public JSON mirrors the HTML profile exactly: identity always, aggregates only past the
// five-distinct-approved threshold. Same store function, same rule.
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const profile = await publicJson('recruiter', slug);
  if (!profile) {
    // RR-41: an old 8-hex slug answers 301 to the 128-bit one.
    const current = await legacyRecruiterSlug(slug);
    if (current) return NextResponse.redirect(new URL(`/api/recruiter/${current}`, request.url), 301);
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  return NextResponse.json(profile, { headers: { 'Cache-Control': 'no-store' } });
}
