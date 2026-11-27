import type { APIRoute } from 'astro';
import { stanceCounts } from '../../lib/projects';
import { renderSiteCard } from '../../og/render';

export const GET: APIRoute = async () =>
  new Response(await renderSiteCard(stanceCounts()), { headers: { 'content-type': 'image/png' } });
