import type { APIRoute, GetStaticPaths } from 'astro';
import { projects, type SiteProject } from '../../../lib/projects';
import { renderProjectCard } from '../../../og/render';

export const getStaticPaths: GetStaticPaths = () =>
  projects.map((project) => ({ params: { slug: project.slug }, props: { project } }));

export const GET: APIRoute = async ({ props }) =>
  new Response(await renderProjectCard((props as { project: SiteProject }).project), {
    headers: { 'content-type': 'image/png' },
  });
