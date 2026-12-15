"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { nav } from "@/content/site";

export function NavList({ active }: { active?: string }) {
  return (
    <ul className="m-0 flex list-none flex-wrap gap-x-1 p-0 md:block">
      {nav.map((item) => {
        const isActive =
          active !== undefined &&
          (item.href === "/" ? active === "/" : active.startsWith(item.href));
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={
                isActive
                  ? "block bg-olive-dark px-2 text-cream no-underline hover:bg-olive-dark hover:text-cream"
                  : "block px-2"
              }
            >
              <span className="hidden md:inline">{isActive ? "> " : "\u00a0\u00a0"}</span>
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function Nav() {
  return <NavList active={usePathname()} />;
}
