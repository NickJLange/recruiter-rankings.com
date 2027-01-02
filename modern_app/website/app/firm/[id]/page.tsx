import { notFound, permanentRedirect } from 'next/navigation';
import { firmIdForSlug, legacyFirmSlug, publicFirmProfile, rosterContext } from '../../../listings';
import { quarterlyTrend } from '../../../../reviews/trends';
import { resolveAppSession } from '../../../app-auth';
import ProfileView from '../../profile';
import { canonical } from '../../origin';
import { bannerText } from '../../../banners';

export const dynamic = 'force-dynamic';
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return { alternates: { canonical: canonical(`/firm/${encodeURIComponent(id)}`) } };
}

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ submitted?: string; error?: string }> }) {
  const { id } = await params;
  const query = await searchParams;
  // RR-41: /firm/<slug> is the only public address. A pre-RR-41 numeric link
  // redirects permanently to the slug; any other id is not found.
  const internalId = await firmIdForSlug(id);
  if (internalId === null) {
    const slug = await legacyFirmSlug(id);
    if (slug) permanentRedirect(`/firm/${slug}`);
    notFound();
  }
  // The firm profile, its trend, the session and the roster are independent reads;
  // fetch them in one round instead of four in sequence.
  const [profile, trend, user, context] = await Promise.all([
    publicFirmProfile(id),
    quarterlyTrend('firm', internalId),
    resolveAppSession(),
    // RR-30 Profile Context: the firm's listed roster, each recruiter linked with
    // its own published score.
    rosterContext(internalId),
  ]);
  if (!profile) notFound();
  return <>
    {bannerText(query.error) && <div className="banner error">{bannerText(query.error)}</div>}
    {query.submitted === '1' && !query.error && <div className="banner success">Thanks — your review is pending moderation.</div>}
    <ProfileView profile={profile} trend={trend} kind="Firm" url={canonical(`/firm/${id}`)} user={user} submitKey={id} context={context} />
  </>;
}
