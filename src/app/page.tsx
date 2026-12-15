import Link from "next/link";
import { intro, now, updates } from "@/content/site";
import { sortedPosts } from "@/content/posts";

export default function Home() {
  return (
    <div className="max-w-prose">
      <h2 className="section-heading">welcome</h2>
      {intro.map((p) => (
        <p key={p} className="m-0 mb-4">{p}</p>
      ))}

      <h2 className="section-heading">now</h2>
      <ul className="m-0 list-none p-0">
        {now.map((item) => (
          <li key={item}>
            <span className="text-link">* </span>
            {item}
          </li>
        ))}
      </ul>

      <h2 className="section-heading">updates</h2>
      <ul className="m-0 list-none p-0">
        {updates.map((u) => (
          <li key={u.date + u.text} className="flex gap-4">
            <time className="shrink-0 text-ink-muted">{u.date}</time>
            {u.href ? <Link href={u.href}>{u.text}</Link> : <span>{u.text}</span>}
          </li>
        ))}
      </ul>

      <h2 className="section-heading">recent writing</h2>
      <ul className="m-0 list-none p-0">
        {sortedPosts.slice(0, 3).map((p) => (
          <li key={p.slug} className="flex gap-4">
            <time className="shrink-0 text-ink-muted">{p.date}</time>
            <Link href={`/writing/${p.slug}`}>{p.title}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
