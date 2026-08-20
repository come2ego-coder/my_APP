"use client";

import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useProject } from "../_lib/useProject";
import { STEPS } from "../_lib/steps";
import { getContentType } from "@/lib/projects/contentTypes";
import { deleteProject } from "@/lib/projects/store";
import { PageShell } from "../_components/PageShell";
import { SecondaryButton } from "../_components/ui";

export default function ProjectHubPage() {
  const { id } = useParams<{ id: string }>();
  const { project, loading, notFound } = useProject(id);
  const router = useRouter();

  if (loading) {
    return (
      <PageShell title="読み込み中..." backHref="/projects">
        <p className="text-sm text-plum-deep/50">少々お待ちください</p>
      </PageShell>
    );
  }
  if (notFound || !project) {
    return (
      <PageShell title="見つかりません" backHref="/projects">
        <p className="text-sm text-plum-deep/70">このプロジェクトは存在しないか削除されています。</p>
      </PageShell>
    );
  }

  const type = getContentType(project.contentType);

  const progress = {
    hearing: Object.values(project.hearing).some((v) => v.trim()),
    research: project.research.length > 0,
    ideas: !!project.ideaSet,
    content: project.versions.length > 0,
    performance: !!project.performance,
    analysis: !!project.analysis,
  };

  async function handleDelete() {
    if (!confirm("このプロジェクトを削除します。よろしいですか？")) return;
    await deleteProject(id);
    router.push("/projects");
  }

  return (
    <PageShell title={project.title} subtitle={type.label} backHref="/projects" backLabel="ダッシュボード">
      <ul className="space-y-2 mb-8">
        {STEPS.map((step, i) => (
          <li key={step.key}>
            <Link
              href={`/projects/${id}/${step.path}`}
              className="flex items-center justify-between rounded-lg border border-plum/15 bg-white p-4 hover:border-gold/60 transition-colors"
            >
              <span className="flex items-center gap-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-plum/10 text-xs text-plum-deep/70">
                  {i + 1}
                </span>
                <span className="text-sm font-medium text-plum-deep">{step.label}</span>
              </span>
              <span className="text-xs text-plum-deep/50">
                {progress[step.key] ? "入力あり" : "未入力"}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <SecondaryButton onClick={handleDelete}>このプロジェクトを削除する</SecondaryButton>
    </PageShell>
  );
}
