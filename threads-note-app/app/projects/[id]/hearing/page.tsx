"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useProject } from "../../_lib/useProject";
import { stepHref } from "../../_lib/steps";
import { PageShell } from "../../_components/PageShell";
import { StepNav } from "../../_components/StepNav";
import { Field } from "../../_components/Field";
import { ErrorBox, PrimaryButton, SecondaryButton } from "../../_components/ui";
import type { Hearing } from "@/lib/projects/types";

const FIELDS: { key: keyof Hearing; label: string; hint?: string; rows?: number }[] = [
  { key: "audience", label: "誰に届けるか" },
  { key: "purpose", label: "目的" },
  { key: "theme", label: "テーマ" },
  { key: "keyMessage", label: "一番伝えたいこと" },
  { key: "experience", label: "自分の経験" },
  { key: "achievements", label: "実績" },
  { key: "mustInclude", label: "絶対に入れたい内容" },
  { key: "avoid", label: "避けたい表現" },
  { key: "reference", label: "参考情報", rows: 4 },
];

export default function HearingPage() {
  const { id } = useParams<{ id: string }>();
  const { project, loading, update } = useProject(id);
  const router = useRouter();
  const [checking, setChecking] = useState(false);
  const [questions, setQuestions] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (loading || !project) {
    return (
      <PageShell title="ヒアリング" backHref={`/projects/${id}`}>
        <p className="text-sm text-plum-deep/50">読み込み中...</p>
      </PageShell>
    );
  }

  function handleChange(key: keyof Hearing, value: string) {
    update((current) => ({ ...current, hearing: { ...current.hearing, [key]: value } }));
  }

  async function handleCheck() {
    setChecking(true);
    setError(null);
    setQuestions(null);
    try {
      const res = await fetch("/api/ai/hearing-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentType: project!.contentType, hearing: project!.hearing }),
      });
      if (res.status === 401) {
        router.push("/login?next=" + encodeURIComponent(`/projects/${id}/hearing`));
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "確認に失敗しました。");
        return;
      }
      setQuestions(data.questions ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "通信エラーが発生しました。");
    } finally {
      setChecking(false);
    }
  }

  return (
    <PageShell
      title="制作前ヒアリング"
      subtitle="埋めた分だけAIが参考にします。すべて任意項目です。"
      backHref={`/projects/${id}`}
      backLabel="プロジェクト"
    >
      <StepNav projectId={id} />

      {FIELDS.map((f) => (
        <Field
          key={f.key}
          id={f.key}
          label={f.label}
          rows={f.rows}
          value={project.hearing[f.key]}
          onChange={(v) => handleChange(f.key, v)}
        />
      ))}

      <div className="mb-6">
        <SecondaryButton onClick={handleCheck} disabled={checking}>
          {checking ? "確認しています..." : "AIに不足がないか確認してもらう"}
        </SecondaryButton>
        {questions !== null && questions.length === 0 && (
          <p className="mt-2 text-sm text-emerald-700">大きな不足はなさそうです。次に進めます。</p>
        )}
        {questions !== null && questions.length > 0 && (
          <div className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <p className="font-medium mb-1">この内容も分かると質が上がりそうです:</p>
            <ul className="list-disc list-inside space-y-0.5">
              {questions.map((q, i) => (
                <li key={i}>{q}</li>
              ))}
            </ul>
          </div>
        )}
        {error && <ErrorBox message={error} />}
      </div>

      <PrimaryButton onClick={() => router.push(stepHref(id, "research"))}>次へ(リサーチ)</PrimaryButton>
    </PageShell>
  );
}
