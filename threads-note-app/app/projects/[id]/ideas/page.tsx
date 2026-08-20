"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useProject } from "../../_lib/useProject";
import { stepHref } from "../../_lib/steps";
import { PageShell } from "../../_components/PageShell";
import { StepNav } from "../../_components/StepNav";
import { ErrorBox, PrimaryButton, SecondaryButton } from "../../_components/ui";
import type { Idea, IdeaSet } from "@/lib/projects/types";

export default function IdeasPage() {
  const { id } = useParams<{ id: string }>();
  const { project, loading, update } = useProject(id);
  const router = useRouter();
  const [instruction, setInstruction] = useState("");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading || !project) {
    return (
      <PageShell title="アイデア生成" backHref={`/projects/${id}`}>
        <p className="text-sm text-plum-deep/50">読み込み中...</p>
      </PageShell>
    );
  }

  async function handleGenerate() {
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentType: project!.contentType,
          hearing: project!.hearing,
          research: project!.research,
          instruction,
        }),
      });
      if (res.status === 401) {
        router.push("/login?next=" + encodeURIComponent(`/projects/${id}/ideas`));
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "生成に失敗しました。");
        return;
      }
      const ideas: Idea[] = data.ideas.map(
        (idea: { content: string; aim: string; merit: string; weakness: string }) => ({
          id: crypto.randomUUID(),
          ...idea,
        }),
      );
      const recommendedId = ideas[data.recommendedIndex]?.id ?? ideas[0]?.id ?? null;
      const ideaSet: IdeaSet = {
        ideas,
        recommendedId,
        recommendReason: data.recommendReason,
        selectedId: recommendedId,
      };
      update((current) => ({ ...current, ideaSet }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "通信エラーが発生しました。");
    } finally {
      setGenerating(false);
    }
  }

  function selectIdea(ideaId: string) {
    update((current) => ({
      ...current,
      ideaSet: current.ideaSet ? { ...current.ideaSet, selectedId: ideaId } : current.ideaSet,
    }));
  }

  const ideaSet = project.ideaSet;

  return (
    <PageShell
      title="アイデア生成"
      subtitle="複数案の中からAIがおすすめを1つ選びます。別の案を選ぶこともできます。"
      backHref={`/projects/${id}`}
      backLabel="プロジェクト"
    >
      <StepNav projectId={id} />

      <div className="mb-6">
        <label htmlFor="instruction" className="font-mincho text-base text-plum-deep mb-1.5 block">
          追加の指示<span className="ml-1.5 text-xs font-normal text-plum-deep/40">(任意)</span>
        </label>
        <input
          id="instruction"
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          placeholder="例: もっと初心者向けに / もっと具体的に"
          className="w-full rounded-lg border border-plum/20 bg-white p-3 text-sm text-plum-deep placeholder:text-plum-deep/40 focus:outline-none focus:ring-2 focus:ring-gold/60"
        />
        <div className="mt-2">
          <SecondaryButton onClick={handleGenerate} disabled={generating}>
            {generating ? "考えています..." : ideaSet ? "もう一度3案出す" : "アイデアを3案出す"}
          </SecondaryButton>
        </div>
        {error && <ErrorBox message={error} />}
      </div>

      {ideaSet && (
        <div className="space-y-3 mb-8">
          {ideaSet.ideas.map((idea) => {
            const isRecommended = idea.id === ideaSet.recommendedId;
            const isSelected = idea.id === ideaSet.selectedId;
            return (
              <div
                key={idea.id}
                className={`rounded-lg border p-4 ${
                  isSelected ? "border-plum bg-plum/5 shadow-sm" : "border-plum/15 bg-white"
                }`}
              >
                {isRecommended && (
                  <span className="inline-block mb-2 rounded-full bg-gold/20 px-2.5 py-0.5 text-xs font-medium text-plum-deep">
                    AIのおすすめ
                  </span>
                )}
                <p className="text-sm text-plum-deep font-medium whitespace-pre-wrap">{idea.content}</p>
                <dl className="mt-2 space-y-1 text-xs text-plum-deep/70">
                  <div>
                    <dt className="inline font-medium">狙い: </dt>
                    <dd className="inline">{idea.aim}</dd>
                  </div>
                  <div>
                    <dt className="inline font-medium">メリット: </dt>
                    <dd className="inline">{idea.merit}</dd>
                  </div>
                  <div>
                    <dt className="inline font-medium">弱点: </dt>
                    <dd className="inline">{idea.weakness}</dd>
                  </div>
                </dl>
                {isRecommended && (
                  <p className="mt-2 text-xs text-plum-deep/60 italic">なぜおすすめか: {ideaSet.recommendReason}</p>
                )}
                <button
                  type="button"
                  onClick={() => selectIdea(idea.id)}
                  disabled={isSelected}
                  className={`mt-3 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    isSelected
                      ? "bg-plum text-gold-light cursor-default"
                      : "border border-plum/20 text-plum-deep hover:border-gold/60"
                  }`}
                >
                  {isSelected ? "選択中" : "この案を選ぶ"}
                </button>
              </div>
            );
          })}
        </div>
      )}

      <PrimaryButton onClick={() => router.push(stepHref(id, "content"))} disabled={!ideaSet?.selectedId}>
        次へ(制作)
      </PrimaryButton>
    </PageShell>
  );
}
