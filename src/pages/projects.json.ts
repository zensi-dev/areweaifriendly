import type { APIRoute } from 'astro';
import { pageUrl } from '../lib/markdown';
import { lastUpdated, projects } from '../lib/projects';

export const GET: APIRoute = () =>
  Response.json({
    updated: lastUpdated(),
    // Who classified an entry and how confident it was are internal review details, not published.
    projects: projects.map(({ slug, stance, confidence, classifiedBy, ...rest }) => ({ slug, url: pageUrl(slug), stance, ...rest })),
  });
