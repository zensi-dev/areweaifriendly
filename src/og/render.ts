/**
 * Renders share cards at build time: Satori lays the card out as SVG, resvg turns it into a PNG,
 * so hosting stays static files only. URLs and alt text are in ./card.ts.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';
import { FACE_EYES, FACE_FEATURES } from '../lib/faces';
import { DIMENSION_INFO, STANCE_INFO } from '../lib/labels';
import type { SiteProject } from '../lib/projects';
import { DIMENSIONS } from '../lib/schema';
import { STANCES, type Stance } from '../lib/stance';
import { SITE_URL } from '../site.config';
import { CARD_HEIGHT, CARD_WIDTH, projectCardInputs, siteCardInputs } from './card';

/** Light-mode colours from src/styles/global.css; share previews have no dark mode. */
const COLOR = { paper: '#ffffff', ink: '#1f2328', muted: '#59636e', line: '#e4e8ec', face: '#1f2328' };
const MOOD: Record<Stance, string> = {
  friendly: '#f4c543',
  'mostly-friendly': '#8cc5c9',
  unfriendly: '#e46a64',
  unknown: '#cdd0d9',
};

/** Minimal element builder in the shape Satori expects, so no JSX or React is needed. */
type Node = { type: string; props: Record<string, unknown> } | string;
function el(type: string, style: Record<string, unknown>, ...children: Node[]): Node {
  return { type, props: { style: { display: 'flex', ...style }, children } };
}

function faceDataUri(stance: Stance, strokeWidth: number): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${COLOR.face}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${FACE_EYES.replaceAll('currentColor', COLOR.face)}${FACE_FEATURES[stance]}</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

/** Mood tile with a face, in the proportions of MoodTile.astro. */
function tile(stance: Stance, size: number): Node {
  const face = Math.round(size * 0.72);
  return el(
    'div',
    { width: size, height: size, borderRadius: size * 0.22, background: MOOD[stance], alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
    { type: 'img', props: { src: faceDataUri(stance, size >= 100 ? 1.6 : 2), width: face, height: face } },
  );
}

/** Small tile with a two-line label, for areas and stance counts. */
function chip(stance: Stance, top: string, bottom: string): Node {
  return el(
    'div',
    { alignItems: 'center', gap: 18 },
    tile(stance, 64),
    el(
      'div',
      { flexDirection: 'column' },
      el('div', { fontFamily: 'Linear', fontSize: 24, color: COLOR.muted, whiteSpace: 'nowrap' }, top),
      el('div', { fontFamily: 'Casual', fontSize: 30, color: COLOR.ink, whiteSpace: 'nowrap' }, bottom),
    ),
  );
}

/** Top line: logo tile and site name (left out where the card's headline is the site name), domain on the right. */
function brand(withName: boolean): Node {
  return el(
    'div',
    { alignItems: 'center', justifyContent: 'space-between', width: '100%' },
    el('div', { alignItems: 'center', gap: 14 }, tile('friendly', 44), ...(withName ? [el('div', { fontFamily: 'Casual', fontSize: 30 }, 'Are we AI friendly?')] : [])),
    el('div', { fontFamily: 'Linear', fontSize: 26, color: COLOR.muted }, new URL(SITE_URL).host),
  );
}

function frame(...children: Node[]): Node {
  return el(
    'div',
    { width: CARD_WIDTH, height: CARD_HEIGHT, boxSizing: 'border-box', flexDirection: 'column', justifyContent: 'space-between', padding: '56px 72px', background: COLOR.paper, color: COLOR.ink },
    ...children,
  );
}

function footerRow(gap: number, ...children: Node[]): Node {
  return el('div', { width: '100%', gap, paddingTop: 32, borderTop: `2px solid ${COLOR.line}` }, ...children);
}

/** Long names get a smaller size; anything still too wide wraps to a second line. */
function nameSize(name: string): number {
  if (name.length <= 12) return 88;
  if (name.length <= 18) return 76;
  if (name.length <= 24) return 66;
  return 58;
}

function projectTree({ name, description, stance, areas }: ReturnType<typeof projectCardInputs>): Node {
  return frame(
    brand(true),
    el(
      'div',
      { alignItems: 'center', gap: 48 },
      tile(stance, 176),
      el(
        'div',
        { flexDirection: 'column', flex: 1, minWidth: 0 },
        el('div', { fontFamily: 'Casual', fontSize: nameSize(name), lineHeight: 1.05, letterSpacing: -1 }, name),
        el('div', { display: 'block', fontFamily: 'Linear', fontSize: 28, lineHeight: 1.35, color: COLOR.muted, marginTop: 12, lineClamp: 2 }, description),
        el('div', { fontFamily: 'Casual', fontSize: 38, marginTop: 16 }, STANCE_INFO[stance].plain),
      ),
    ),
    footerRow(56, ...DIMENSIONS.map((d, i) => chip(areas[i]!, DIMENSION_INFO[d].short, STANCE_INFO[areas[i]!].label))),
  );
}

function siteTree({ counts, subtitle }: ReturnType<typeof siteCardInputs>): Node {
  return frame(
    brand(false),
    el(
      'div',
      { flexDirection: 'column' },
      el('div', { fontFamily: 'Casual', fontSize: 92, lineHeight: 1.05, letterSpacing: -1.5 }, 'Are we AI friendly?'),
      el('div', { display: 'block', fontFamily: 'Linear', fontSize: 32, lineHeight: 1.4, color: COLOR.muted, marginTop: 20, maxWidth: 980 }, subtitle),
    ),
    footerRow(48, ...STANCES.filter((s) => counts[s]).map((s) => chip(s, STANCE_INFO[s].label, String(counts[s])))),
  );
}

let fonts: { name: string; data: Buffer; weight: 400 | 800; style: 'normal' }[] | undefined;

/** Static Recursive instances (Latin subset, OFL): Satori cannot read the site's variable WOFF2. */
function loadFonts() {
  const dir = join(process.cwd(), 'src/og/fonts');
  fonts ??= [
    { name: 'Casual', data: readFileSync(join(dir, 'RecursiveCasual-ExtraBold.ttf')), weight: 800, style: 'normal' },
    { name: 'Linear', data: readFileSync(join(dir, 'RecursiveLinear-Regular.ttf')), weight: 400, style: 'normal' },
  ];
  return fonts;
}

async function toPng(tree: Node): Promise<Uint8Array<ArrayBuffer>> {
  const svg = await satori(tree as Parameters<typeof satori>[0], { width: CARD_WIDTH, height: CARD_HEIGHT, fonts: loadFonts() });
  return new Uint8Array(new Resvg(svg, { fitTo: { mode: 'width', value: CARD_WIDTH } }).render().asPng());
}

export const renderProjectCard = (p: SiteProject) => toPng(projectTree(projectCardInputs(p)));
export const renderSiteCard = (counts: Record<Stance, number>) => toPng(siteTree(siteCardInputs(counts)));
