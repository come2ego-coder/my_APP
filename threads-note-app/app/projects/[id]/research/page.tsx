"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useProject } from "../../_lib/useProject";
import { stepHref } from "../../_lib/steps";
import { PageShell } from "../../_components/PageShell";
import { StepNav } from "../../_components/StepNav";
import { ErrorBox, PrimaryButton, SecondaryButton } from "../../_components/ui";
import type { ResearchCategory, ResearchItem } from "@/lib/projects/types";

const CATEGORY_ORDER: ResearchCategory[] = ["fact", "experience", "hypothesis", "unknown"];
const CATEGORY_LABEL: Record<ResearchCategory, string> = {
  fact: "確認できた事実",
  experience: "ユーザー自身の経験・実績",
  hypothesis: "AIによる仮説",
  unknown: "確認できない情報",
};
const CATEGORY_COLOR: Record<ResearchCategory, string> = {
  fact: "border-emerald-300 bg-emerald-50",
  experience: "border-sky-300 bg-sky-50",
  hypothesis: "border-amber-300 bg-amber-50",
  unknown: "border-red-300 bg-red-50",
};

export default function ResearchPage() {
  const { id } = useParams<{ id: string }>();
  const { project, loading, update } = useProject(id);
  const router = useRouter();
  const [rawNotes, setRawNotes] = useState("");
  const [organizing, setOrganizing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading || !project) {
    return (
      <PageShell title="リサーチ・事実確認" backHref={`/projects/${id}`}>
        <p className="text-sm text-plum-deep/50">読み込み中...</p>
      </PageShell>
    );
  }

  async function handleOrganize() {
    if (!rawNotes.trim()) return;
    setOrganizing(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawNotes, theme: project!.hearing.theme }),
      });
      if (res.status === 401) {
        router.push("/login?next=" + encodeURIComponent(`/projects/${id}/research`));
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "整理に失敗しました。");
        return;
      }
      const newItems: ResearchItem[] = (data.items ?? []).map(
        (item: { category: ResearchCategory; content: string }) => ({
          id: crypto.randomUUID(),
          category: item.category,
          content: item.content,
        }),
      );
      update((current) => ({ ...current, research: [...current.research, ...newItems] }));
      setRawNotes("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "通信エラーが発生しました。");
    } finally {
      setOrganizing(false);
    }
  }

  function addManualItem(category: ResearchCategory) {
    const item: ResearchItem = { id: crypto.randomUUID(), category, content: "" };
    update((current) => ({ ...current, research: [...current.research, item] }));
  }

  function updateItem(itemId: string, patch: Partial<ResearchItem>) {
    update((current) => ({
      ...current,
      research: current.research.map((r) => (r.id === itemId ? { ...r, ...patch } : r)),
    }));
  }

  function removeItem(itemId: string) {
    update((current) => ({ ...current, research: current.research.filter((r) => r.id !== itemId) }));
  }

  return (
    <PageShell
      title="リサーチ・事実確認"
      subtitle="このツールはWeb検索は行いません。調べた情報を貼り付けて整理するか、手動で追加してください。"
      backHref={`/projects/${id}`}
      backLabel="プロジェクト"
    >
      <StepNav projectId={id} />

      <div className="mb-6">
        <label htmlFor="rawNotes" className="font-mincho text-base text-plum-deep mb-1.5 block">
          調べた情報・メモを貼り付ける
        </label>
        <textarea
          id="rawNotes"
          value={rawNotes}
          onChange={(e) => setRawNotes(e.target.value)}
          placeholder="ネットで調べたこと、自分の体験、聞いた話などを自由に貼り付けてください"
          rows={5}
          className="w-full rounded-lg border border-plum/20 bg-white p-3 text-sm text-plum-deep placeholder:text-plum-deep/40 focus:outline-none focus:ring-2 focus:ring-gold/60"
        />
        <div className="mt-2">
          <SecondaryButton onClick={handleOrganize} disabled={organizing || !rawNotes.trim()}>
            {organizing ? "整理しています..." : "AIに4分類で整理してもらう"}
          </SecondaryButton>
        </div>
        {error && <ErrorBox message={error} />}
      </div>

      {CATEGORY_ORDER.map((category) => {
        const items = project.research.filter((r) => r.category === category);
        return (
          <section key={category} className="mb-6">
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-mincho text-base text-plum-deep">{CATEGORY_LABEL[category]}</h2>
              <button
                type="button"
                onClick={() => addManualItem(category)}
                className="text-xs text-plum-deep/60 hover:text-plum-deep underline"
              >
                + 手動で追加
              </button>
            </div>
            <div className="space-y-2">
              {items.map((item) => (
                <div key={item.id} className={`rounded-lg border p-3 ${CATEGORY_COLOR[category]}`}>
                  <textarea
                    value={item.content}
                    onChange={(e) => updateItem(item.id, { content: e.target.value })}
                    rows={2}
                    className="w-full bg-transparent text-sm text-plum-deep focus:outline-none resize-y"
                    placeholder="内容"
                  />
                  {category === "fact" && (
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <input
                        value={item.source ?? ""}
                        onChange={(e) => updateItem(item.id, { source: e.target.value })}
                        placeholder="情報源"
                        className="rounded border border-plum/15 bg-white/70 px-2 py-1 text-xs"
                      />
                      <input
                        value={item.url ?? ""}
                        onChange={(e) => updateItem(item.id, { url: e.target.value })}
                        placeholder="URL"
                        className="rounded border border-plum/15 bg-white/70 px-2 py-1 text-xs"
                      />
                      <input
                        value={item.publishedAt ?? ""}
                        onChange={(e) => updateItem(item.id, { publishedAt: e.target.value })}
                        placeholder="公開日"
                        className="rounded border border-plum/15 bg-white/70 px-2 py-1 text-xs"
                      />
                      <input
                        value={item.checkedAt ?? ""}
                        onChange={(e) => updateItem(item.id, { checkedAt: e.target.value })}
                        placeholder="確認日"
                        className="rounded border border-plum/15 bg-white/70 px-2 py-1 text-xs"
                      />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    className="mt-1.5 text-xs text-plum-deep/50 hover:text-red-700"
                  >
                    削除
                  </button>
                </div>
              ))}
              {items.length === 0 && <p className="text-xs text-plum-deep/40">なし</p>}
            </div>
          </section>
        );
      })}

      <PrimaryButton onClick={() => router.push(stepHref(id, "ideas"))}>次へ(アイデア生成)</PrimaryButton>
    </PageShell>
  );
}
