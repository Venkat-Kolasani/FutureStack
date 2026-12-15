export function recordRecentOpportunity(previous, item, created) {
  const list = previous || [];
  if (!created) return list.map((entry) => entry.id === item.id ? item : entry);
  return [item, ...list.filter((entry) => entry.id !== item.id)];
}
