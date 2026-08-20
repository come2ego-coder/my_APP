"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { listProjects } from "@/lib/projects/store";
import type { Project, ProjectStatus } from "@/lib/projects/types";
import { getContentType } from "@/lib/projects/contentTypes";
import { EmptyState } from "./_components/ui";

const STATUS_LABEL: Record<ProjectStatus, string> = {
  drafting: "制作中",
  posted: "投稿済み",
  verifying: "検証待ち",
  analyzed: "分析済み",
};

const STATUS_COLOR: Record<ProjectStatus, string> = {
  drafting: "bg-plum/10 text-plum-deep",
  posted: "bg-gold/20 text-plum-deep",
  verifying: "bg-amber-100 text-amber-800",
  analyzed: "bg-emerald-100 text-emerald-800",
};

type Filter = "all" | ProjectStatus;

export default function ProjectsDashboard() {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    listProjects().then(setProjects);
  }, []);

  const counts = useMemo(() => {
    const base: Record<ProjectStatus, number> = { drafting: 0, posted: 0, verifying: 0, analyzed: 0 };
    for (const p of projects ?? []) base[p.status]++;
    return base;
  }, [projects]);

  const visible = useMemo(() => {
    if (!projects) return [];
    if (filter === "all") return projects;
    return projects.filter((p) => p.status === filter);
  }, [projects, filter]);

  return (
    <main className="flex-1 w-full max-w-2xl mx-auto px-4 py-8 sm:py-12">
      <header className="mb-6">
        <h1 className="font-mincho text-2xl sm:text-3xl font-bold text-plum-deep tracking-wide">
          コンテンツ制作ツール
        </h1>
        <div className="mt-2 h-[3px] w-12 bg-gold rounded-full" />
        <p className="mt-3 text-sm text-plum-deep/70">
          考える→作る→疑う→確かめる→改善する、を1つずつ進めます
        </p>
      </header>

      <Link
        href="/projects/new"
        className="block w-full rounded-lg bg-plum text-gold-light font-medium py-3.5 text-center shadow-md transition-opacity hover:opacity-90 mb-8"
      >
        + 新しく作る
      </Link>

      <section className="mb-8">
        <div className="grid grid-cols-2 gap-2">
          <StatTile
            label="制作中"
            count={counts.drafting}
            active={filter === "drafting"}
            onClick={() => setFilter(filter === "drafting" ? "all" : "drafting")}
          />
          <StatTile
            label="投稿済み"
            count={counts.posted}
            active={filter === "posted"}
            onClick={() => setFilter(filter === "posted" ? "all" : "posted")}
          />
          <StatTile
            label="検証待ち"
            count={counts.verifying}
            active={filter === "verifying"}
            onClick={() => setFilter(filter === "verifying" ? "all" : "verifying")}
          />
          <Link
            href="/patterns"
            className="rounded-lg border border-gold/40 bg-white p-4 text-center hover:border-gold transition-colors"
          >
            <div className="font-mincho text-2xl text-plum-deep">🏆</div>
            <div className="text-xs text-plum-deep/70 mt-1">勝ちパターン一覧</div>
          </Link>
        </div>
      </section>

      <section>
        <h2 className="font-mincho text-lg text-plum-deep mb-3">
          {filter === "all" ? "最近のプロジェクト" : `${STATUS_LABEL[filter]}のプロジェクト`}
        </h2>

        {projects === null && <p className="text-sm text-plum-deep/50">読み込み中...</p>}

        {projects !== null && visible.length === 0 && (
          <EmptyState>まだプロジェクトがありません。「新しく作る」から始めましょう。</EmptyState>
        )}

        <ul className="space-y-2">
          {visible.map((project) => (
            <li key={project.id}>
              <Link
                href={`/projects/${project.id}`}
                className="flex items-center justify-between rounded-lg border border-plum/15 bg-white p-4 hover:border-gold/60 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-plum-deep truncate">{project.title}</p>
                  <p className="text-xs text-plum-deep/50 mt-0.5">
                    {getContentType(project.contentType).label} ・{" "}
                    {new Date(project.updatedAt).toLocaleDateString("ja-JP")}
                  </p>
                </div>
                <span
                  className={`ml-3 shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_COLOR[project.status]}`}
                >
                  {STATUS_LABEL[project.status]}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

function StatTile({
  label,
  count,
  active,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg border p-4 text-center transition-colors ${
        active ? "border-plum bg-plum text-gold-light" : "border-plum/15 bg-white hover:border-gold/60"
      }`}
    >
      <div className="font-mincho text-2xl">{count}</div>
      <div className={`text-xs mt-1 ${active ? "text-gold-light/80" : "text-plum-deep/70"}`}>{label}</div>
    </button>
  );
}
