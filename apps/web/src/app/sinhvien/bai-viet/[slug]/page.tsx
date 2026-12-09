import { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, Tag, UserRound } from "lucide-react";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { getStudentPostBySlug, getStudentPosts, STUDENT_POSTS } from "@/data/studentPostsMock";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return STUDENT_POSTS.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = getStudentPostBySlug(slug);
  if (!post) return { title: "Sinh viên | EPU" };
  return { title: `${post.title} | Sinh viên EPU`, description: post.excerpt };
}

export default async function StudentPostPage({ params }: PageProps) {
  const { slug } = await params;
  const post = getStudentPostBySlug(slug);
  if (!post) notFound();

  const related = getStudentPosts(post.categorySlug)
    .filter((p) => p.id !== post.id)
    .slice(0, 3);

  return (
    <PublicLayout>
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 max-w-4xl">
        <Link
          href="/sinhvien"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-school-navy dark:hover:text-amber-400 mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại chuyên mục Sinh viên</span>
        </Link>

        <article className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-10 shadow-sm space-y-6">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
            <Link
              href={`/sinhvien/${post.categorySlug}`}
              className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-epu-orange dark:text-amber-400 hover:underline"
            >
              <Tag className="w-3 h-3" />
              {post.category}
            </Link>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              {post.displayDate}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <UserRound className="w-3.5 h-3.5" />
              {post.author}
            </span>
          </div>

          <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-school-navy dark:text-white leading-snug">
            {post.title}
          </h1>

          <div className="relative w-full aspect-[16/9] rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800">
            <Image src={post.image} alt={post.title} fill sizes="(max-width: 896px) 100vw, 896px" className="object-cover" priority />
          </div>

          <div className="space-y-4 text-[15px] text-slate-700 dark:text-slate-300 leading-relaxed">
            {post.content.map((paragraph, i) => (
              <p key={i}>{paragraph}</p>
            ))}
          </div>
        </article>

        {related.length > 0 && (
          <section className="mt-10">
            <h2 className="text-lg font-bold text-school-navy dark:text-slate-100 mb-4">Bài viết liên quan</h2>
            <ul className="space-y-3">
              {related.map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/sinhvien/bai-viet/${p.slug}`}
                    className="flex items-start justify-between gap-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                  >
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">{p.title}</span>
                    <span className="shrink-0 text-xs text-slate-400 tabular-nums">{p.displayDate}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </PublicLayout>
  );
}
