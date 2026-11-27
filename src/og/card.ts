/**
 * Share cards (og:image) for link previews: their URLs and alt text. Rendering lives in
 * ./render.ts, which only the og endpoints import.
 */
import { createHash } from 'node:crypto';
import { DIMENSION_INFO, STANCE_INFO } from '../lib/labels';
import type { SiteProject } from '../lib/projects';
import { DIMENSIONS } from '../lib/schema';
import { areaStance, STANCES, type Stance } from '../lib/stance';

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

/** Bump when the card design changes, so platforms that cached the old image fetch the new one. */
const DESIGN_VERSION = 1;

export interface Card {
  /** Site-relative URL with a content hash, so a changed card gets a new URL. */
  url: string;
  alt: string;
}

/** Everything a project card shows; also what its URL hash covers. */
export function projectCardInputs(p: SiteProject) {
  return { name: p.name, description: p.description, stance: p.stance, areas: DIMENSIONS.map((d) => areaStance(p.policy[d])) };
}

/** Everything the site card shows; also what its URL hash covers. */
export function siteCardInputs(counts: Record<Stance, number>) {
  const total = STANCES.reduce((n, s) => n + counts[s], 0);
  return { counts, subtitle: `Where ${total} open source projects stand on AI, rated from each project’s own policy.` };
}

function versioned(path: string, inputs: unknown): string {
  const hash = createHash('sha256').update(JSON.stringify([DESIGN_VERSION, inputs])).digest('hex').slice(0, 10);
  return `${path}?v=${hash}`;
}

export function projectCard(p: SiteProject): Card {
  const areas = DIMENSIONS.map((d) => `${DIMENSION_INFO[d].label}: ${STANCE_INFO[areaStance(p.policy[d])].label}`);
  return {
    url: versioned(`/og/projects/${p.slug}.png`, projectCardInputs(p)),
    alt: `${p.name}: ${STANCE_INFO[p.stance].plain}. ${areas.join('. ')}.`,
  };
}

export function siteCard(counts: Record<Stance, number>): Card {
  const parts = STANCES.filter((s) => counts[s]).map((s) => `${counts[s]} ${STANCE_INFO[s].label.toLowerCase()}`);
  return {
    url: versioned('/og/site.png', siteCardInputs(counts)),
    alt: `Are we AI friendly? Open source projects rated by their AI policy: ${parts.join(', ')}.`,
  };
}
