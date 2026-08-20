"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { STEPS } from "../_lib/steps";

// 今どのSTEPにいるかを常に表示するナビゲーション。
// 情報を後から埋めても良いよう、どのステップにも自由に移動できる。
export function StepNav({ projectId }: { projectId: string }) {
  const pathname = usePathname();

  return (
    <nav className="mb-6 -mx-1 overflow-x-auto">
      <ol className="flex gap-1.5 px-1 min-w-max">
        {STEPS.map((step, i) => {
          const href = `/projects/${projectId}/${step.path}`;
          const isCurrent = pathname === href;
          return (
            <li key={step.key}>
              <Link
                href={href}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap ${
                  isCurrent
                    ? "bg-plum text-gold-light border-plum shadow-sm"
                    : "bg-white text-plum-deep/70 border-plum/15 hover:border-gold/60"
                }`}
              >
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] ${
                    isCurrent ? "bg-gold-light text-plum-deep" : "bg-plum/10 text-plum-deep/60"
                  }`}
                >
                  {i + 1}
                </span>
                {step.label}
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
