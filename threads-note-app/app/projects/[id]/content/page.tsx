"use client";

import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useProject } from "../../_lib/useProject";
import { stepHref } from "../../_lib/steps";
import { getContentType } from "@/lib/projects/contentTypes";
import { PageShell } from "../../_components/PageShell";
import { StepNav } from "../../_components/StepNav";
import { Card, ErrorBox, PrimaryButton, SecondaryButton } from "../../_components/ui";
import type { ContentVersion, CritiqueIssue, CritiqueResult } from "@/lib/projects/types";

const CRITIQUE_CATEGORY_LABEL: Record<CritiqueIssue["category"], string> = {
  fact: "事実誤認",
  assertion: "根拠のない断定",
  logic: "論理矛盾",
  duplication: "重複",
  clarity: "分かりにくさ",
  audience_mismatch: "ターゲットとのズレ",
  abstract: "抽象的すぎる",
  weak_opening: "冒頭の弱さ",
  drop_off: "離脱しそうな箇所",
  cta: "CTAの不自然さ",
  exaggeration: "誇張表現",
};

export default function ContentPage() {
  const { id } = useParams<{ id: string }>();
  const { project, loading, update } = useProject(id);
  const router = useRouter();

  const [generating, setGenerating] = useState(false);
  const [critiquing, setCritiquing] = useState(false);
  const [refining, setRefining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [targetIds, setTargetIds] = useState<string[]>([]);
  const [instruction, setInstruction] = useState("");
  const [copied, setCopied] = useState(false);

  const type = project ? getContentType(project.contentType) : null;
  const currentVersion = project && project.versions.length > 0 ? project.versions[project.versions.length - 1] : null;
  const currentCritique = useMemo(() => {
    if (!project || !currentVersion) return null;
    const list = project.critiques.filter((c) => c.versionId === currentVersion.id);
    return list.length > 0 ? list[list.length - 1] : null;
  }, [project, currentVersion]);

  if (loading || !project || !type) {
    return (
      <PageShell title="制作" backHref={`/projects/${id}`}>
        <p className="text-sm text-plum-deep/50">読み込み中...</p>
      </PageShell>
    );
  }

  const idea = project.ideaSet?.ideas.find((i) => i.id === project.ideaSet?.selectedId);

  async function handleGenerateInitial() {
    if (!idea) {
      setError("先にアイデアを選んでください。");
      return;
    }
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentType: project!.contentType,
          hearing: project!.hearing,
          research: project!.research,
          idea,
        }),
      });
      if (res.status === 401) {
        router.push("/login?next=" + encodeURIComponent(`/projects/${id}/content`));
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "生成に失敗しました。");
        return;
      }
      const version: ContentVersion = {
        id: crypto.randomUUID(),
        version: 1,
        sections: data.sections,
        createdAt: new Date().toISOString(),
        note: "初稿",
      };
      update((current) => ({ ...current, versions: [...current.versions, version] }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "通信エラーが発生しました。");
    } finally {
      setGenerating(false);
    }
  }

  async function handleCritique() {
    if (!currentVersion) return;
    setCritiquing(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/critique", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentType: project!.contentType,
          sections: currentVersion.sections,
          hearing: project!.hearing,
        }),
      });
      if (res.status === 401) {
        router.push("/login?next=" + encodeURIComponent(`/projects/${id}/content`));
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "チェックに失敗しました。");
        return;
      }
      const result: CritiqueResult = {
        id: crypto.randomUUID(),
        versionId: currentVersion.id,
        issues: data.issues,
        createdAt: new Date().toISOString(),
      };
      update((current) => ({ ...current, critiques: [...current.critiques, result] }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "通信エラーが発生しました。");
    } finally {
      setCritiquing(false);
    }
  }

  function toggleTarget(sectionId: string) {
    setTargetIds((cur) => (cur.includes(sectionId) ? cur.filter((s) => s !== sectionId) : [...cur, sectionId]));
  }

  function prefillFromCritique() {
    if (!currentCritique) return;
    setInstruction(
      currentCritique.issues.map((issue) => `・${issue.point}→${issue.suggestion}`).join("\n"),
    );
  }

  async function handleRefine() {
    if (!currentVersion || targetIds.length === 0 || !instruction.trim()) return;
    setRefining(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/content/refine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentType: project!.contentType,
          sections: currentVersion.sections,
          targetSectionIds: targetIds,
          instruction,
        }),
      });
      if (res.status === 401) {
        router.push("/login?next=" + encodeURIComponent(`/projects/${id}/content`));
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "修正に失敗しました。");
        return;
      }
      const version: ContentVersion = {
        id: crypto.randomUUID(),
        version: project!.versions.length + 1,
        sections: data.sections,
        createdAt: new Date().toISOString(),
        note: instruction,
      };
      update((current) => ({ ...current, versions: [...current.versions, version] }));
      setInstruction("");
      setTargetIds([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "通信エラーが発生しました。");
    } finally {
      setRefining(false);
    }
  }

  function restoreVersion(v: ContentVersion) {
    const restored: ContentVersion = {
      id: crypto.randomUUID(),
      version: project!.versions.length + 1,
      sections: { ...v.sections },
      createdAt: new Date().toISOString(),
      note: `Version ${v.version} の内容に戻す`,
    };
    update((current) => ({ ...current, versions: [...current.versions, restored] }));
  }

  async function handleCopy() {
    if (!currentVersion || !type) return;
    const text = type.sections.map((s) => currentVersion.sections[s.id] ?? "").join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("コピーに失敗しました。手動で選択してコピーしてください。");
    }
  }

  return (
    <PageShell title="制作・批判的チェック" backHref={`/projects/${id}`} backLabel="プロジェクト">
      <StepNav projectId={id} />

      {!currentVersion && (
        <Card>
          {idea ? (
            <>
              <p className="text-sm text-plum-deep/70 mb-3">
                選択中のアイデアをもとに、{type.label}の初稿を作ります。
              </p>
              <PrimaryButton onClick={handleGenerateInitial} loading={generating} loadingLabel="作っています...">
                初稿を作る
              </PrimaryButton>
            </>
          ) : (
            <p className="text-sm text-plum-deep/70">
              先に「アイデア」STEPで案を選んでください。
            </p>
          )}
        </Card>
      )}

      {error && <ErrorBox message={error} />}

      {currentVersion && (
        <>
          <section className="mb-6">
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-mincho text-lg text-plum-deep">現在の文章(Version {currentVersion.version})</h2>
              <button type="button" onClick={handleCopy} className="text-xs text-plum-deep/60 hover:text-plum-deep underline">
                {copied ? "コピーしました" : "全文コピー"}
              </button>
            </div>
            <div className="space-y-3">
              {type.sections.map((s) => (
                <Card key={s.id}>
                  <p className="text-xs font-medium text-plum-deep/50 mb-1">{s.label}</p>
                  <p className="text-sm text-plum-deep whitespace-pre-wrap leading-relaxed">
                    {currentVersion.sections[s.id] || "(未生成)"}
                  </p>
                </Card>
              ))}
            </div>
          </section>

          <section className="mb-6">
            <h2 className="font-mincho text-lg text-plum-deep mb-2">批判的チェック</h2>
            <SecondaryButton onClick={handleCritique} disabled={critiquing}>
              {critiquing ? "チェックしています..." : "AIにチェックしてもらう"}
            </SecondaryButton>

            {currentCritique && (
              <div className="mt-3 space-y-2">
                {currentCritique.issues.length === 0 && (
                  <p className="text-sm text-emerald-700">大きな問題は見つかりませんでした。</p>
                )}
                {currentCritique.issues.map((issue, i) => (
                  <div key={i} className="rounded-lg border border-amber-300 bg-amber-50 p-3">
                    <span className="inline-block mb-1 rounded-full bg-amber-200 px-2 py-0.5 text-[11px] font-medium text-amber-900">
                      {CRITIQUE_CATEGORY_LABEL[issue.category]}
                    </span>
                    <p className="text-sm text-plum-deep font-medium">{issue.point}</p>
                    <p className="text-xs text-plum-deep/70 mt-1">理由: {issue.reason}</p>
                    <p className="text-xs text-plum-deep/70 mt-1">修正案: {issue.suggestion}</p>
                  </div>
                ))}
                {currentCritique.issues.length > 0 && (
                  <button
                    type="button"
                    onClick={prefillFromCritique}
                    className="text-xs text-plum-deep/60 hover:text-plum-deep underline"
                  >
                    この指摘を下の修正指示に入れる
                  </button>
                )}
              </div>
            )}
          </section>

          <section className="mb-8">
            <h2 className="font-mincho text-lg text-plum-deep mb-2">部分修正(壁打ち)</h2>
            <p className="text-xs text-plum-deep/60 mb-2">
              直したい箇所だけを選んでから指示してください。選ばなかった箇所は変更されません。
            </p>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {type.sections.map((s) => {
                const isTarget = targetIds.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleTarget(s.id)}
                    className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
                      isTarget
                        ? "bg-plum text-gold-light border-plum"
                        : "bg-white text-plum-deep/70 border-plum/20 hover:border-gold/60"
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
            <textarea
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder="例: もっと具体的に / 50代初心者にも分かるように / この文章は残して冒頭だけ変えて"
              rows={3}
              className="w-full rounded-lg border border-plum/20 bg-white p-3 text-sm text-plum-deep placeholder:text-plum-deep/40 focus:outline-none focus:ring-2 focus:ring-gold/60"
            />
            <div className="mt-2">
              <SecondaryButton onClick={handleRefine} disabled={refining || targetIds.length === 0 || !instruction.trim()}>
                {refining ? "修正しています..." : "選んだ箇所を修正する"}
              </SecondaryButton>
            </div>
          </section>

          {project.versions.length > 1 && (
            <section className="mb-8">
              <h2 className="font-mincho text-lg text-plum-deep mb-2">バージョン履歴</h2>
              <ul className="space-y-2">
                {[...project.versions].reverse().map((v) => (
                  <li key={v.id} className="rounded-lg border border-plum/15 bg-white p-3 flex items-center justify-between">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-plum-deep">Version {v.version}</p>
                      <p className="text-xs text-plum-deep/50 truncate">{v.note || "-"}</p>
                    </div>
                    {v.id !== currentVersion.id && (
                      <button
                        type="button"
                        onClick={() => restoreVersion(v)}
                        className="ml-3 shrink-0 text-xs text-plum-deep/60 hover:text-plum-deep underline"
                      >
                        これに戻す
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <PrimaryButton onClick={() => router.push(stepHref(id, "performance"))}>次へ(投稿結果入力)</PrimaryButton>
        </>
      )}
    </PageShell>
  );
}
