// Tags for the filter on the start page, grouped by the question they answer. Tags outside these lists still work; they
// appear under „Weitere“.
export const TAG_GROUPS: { title: string; tags: string[] }[] = [
  { title: 'Was soll es sein?', tags: ['Hauptgericht', 'Beilage', 'Suppe', 'Salat', 'Soße', 'Snack', 'Frühstück', 'Dessert', 'Kuchen', 'Plätzchen', 'Brot & Teig', 'Aufstrich', 'Getränk', 'Vorrat'] },
  { title: 'Womit?', tags: ['Gemüse', 'Kartoffeln', 'Nudeln', 'Reis', 'Hülsenfrüchte', 'Käse', 'Eier', 'Fleisch', 'Geflügel', 'Fisch', 'Obst', 'Schokolade', 'Nüsse'] },
  { title: 'Für wen und wann?', tags: ['Kinder', 'Vegetarisch', 'Vegan', 'Party', 'Weihnachten', 'Demnächst probieren'] },
  { title: 'Wie?', tags: ['Kochen', 'Backen', 'Herzhaft', 'Süß', 'Grundrezept'] },
];

/** tags with their counts in filter order: known ones by group, the rest by frequency */
export function groupTags(counts: Map<string, number>): { title: string; tags: string[] }[] {
  const known = TAG_GROUPS.map((g) => ({ title: g.title, tags: g.tags.filter((t) => counts.has(t)) }));
  const listed = new Set(TAG_GROUPS.flatMap((g) => g.tags));
  const rest = Array.from(counts.keys())
    .filter((t) => !listed.has(t))
    .sort((a, b) => (counts.get(b) as number) - (counts.get(a) as number) || a.localeCompare(b, 'de'));
  return known.concat({ title: 'Weitere', tags: rest }).filter((g) => g.tags.length);
}
