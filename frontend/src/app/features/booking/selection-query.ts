/** The URL parameters of a booking step for the choice the store holds (SPEC.md 5.11), so that a link or a redirect keeps the data. */
export function selectionQuery(store: { classSlug(): string; session(): number | null; participants(): number }): Record<string, string> {
  const query: Record<string, string> = {};
  if (store.classSlug() !== '') query['class'] = store.classSlug();
  if (store.session() !== null) query['session'] = String(store.session());
  if (Object.keys(query).length > 0) query['participants'] = String(store.participants());
  return query;
}
