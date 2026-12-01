import { slugify } from "@/lib/admin/post-types";

// Blog topic filters. Tags are typed freely in /admin, so "Market update",
// "market update" and "Market Update" are one topic: everything is matched by
// slug, and the URL uses the slug (/blog?tag=market-update).

const MINOR = new Set(["a", "an", "and", "as", "at", "but", "by", "for", "in", "of", "on", "or", "the", "to", "vs", "via"]);

/** "market update" → "Market Update". Keeps acronyms (HOA, VA) and minor words. */
export function titleCase(s: string) {
  return s
    .trim()
    .split(/\s+/)
    .map((w, i) => {
      if (/[A-Z]/.test(w.slice(1))) return w; // HOA, iPhone, McMillin
      if (i > 0 && MINOR.has(w.toLowerCase())) return w.toLowerCase();
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(" ");
}

/** Accepts a tag as typed or as it arrives in ?tag= in any case or encoding. */
export function tagSlug(tag: string) {
  return tag.trim() ? slugify(tag) : "";
}

export type TagInfo = { slug: string; label: string; count: number };

/** Topics that have at least one of these posts, most used first. */
export function tagsWithPosts(posts: { tags: string[] }[]): TagInfo[] {
  const bySlug = new Map<string, TagInfo>();
  for (const p of posts) {
    for (const s of new Set(p.tags.map(tagSlug).filter(Boolean))) {
      const raw = p.tags.find((t) => tagSlug(t) === s)!;
      const info = bySlug.get(s) ?? { slug: s, label: titleCase(raw), count: 0 };
      info.count++;
      bySlug.set(s, info);
    }
  }
  return [...bySlug.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function postHasTag(post: { tags: string[] }, slug: string) {
  return post.tags.some((t) => tagSlug(t) === slug);
}

export const tagHref = (tag: string) => `/blog?tag=${tagSlug(tag)}`;
