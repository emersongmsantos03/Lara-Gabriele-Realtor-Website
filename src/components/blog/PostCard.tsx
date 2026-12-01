import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import type { Post } from "@/lib/admin/post-types";
import { formatPostDate, imageSrc } from "@/lib/admin/post-types";
import { readingMinutes } from "@/lib/admin/posts";
import { titleCase } from "@/lib/blog-tags";

export function CoverFallback() {
  return (
    <div className="absolute inset-0 bg-gradient-to-br from-ink via-[#163f5c] to-sea flex items-center justify-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/logo-mark.png" alt="" className="w-16 opacity-25 brightness-0 invert" />
    </div>
  );
}

/** Category · date · read time, in plain dark gray. */
export function PostMeta({ post, className = "" }: { post: Post; className?: string }) {
  return (
    <p className={`text-[13px] sm:text-sm text-ink-soft ${className}`}>
      {post.tags[0] && (
        <>
          <span className="font-medium text-ink">{titleCase(post.tags[0])}</span>
          <span aria-hidden> &middot; </span>
        </>
      )}
      <time dateTime={post.publishAt ?? undefined}>{formatPostDate(post.publishAt)}</time>
      <span aria-hidden> &middot; </span>
      {readingMinutes(post.contentHtml)} min read
    </p>
  );
}

/** "Read article" pill. Decorative: the card's title link covers the whole card. */
export function ReadButton() {
  return (
    <span
      aria-hidden
      className="inline-flex min-h-11 items-center gap-2 self-start rounded-full border border-ink/25 px-4 text-sm font-medium text-ink transition-colors group-hover:border-ink group-hover:bg-ink group-hover:text-cream"
    >
      Read article <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
    </span>
  );
}

export default function PostCard({ post, priority }: { post: Post; priority?: boolean }) {
  return (
    <article className="group relative flex flex-col rounded-2xl has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-4 has-[a:focus-visible]:outline-gold">
      <div className="relative aspect-video rounded-2xl overflow-hidden bg-cream-deep">
        {post.coverImage ? (
          <Image
            src={imageSrc(post.coverImage)}
            alt=""
            fill
            priority={priority}
            sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <CoverFallback />
        )}
      </div>
      <PostMeta post={post} className="mt-4" />
      <h3 className="t-card-title mt-2 font-display text-ink text-balance">
        {/* after: stretches the link over the whole card. */}
        <Link href={`/blog/${post.slug}`} className="outline-none after:absolute after:inset-0 after:rounded-2xl decoration-gold decoration-2 underline-offset-4 group-hover:underline">
          {post.title}
        </Link>
      </h3>
      <p className="mt-2 text-base leading-[1.6] text-ink-body line-clamp-3">{post.excerpt}</p>
      <div className="mt-4">
        <ReadButton />
      </div>
    </article>
  );
}
