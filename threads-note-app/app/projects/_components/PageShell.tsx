import Link from "next/link";
import type { ReactNode } from "react";

export function PageShell({
  title,
  subtitle,
  backHref,
  backLabel = "戻る",
  children,
}: {
  title: string;
  subtitle?: string;
  backHref?: string;
  backLabel?: string;
  children: ReactNode;
}) {
  return (
    <main className="flex-1 w-full max-w-2xl mx-auto px-4 py-8 sm:py-12">
      {backHref && (
        <Link
          href={backHref}
          className="inline-block mb-4 text-sm text-plum-deep/70 hover:text-plum-deep"
        >
          ← {backLabel}
        </Link>
      )}
      <header className="mb-6">
        <h1 className="font-mincho text-2xl sm:text-3xl font-bold text-plum-deep tracking-wide">
          {title}
        </h1>
        <div className="mt-2 h-[3px] w-12 bg-gold rounded-full" />
        {subtitle && <p className="mt-3 text-sm text-plum-deep/70">{subtitle}</p>}
      </header>
      {children}
    </main>
  );
}
