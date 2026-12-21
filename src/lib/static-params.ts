/** GitHub Pages export: dynamic routes need ≥1 param at build time */
export const STATIC_ROUTE_PLACEHOLDER = "_";

export function slugStaticParams(slugs: string[]): { slug: string }[] {
  if (slugs.length === 0) return [{ slug: STATIC_ROUTE_PLACEHOLDER }];
  return slugs.map((slug) => ({ slug }));
}