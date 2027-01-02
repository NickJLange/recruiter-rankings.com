import { NextResponse } from 'next/server';
import { legacyFirmSlug, publicJson } from '../../../../listings';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await publicJson('firm', id);
  if (profile) return NextResponse.json(profile, { headers: { 'Cache-Control': 'no-store' } });
  // RR-41: a relative Location, because request.url under `next start` is the
  // server's bind address, not the public host.
  // RR-41: a pre-RR-41 numeric id answers 301 to the slug address.
  const slug = await legacyFirmSlug(id);
  if (slug) return new Response(null, { status: 301, headers: { Location: `/api/firm/${slug}` } });
  return NextResponse.json({ error: 'Not found' }, { status: 404 });
}
