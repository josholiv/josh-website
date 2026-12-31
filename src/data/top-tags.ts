/** Tags whose raw form doesn't read well in a sentence. */
const TAG_LABELS: Record<string, string> = { "3Dprinting": "3D printing" };

/**
 * Most-used blog tags, most frequent first.
 * Ties go to the tag that comes later in the alphabet, so the result doesn't
 * depend on the order posts are loaded in.
 */
export function getTopTags(tagLists: Array<string[] | undefined>, count = 3): string[] {
  const counts: Record<string, number> = {};
  for (const tag of tagLists.flatMap((tags) => tags ?? [])) {
    counts[tag] = (counts[tag] ?? 0) + 1;
  }
  return Object.entries(counts)
    .sort(([a, countA], [b, countB]) => countB - countA || b.localeCompare(a))
    .slice(0, count)
    .map(([tag]) => tag);
}

/** Blog page description, e.g. "Posts on books, 3D printing, travel, and more." */
export function getBlogDescription(tagLists: Array<string[] | undefined>): string {
  const topics = getTopTags(tagLists).map((tag) => TAG_LABELS[tag] ?? tag);
  return `Posts on ${[...topics, "and more"].join(", ")}.`;
}
