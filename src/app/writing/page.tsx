import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/PageTitle";
import { sortedPosts } from "@/content/posts";

export const metadata: Metadata = { title: "writing" };

export default function WritingPage() {
  return (
    <div className="max-w-prose">
      <PageTitle sub="notes, essays and write-ups">writing</PageTitle>
      <ul className="m-0 list-none p-0">
        {sortedPosts.map((p) => (
          <li key={p.slug} className="border-b border-dashed border-rule py-3 first:pt-0">
            <div className="flex gap-4">
              <time className="shrink-0 text-ink-muted">{p.date}</time>
              <Link href={`/writing/${p.slug}`} className="font-bold">
                {p.title}
              </Link>
            </div>
            <p className="m-0 mt-1 text-sm text-ink-muted">{p.summary}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
