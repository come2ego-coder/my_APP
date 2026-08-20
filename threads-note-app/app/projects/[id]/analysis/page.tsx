"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useProject } from "../../_lib/useProject";
import { PageShell } from "../../_components/PageShell";
import { StepNav } from "../../_components/StepNav";
import { Card, ErrorBox, PrimaryButton, SecondaryButton } from "../../_components/ui";
import { getContentType } from "@/lib/projects/contentTypes";
import { saveWinningPattern } from "@/lib/projects/store";
import type { Analysis, WinningPattern } from "@/lib/projects/types";

export default function AnalysisPage() {
  const { id } = useParams<{ id: string }>();
  const { project, loading, update } = useProject(id);
  const router = useRouter();
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const currentVersion = project && project.versions.length > 0 ? project.versions[project.versions.length - 1] : null;

  if (loading || !project) {
    return (
      <PageShell title="AI分析・改善提案" backHref={`/projects/${id}`}>
        <p className="text-sm text-plum-deep/50">読み込み中...</p>
      </PageShell>
    );
  }

  async function handleAnalyze() {
    if (!currentVersion || !project!.performance) return;
    setAnalyzing(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentType: project!.contentType,
          sections: currentVersion.sections,
          hearing: project!.hearing,
          performance: project!.performance,
        }),
      });
      if (res.status === 401) {
        router.push("/login?next=" + encodeURIComponent(`/projects/${id}/analysis`));
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "分析に失敗しました。");
        return;
      }
      const analysis: Analysis = {
        insight: data.insight,
        nextImprovement: data.nextImprovement,
        nextImprovementReason: data.nextImprovementReason,
        createdAt: new Date().toISOString(),
      };
      update((current) => ({ ...current, analysis, status: "analyzed" }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "通信エラーが発生しました。");
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleSavePattern() {
    if (!project || !currentVersion) return;
    setSaving(true);
    try {
      const type = getContentType(project.contentType);
      const idea = project.ideaSet?.ideas.find((i) => i.id === project.ideaSet?.selectedId);
      const pattern: WinningPattern = {
        id: crypto.randomUUID(),
        projectId: project.id,
        theme: project.hearing.theme || project.title,
        target: project.hearing.audience,
        hook: currentVersion.sections["hook"] ?? currentVersion.sections["title"] ?? "",
        structure: type.sections.map((s) => s.label).join(" → "),
        cta: currentVersion.sections["cta"] ?? "",
        finalText: type.sections.map((s) => `[${s.label}]\n${currentVersion.sections[s.id] ?? ""}`).join("\n\n"),
        performanceSummary: JSON.stringify(project.performance ?? {}),
        improvementHistory: project.versions.map((v) => `Version ${v.version}: ${v.note ?? ""}`).join("\n"),
        promptsUsed: idea ? `${idea.content}` : "",
        reason,
        savedAt: new Date().toISOString(),
      };
      await saveWinningPattern(pattern);
      update((current) => ({ ...current, savedAsPatternId: pattern.id }));
      setSaved(true);
      setShowSaveForm(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <PageShell title="AI分析・改善提案" backHref={`/projects/${id}`} backLabel="プロジェクト">
      <StepNav projectId={id} />

      {!project.performance && (
        <Card>
          <p className="text-sm text-plum-deep/70">先に「結果入力」STEPで投稿結果を入力してください。</p>
        </Card>
      )}

      {project.performance && !project.analysis && (
        <Card>
          <p className="text-sm text-plum-deep/70 mb-3">入力された数字をもとにAIが分析します。</p>
          <PrimaryButton onClick={handleAnalyze} loading={analyzing} loadingLabel="分析しています...">
            AIに分析してもらう
          </PrimaryButton>
        </Card>
      )}

      {error && <ErrorBox message={error} />}

      {project.analysis && (
        <>
          <section className="mb-6 space-y-3">
            <InsightBlock title="数字から確認できる事実" items={project.analysis.insight.facts} color="border-plum/20" />
            <InsightBlock title="良かった点" items={project.analysis.insight.good} color="border-emerald-300 bg-emerald-50" />
            <InsightBlock title="悪かった点" items={project.analysis.insight.bad} color="border-red-300 bg-red-50" />
            <InsightBlock title="考えられる原因(仮説)" items={project.analysis.insight.hypotheses} color="border-amber-300 bg-amber-50" />
            <InsightBlock title="判断できないこと" items={project.analysis.insight.unknown} color="border-plum/15 bg-white" />
          </section>

          <section className="mb-8">
            <h2 className="font-mincho text-lg text-plum-deep mb-2">次に検証する改善点(1つ)</h2>
            <Card>
              <p className="text-sm font-medium text-plum-deep">{project.analysis.nextImprovement}</p>
              <p className="mt-2 text-xs text-plum-deep/60">なぜこれを選んだか: {project.analysis.nextImprovementReason}</p>
            </Card>
          </section>

          <section className="mb-8">
            <h2 className="font-mincho text-lg text-plum-deep mb-2">勝ちパターン</h2>
            {project.savedAsPatternId || saved ? (
              <p className="text-sm text-emerald-700">勝ちパターンとして保存しました。</p>
            ) : showSaveForm ? (
              <div>
                <label htmlFor="reason" className="text-xs font-medium text-plum-deep/70 mb-1 block">
                  良かったと判断した理由
                </label>
                <textarea
                  id="reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                  className="w-full rounded-lg border border-plum/20 bg-white p-3 text-sm text-plum-deep mb-2 focus:outline-none focus:ring-2 focus:ring-gold/60"
                  placeholder="例: 冒頭を体験談にしたら保存率が上がった"
                />
                <PrimaryButton onClick={handleSavePattern} loading={saving} loadingLabel="保存しています...">
                  保存する
                </PrimaryButton>
              </div>
            ) : (
              <SecondaryButton onClick={() => setShowSaveForm(true)}>勝ちパターンとして保存する</SecondaryButton>
            )}
            <p className="mt-2 text-xs text-plum-deep/50">
              ※過去に成功したパターンが次も成功するとは限りません。参考として活用してください。
            </p>
          </section>
        </>
      )}
    </PageShell>
  );
}

function InsightBlock({ title, items, color }: { title: string; items: string[]; color: string }) {
  if (!items || items.length === 0) return null;
  return (
    <div className={`rounded-lg border p-3 ${color}`}>
      <p className="text-xs font-medium text-plum-deep/70 mb-1.5">{title}</p>
      <ul className="list-disc list-inside space-y-0.5">
        {items.map((item, i) => (
          <li key={i} className="text-sm text-plum-deep">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
