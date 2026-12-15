import Link from "next/link";
import { PageTitle } from "@/components/PageTitle";

export default function NotFound() {
  return (
    <div className="max-w-prose">
      <PageTitle>404 — not found</PageTitle>
      <p className="m-0">
        That page doesn&apos;t exist. <Link href="/">Back to the about page.</Link>
      </p>
    </div>
  );
}
