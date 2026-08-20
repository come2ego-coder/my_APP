"use client";

import { useParams, useRouter } from "next/navigation";
import { useProject } from "../../_lib/useProject";
import { stepHref } from "../../_lib/steps";
import { PageShell } from "../../_components/PageShell";
import { StepNav } from "../../_components/StepNav";
import { PrimaryButton } from "../../_components/ui";
import type { Performance } from "@/lib/projects/types";

const NUMERIC_FIELDS: { key: keyof Performance; label: string; suffix?: string }[] = [
  { key: "plays", label: "再生数" },
  { key: "reach", label: "リーチ" },
  { key: "skipRate", label: "スキップ率", suffix: "%" },
  { key: "avgWatchTime", label: "平均視聴時間", suffix: "秒" },
  { key: "saves", label: "保存" },
  { key: "shares", label: "シェア" },
  { key: "comments", label: "コメント" },
  { key: "profileAccess", label: "プロフィールアクセス" },
  { key: "follows", label: "フォロー" },
  { key: "linkClicks", label: "リンククリック" },
  { key: "sales", label: "売上", suffix: "円" },
];

function computeDerived(p: Performance): { label: string; value: string }[] {
  const results: { label: string; value: string }[] = [];
  if (p.saves !== undefined && p.plays !== undefined && p.plays > 0) {
    results.push({ label: "保存率(保存÷再生数)", value: `${((p.saves / p.plays) * 100).toFixed(1)}%` });
  }
  if (p.follows !== undefined && p.profileAccess !== undefined && p.profileAccess > 0) {
    results.push({
      label: "フォロー転換率(フォロー÷プロフィールアクセス)",
      value: `${((p.follows / p.profileAccess) * 100).toFixed(1)}%`,
    });
  }
  if (p.linkClicks !== undefined && p.profileAccess !== undefined && p.profileAccess > 0) {
    results.push({
      label: "リンククリック率(リンククリック÷プロフィールアクセス)",
      value: `${((p.linkClicks / p.profileAccess) * 100).toFixed(1)}%`,
    });
  }
  const engagement = [p.saves, p.shares, p.comments].filter((v) => v !== undefined) as number[];
  if (engagement.length > 0 && p.reach !== undefined && p.reach > 0) {
    const sum = engagement.reduce((a, b) => a + b, 0);
    results.push({ label: "エンゲージメント率((保存+シェア+コメント)÷リーチ)", value: `${((sum / p.reach) * 100).toFixed(1)}%` });
  }
  return results;
}

export default function PerformancePage() {
  const { id } = useParams<{ id: string }>();
  const { project, loading, update } = useProject(id);
  const router = useRouter();

  if (loading || !project) {
    return (
      <PageShell title="投稿結果入力" backHref={`/projects/${id}`}>
        <p className="text-sm text-plum-deep/50">読み込み中...</p>
      </PageShell>
    );
  }

  const performance: Performance = project.performance ?? { postedAt: "" };

  function setField(patch: Partial<Performance>) {
    update((current) => {
      const nextPerformance: Performance = { ...(current.performance ?? { postedAt: "" }), ...patch };
      const hasMetrics = NUMERIC_FIELDS.some((f) => nextPerformance[f.key] !== undefined);
      const nextStatus = hasMetrics ? "verifying" : nextPerformance.postedAt ? "posted" : current.status;
      return { ...current, performance: nextPerformance, status: nextStatus };
    });
  }

  const derived = computeDerived(performance);

  return (
    <PageShell
      title="投稿結果入力"
      subtitle="分からない項目は空欄のままで大丈夫です。分母が不明な指標は自動計算しません。"
      backHref={`/projects/${id}`}
      backLabel="プロジェクト"
    >
      <StepNav projectId={id} />

      <div className="mb-4">
        <label htmlFor="postedAt" className="font-mincho text-base text-plum-deep mb-1.5 block">
          投稿日
        </label>
        <input
          id="postedAt"
          type="date"
          value={performance.postedAt}
          onChange={(e) => setField({ postedAt: e.target.value })}
          className="w-full rounded-lg border border-plum/20 bg-white p-3 text-sm text-plum-deep focus:outline-none focus:ring-2 focus:ring-gold/60"
        />
      </div>

      <div className="grid grid-cols-2 gap-3 mb-6">
        {NUMERIC_FIELDS.map((f) => (
          <div key={f.key}>
            <label htmlFor={f.key} className="text-xs font-medium text-plum-deep/70 mb-1 block">
              {f.label}
              {f.suffix ? `(${f.suffix})` : ""}
            </label>
            <input
              id={f.key}
              type="number"
              inputMode="decimal"
              value={performance[f.key] ?? ""}
              onChange={(e) =>
                setField({ [f.key]: e.target.value === "" ? undefined : Number(e.target.value) } as Partial<Performance>)
              }
              placeholder="未入力"
              className="w-full rounded-lg border border-plum/20 bg-white p-2.5 text-sm text-plum-deep placeholder:text-plum-deep/30 focus:outline-none focus:ring-2 focus:ring-gold/60"
            />
          </div>
        ))}
      </div>

      {derived.length > 0 && (
        <section className="mb-6">
          <h2 className="font-mincho text-base text-plum-deep mb-2">自動計算</h2>
          <ul className="space-y-1">
            {derived.map((d) => (
              <li key={d.label} className="flex items-center justify-between rounded-lg border border-gold/30 bg-white px-3 py-2 text-sm">
                <span className="text-plum-deep/70">{d.label}</span>
                <span className="font-medium text-plum-deep">{d.value}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <PrimaryButton onClick={() => router.push(stepHref(id, "analysis"))} disabled={!performance.postedAt}>
        次へ(AI分析)
      </PrimaryButton>
    </PageShell>
  );
}
