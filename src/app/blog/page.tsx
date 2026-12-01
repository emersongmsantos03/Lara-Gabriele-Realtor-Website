import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Check, Search } from "lucide-react";
import NavBar from "@/components/NavBar";
import ContactSection from "@/components/ContactSection";
import Footer from "@/components/Footer";
import StickyMobileBar from "@/components/StickyMobileBar";
import BackToTop from "@/components/BackToTop";
import PostCard, { CoverFallback, PostMeta, ReadButton } from "@/components/blog/PostCard";
import Newsletter from "@/components/blog/Newsletter";
import { livePosts } from "@/lib/admin/posts";
import { imageSrc } from "@/lib/admin/post-types";
import { postHasTag, tagSlug, tagsWithPosts } from "@/lib/blog-tags";
import { site, jsonLdScript } from "@/lib/site";

// Posts are written in /admin. Rendered per request so scheduled posts appear
// the moment their time comes.
export const dynamic = "force-dynamic";

const PER_PAGE = 9;
const description =
  "San Diego real estate news, market updates and buying & selling advice from Lara Gabriele, REALTOR® and former senior mortgage underwriter.";

export async function generateMetadata(props: PageProps<"/blog">): Promise<Metadata> {
  const { tag } = await props.searchParams;
  const slug = typeof tag === "string" ? tagSlug(tag) : "";
  const posts = slug ? await livePosts("pacific").catch(() => []) : [];
  const label = tagsWithPosts(posts).find((t) => t.slug === slug)?.label;
  return {
    title: label ? `${label} — Blog` : "Blog — San Diego Real Estate News & Advice",
    description,
    alternates: { canonical: label ? `/blog?tag=${slug}` : "/blog" },
    openGraph: { title: "Blog | Lara Gabriele", description, url: "/blog" },
  };
}

