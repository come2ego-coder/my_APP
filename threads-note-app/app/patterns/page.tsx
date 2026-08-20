"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { deleteWinningPattern, listWinningPatterns } from "@/lib/projects/store";
import type { WinningPattern } from "@/lib/projects/types";
import { PageShell } from "../projects/_components/PageShell";
import { EmptyState } from "../projects/_components/ui";

export default function PatternsPage() {
  const [patterns, setPatterns] = useState<WinningPattern[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    listWinningPatterns().then(setPatterns);
  }, []);

  async function handleDelete(id: string) {
    if (!confirm("この勝ちパターンを削除します。よろしいですか？")) return;
    await deleteWinningPattern(id);
    setPatterns((cur) => (cur ? cur.filter((p) => p.id !== id) : cur));
  }

  return (
    <PageShell
      title="勝ちパターン一覧"
      subtitle="過去に成果が良かった投稿。「次も成功する」とは限らない参考情報として使ってください。"
      backHref="/projects"
      backLabel="ダッシュボード"
    >
      {patterns === null && <p className="text-sm text-plum-deep/50">読み込み中...</p>}
      {patterns !== null && patterns.length === 0 && (
        <EmptyState>まだ保存された勝ちパターンはありません。分析後の画面から保存できます。</EmptyState>
      )}

      <ul className="space-y-2">
        {patterns?.map((pattern) => {
          const isOpen = openId === pattern.id;
          return (
            <li key={pattern.id} className="rounded-lg border border-plum/15 bg-white p-4">
              <button
                type="button"
                onClick={() => setOpenId(isOpen ? null : pattern.id)}
                className="w-full text-left"
              >
                <p className="text-sm font-medium text-plum-deep">{pattern.theme || "(テーマ未設定)"}</p>
                <p className="text-xs text-plum-deep/50 mt-0.5">
                  {new Date(pattern.savedAt).toLocaleDateString("ja-JP")} ・ {pattern.target || "ターゲット未設定"}
                </p>
              </button>

              {isOpen && (
                <div className="mt-3 space-y-2 text-sm text-plum-deep border-t border-plum/10 pt-3">
                  <DetailRow label="フック" value={pattern.hook} />
                  <DetailRow label="構成" value={pattern.structure} />
                  <DetailRow label="CTA" value={pattern.cta} />
                  <DetailRow label="良かったと判断した理由" value={pattern.reason} />
                  <DetailRow label="改善履歴" value={pattern.improvementHistory} pre />
                  <DetailRow label="完成文章" value={pattern.finalText} pre />
                  <div className="flex items-center justify-between pt-2">
                    <Link
                      href={`/projects/${pattern.projectId}`}
                      className="text-xs text-plum-deep/60 hover:text-plum-deep underline"
                    >
                      元のプロジェクトを見る
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(pattern.id)}
                      className="text-xs text-plum-deep/50 hover:text-red-700"
                    >
                      削除
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </PageShell>
  );
}

function DetailRow({ label, value, pre }: { label: string; value: string; pre?: boolean }) {
  if (!value) return null;
  return (
    <div>
      <p className="text-xs font-medium text-plum-deep/50">{label}</p>
      <p className={`text-sm text-plum-deep ${pre ? "whitespace-pre-wrap" : ""}`}>{value}</p>
    </div>
  );
}
