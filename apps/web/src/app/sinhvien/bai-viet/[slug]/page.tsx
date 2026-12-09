import { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { PostBackButton, PostShareButton } from "@/components/students/StudentPostActions";
import {
  getStudentPostBySlug,
  getStudentPosts,
  STUDENT_POSTS,
  type StudentPostBlock,
  type StudentPostTextRun,
} from "@/data/studentPostsMock";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return STUDENT_POSTS.flatMap((post) => [
    { slug: post.slug },
    ...(post.aliases ?? []).map((alias) => ({ slug: alias })),
  ]);
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = getStudentPostBySlug(slug);
  if (!post) return { title: "Sinh viên | EPU" };
  return { title: `${post.title} | Sinh viên EPU`, description: post.excerpt };
}

function renderRun(run: StudentPostTextRun, index: number) {
  if (typeof run === "string") return <span key={index}>{run}</span>;
  if (run.strong && run.italic) {
    return (
      <strong key={index} className="font-bold text-school-navy dark:text-slate-100">
        <em>{run.text}</em>
      </strong>
    );
  }
  if (run.strong) {
    return (
      <strong key={index} className="font-bold text-school-navy dark:text-slate-100">
        {run.text}
      </strong>
    );
  }
  if (run.italic) {
    return <em key={index}>{run.text}</em>;
  }
  return <span key={index}>{run.text}</span>;
}

function renderBlock(block: StudentPostBlock, index: number) {
  if (block.type === "figure") {
    return (
      <figure key={index} className="my-4">
        <div className="overflow-hidden rounded-2xl bg-slate-100 dark:bg-slate-800 shadow-[0_4px_24px_rgba(0,0,0,0.12)]">
          <Image
            src={block.src}
            alt={block.alt}
            width={1200}
            height={800}
            sizes="(min-width: 1280px) 780px, (min-width: 768px) 90vw, 100vw"
            className="mx-auto block h-auto w-full object-cover"
          />
        </div>
        {block.caption && (
          <figcaption className="mt-2 text-center text-sm italic text-slate-500 dark:text-slate-400">
            {block.caption}
          </figcaption>
        )}
      </figure>
    );
  }

  return (
    <p key={index} className="my-[0.8rem] text-justify text-[0.95rem] leading-[1.7] text-[#374151] dark:text-slate-300">
      {block.runs.map((run, runIndex) => renderRun(run, runIndex))}
    </p>
  );
}

