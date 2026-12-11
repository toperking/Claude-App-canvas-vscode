/** Most-recent-first list of file URIs: the newest goes to the front, duplicates collapse, the tail is cut at max. */
export function pushRecent(list: readonly string[], uri: string, max = 12): string[] {
  return [uri, ...list.filter((u) => u !== uri)].slice(0, max);
}

/** First free name in a folder: design.m3e, design-2.m3e, design-3.m3e, ... */
export function freeName(taken: ReadonlySet<string>, base = "design", ext = ".m3e"): string {
  const lower = new Set([...taken].map((n) => n.toLowerCase()));
  for (let i = 1; ; i++) {
    const name = i === 1 ? base + ext : `${base}-${i}${ext}`;
    if (!lower.has(name.toLowerCase())) return name;
  }
}