export default async function BlogIndex(props: PageProps<"/blog">) {
  const sp = await props.searchParams;
  // ?tag= is matched by slug, so "Selling", "selling" and "Market+update" all work.
  const tag = typeof sp.tag === "string" ? tagSlug(sp.tag) : "";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);

  const posts = await livePosts("pacific").catch(() => []);
  const tags = tagsWithPosts(posts);
  const activeTag = tags.find((t) => t.slug === tag);
  const filtering = Boolean(tag || q);
  const filtered = posts.filter(
    (p) =>
      (!tag || postHasTag(p, tag)) &&
      (!q || `${p.title} ${p.excerpt} ${p.tags.join(" ")} ${p.contentHtml.replace(/<[^>]+>/g, " ")}`.toLowerCase().includes(q.toLowerCase())),
  );

  // Every post appears once: the newest (or pinned) one as the featured story
  // on the first page, everything else in the grid.
  const featured = !filtering && page === 1 ? filtered[0] : undefined;
  const rest = filtering ? filtered : filtered.slice(1);
  const pages = Math.max(1, Math.ceil(rest.length / PER_PAGE));
  const shown = rest.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const qs = (o: Record<string, string | number | undefined>) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(o)) if (v) u.set(k, String(v));
    const s = u.toString();
    return s ? `/blog?${s}` : "/blog";
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Blog",
    "@id": `${site.url}/blog`,
    url: `${site.url}/blog`,
    name: `${site.brand} Blog`,
    description,
    publisher: { "@id": `${site.url}/#agent` },
    blogPost: posts.slice(0, 20).map((p) => ({ "@type": "BlogPosting", headline: p.title, url: `${site.url}/blog/${p.slug}`, datePublished: p.publishAt })),
  };

  const chip = (selected: boolean) =>
    `inline-flex shrink-0 items-center gap-1.5 min-h-11 md:min-h-10 rounded-full px-4 text-sm whitespace-nowrap border transition-colors ${
      selected ? "bg-cream text-ink border-cream font-semibold" : "border-cream/30 text-cream/90 hover:border-cream/70 hover:text-cream"
    }`;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(jsonLd)} />
      <NavBar />
      <main className="flex-1">
        <section id="top" className="bg-ink text-cream">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 pt-28 pb-8 md:pt-32 md:pb-10">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div>
                <p className="text-gold-light text-sm font-medium mb-2">The Pacific Friendly Blog</p>
                <h1 className="t-blog-hero font-display max-w-3xl text-balance">News &amp; advice from San Diego&rsquo;s neighborhoods</h1>
                <p className="mt-3 max-w-xl text-base leading-[1.6] text-cream/80">Market updates, new listings, local events and honest buying &amp; selling tips.</p>
              </div>
              <form action="/blog" className="relative w-full lg:w-80 shrink-0" role="search">
                <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-cream/60" aria-hidden />
                <input
                  name="q"
                  type="search"
                  defaultValue={q}
                  placeholder="Search articles"
                  aria-label="Search articles"
                  className="w-full h-12 rounded-full bg-cream/10 border border-cream/25 pl-11 pr-4 text-base text-cream placeholder:text-cream/60 outline-none focus:border-gold-light focus:bg-cream/15"
                />
              </form>
            </div>
            {tags.length > 0 && (
              // One scrollable row on phones, wraps from tablet up.
              <nav aria-label="Topics" className="mt-6">
                <ul className="no-scrollbar -mx-6 px-6 md:mx-0 md:px-0 flex gap-2 overflow-x-auto md:flex-wrap md:overflow-visible pb-1">
                  <li className="shrink-0">
                    <Link href="/blog" aria-current={!tag && !q ? "page" : undefined} className={chip(!tag && !q)}>
                      {!tag && !q && <Check size={15} aria-hidden />}
                      All
                    </Link>
                  </li>
                  {tags.map((t) => (
                    <li key={t.slug} className="shrink-0">
                      <Link href={qs({ tag: t.slug })} aria-current={tag === t.slug ? "page" : undefined} className={chip(tag === t.slug)}>
                        {tag === t.slug && <Check size={15} aria-hidden />}
                        {t.label}
                        <span className={tag === t.slug ? "text-ink-soft" : "text-cream/60"}>{t.count}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </div>
        </section>

        <section className="py-10 md:py-14">
          <div className="mx-auto max-w-7xl px-6 lg:px-10">
            {filtering && (
              <div className="mb-8 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
                <h2 className="font-display text-2xl md:text-[28px] leading-tight text-ink">
                  {q ? <>Results for &ldquo;{q}&rdquo;</> : (activeTag?.label ?? "Topic not found")}
                  <span className="ml-3 text-sm font-body text-ink-soft">
                    {filtered.length} {filtered.length === 1 ? "article" : "articles"}
                  </span>
                </h2>
                <Link href="/blog" className="inline-flex min-h-11 items-center text-sm font-medium text-ink underline decoration-gold underline-offset-4">
                  See all articles
                </Link>
              </div>
            )}

            {posts.length === 0 ? (
              <p className="text-center text-ink-body py-10">
                New articles are on the way. In the meantime, take a look at the{" "}
                <Link href="/guides" className="text-ink underline decoration-gold underline-offset-4">buyer &amp; seller guides</Link>.
              </p>
            ) : filtered.length === 0 ? (
              <p className="text-center text-ink-body py-10">No articles match that yet. Try another word or topic.</p>
            ) : (
              <>
                {featured && (
                  <article className="group relative mb-12 md:mb-14 grid gap-5 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:items-center md:gap-8 lg:gap-12 rounded-3xl has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-4 has-[a:focus-visible]:outline-gold">
                    {/* 16:9; the column width keeps it under ~360px tall on desktop. */}
                    <div className="relative aspect-video max-h-[360px] rounded-2xl overflow-hidden bg-cream-deep">
                      {featured.coverImage ? (
                        <Image
                          src={imageSrc(featured.coverImage)}
                          alt=""
                          fill
                          priority
                          sizes="(min-width: 1280px) 640px, (min-width: 768px) 54vw, 100vw"
                          className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <CoverFallback />
                      )}
                      <span className="absolute left-3 top-3 rounded-full bg-cream px-3 py-1 text-xs font-semibold text-ink">
                        {featured.featured ? "Featured" : "Latest"}
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <PostMeta post={featured} />
                      <h2 className="t-featured-title mt-2 font-display text-ink text-balance">
                        <Link
                          href={`/blog/${featured.slug}`}
                          className="outline-none after:absolute after:inset-0 after:rounded-3xl decoration-gold decoration-2 underline-offset-[6px] group-hover:underline"
                        >
                          {featured.title}
                        </Link>
                      </h2>
                      <p className="mt-3 text-base md:text-[17px] leading-[1.6] text-ink-body line-clamp-4">{featured.excerpt}</p>
                      <div className="mt-5">
                        <ReadButton />
                      </div>
                    </div>
                  </article>
                )}

                {shown.length > 0 && (
                  <>
                    {featured && <h2 className="sr-only">More articles</h2>}
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 lg:gap-x-8 gap-y-10 md:gap-y-12">
                      {shown.map((p) => (
                        <PostCard key={p.id} post={p} />
                      ))}
                    </div>
                  </>
                )}

                {pages > 1 && (
                  <nav aria-label="Pages" className="mt-12 flex flex-wrap items-center justify-center gap-2">
                    {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                      <Link
                        key={n}
                        href={qs({ tag, q, page: n > 1 ? n : undefined })}
                        aria-current={n === page ? "page" : undefined}
                        className={`h-11 min-w-11 px-3 inline-flex items-center justify-center rounded-full text-sm border ${n === page ? "bg-ink text-cream border-ink" : "border-ink/25 text-ink hover:border-ink"}`}
                      >
                        {n}
                      </Link>
                    ))}
                  </nav>
                )}
              </>
            )}
          </div>
        </section>

        <Newsletter />
        <ContactSection />
      </main>
      <Footer />
      <StickyMobileBar />
      <BackToTop />
    </>
  );
}