export default async function StudentPostPage({ params }: PageProps) {
  const { slug } = await params;
  const post = getStudentPostBySlug(slug);
  if (!post) notFound();

  const related = getStudentPosts(post.categorySlug)
    .filter((p) => p.id !== post.id)
    .slice(0, 5);

  const blocks: StudentPostBlock[] =
    post.blocks ??
    post.content.map((paragraph) => ({
      type: "paragraph",
      runs: [paragraph],
    }));

  return (
    <PublicLayout>
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-12 md:pb-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
            {/* Mobile / Tablet sticky pill bar */}
            <div className="sticky top-[70px] z-40 mt-4 ml-4 flex w-fit items-center justify-start gap-3 rounded-full border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 px-4 py-2.5 shadow-[0_2px_12px_rgba(15,23,42,0.06)] backdrop-blur-lg transition-all duration-300 xl:hidden">
              <PostBackButton fallbackHref="/sinhvien" />
              <div className="flex min-w-0 items-center gap-3 border-l border-slate-200/80 dark:border-slate-700 pl-3">
                <Link
                  href={`/sinhvien/${post.categorySlug}`}
                  title={`Xem các bài viết trong danh mục ${post.category}`}
                  className="max-w-48 truncate rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[0.55rem] tracking-widest text-slate-600 dark:text-slate-300 uppercase ring-1 ring-slate-500/10 ring-inset transition-all duration-200 hover:bg-school-navy/90 hover:text-white dark:hover:bg-amber-400 dark:hover:text-amber-950 focus-visible:ring-2 focus-visible:ring-school-navy/20 focus-visible:outline-none sm:max-w-52"
                >
                  {post.category}
                </Link>
              </div>
            </div>

            {/* Main Article */}
            <article className="relative mt-0 min-w-0 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 pt-3 shadow-sm md:p-8 md:pt-3 xl:mt-6">
              <header className="mb-4">
                <div className="mb-1 flex flex-wrap items-center justify-end gap-2 text-[0.65rem] font-medium tracking-widest text-slate-400 dark:text-slate-500 uppercase md:mb-2">
                  <time dateTime={post.date} className="tabular-nums">
                    {post.displayDate}
                  </time>
                  <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                    |
                  </span>
                  <PostShareButton title={post.title} />
                </div>

                <h1 className="font-serif text-xl leading-tight font-medium text-slate-900 dark:text-slate-100 md:text-3xl">
                  {post.title}
                </h1>
              </header>

              {post.excerpt && (
                <p className="mb-4 border-l-[3px] border-school-navy/80 dark:border-amber-400/80 pl-4 text-justify text-xs leading-relaxed text-gray-500/80 dark:text-slate-400 italic md:text-base">
                  {post.excerpt}
                </p>
              )}

              <div className="max-w-none">
                {!post.blocks && (
                  <div className="relative mb-5 aspect-[16/9] w-full overflow-hidden rounded-2xl bg-slate-100 dark:bg-slate-800 shadow-[0_4px_24px_rgba(0,0,0,0.08)]">
                    <Image
                      src={post.image}
                      alt={post.title}
                      fill
                      sizes="(min-width: 1280px) 780px, 100vw"
                      className="object-cover"
                      priority
                    />
                  </div>
                )}

                {blocks.map((block, index) => renderBlock(block, index))}
              </div>

              <div className="mt-6 flex items-start justify-end gap-1.5 text-right text-sm leading-relaxed text-gray-500/80 dark:text-slate-400">
                <span>Nguồn: {post.source ?? post.author}</span>
              </div>
            </article>

            {/* Right Sticky Sidebar */}
            <aside className="no-scrollbar sticky top-[76px] z-40 self-start overflow-y-auto px-1 py-4 md:py-5 lg:py-6 xl:max-h-[calc(100vh-76px)]">
              {/* Desktop Pill Bar */}
              <div className="mb-4 hidden flex-wrap items-center justify-between gap-4 rounded-full border border-white/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 px-4 py-3 shadow-[0_2px_12px_rgba(15,23,42,0.03)] backdrop-blur-lg md:px-5 xl:flex">
                <PostBackButton fallbackHref="/sinhvien" />
                <div className="flex min-w-0 items-center gap-4">
                  <Link
                    href={`/sinhvien/${post.categorySlug}`}
                    title={`Xem các bài viết trong danh mục ${post.category}`}
                    className="max-w-44 truncate rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1 text-[0.55rem] tracking-widest text-slate-600 dark:text-slate-300 uppercase ring-1 ring-slate-500/10 ring-inset transition-all duration-200 hover:bg-school-navy hover:text-white dark:hover:bg-amber-400 dark:hover:text-amber-950 focus-visible:ring-2 focus-visible:ring-school-navy/20 focus-visible:outline-none"
                  >
                    {post.category}
                  </Link>
                </div>
              </div>

              {/* Related Articles Card */}
              {related.length > 0 && (
                <div className="w-full rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
                  <div className="relative mb-4 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <p className="px-1 font-serif text-base font-semibold text-school-navy dark:text-amber-400">
                      Bài viết liên quan
                    </p>
                  </div>

                  <div className="space-y-3">
                    {related.map((item) => (
                      <Link
                        key={item.id}
                        href={`/sinhvien/bai-viet/${item.slug}`}
                        className="group mt-2 flex items-center gap-3 rounded-2xl border border-transparent p-2 transition-all duration-300 hover:-translate-y-0.5 hover:border-slate-100 dark:hover:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 focus-visible:border-slate-200 focus-visible:bg-slate-50 focus-visible:outline-none"
                      >
                        <div className="relative aspect-video w-[120px] shrink-0 overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
                          <Image
                            src={item.image}
                            alt={item.title}
                            fill
                            sizes="120px"
                            className="object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        </div>
                        <div className="w-full min-w-0 flex-1">
                          <p className="text-[0.65rem] tracking-widest text-slate-400 dark:text-slate-500 uppercase tabular-nums">
                            {item.displayDate}
                          </p>
                          <p className="mt-1 line-clamp-2 text-sm leading-snug font-medium text-slate-900 dark:text-slate-100 transition-colors group-hover:text-school-navy dark:group-hover:text-amber-400">
                            {item.title}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </aside>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
