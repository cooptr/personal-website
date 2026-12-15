"use client";

import { useState } from "react";

export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="cursor-pointer border border-rule bg-cream px-2 text-xs hover:bg-cream-dark"
    >
      {copied ? "copied" : "copy"}
    </button>
  );
}
