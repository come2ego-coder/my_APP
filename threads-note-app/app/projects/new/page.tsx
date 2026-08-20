"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CONTENT_TYPES } from "@/lib/projects/contentTypes";
import { createEmptyProject } from "@/lib/projects/types";
import { saveProject } from "@/lib/projects/store";
import { PageShell } from "../_components/PageShell";
import { PrimaryButton } from "../_components/ui";
import type { ContentTypeId } from "@/lib/projects/types";

export default function NewProjectPage() {
  const [selected, setSelected] = useState<ContentTypeId | null>(null);
  const [title, setTitle] = useState("");
  const [creating, setCreating] = useState(false);
  const router = useRouter();

  async function handleCreate() {
    if (!selected) return;
    setCreating(true);
    const type = CONTENT_TYPES.find((c) => c.id === selected)!;
    const project = createEmptyProject(
      selected,
      title.trim() || `${type.label} (${new Date().toLocaleDateString("ja-JP")})`,
    );
    await saveProject(project);
    router.push(`/projects/${project.id}/hearing`);
  }

  return (
    <PageShell title="今日は何を作りますか？" backHref="/projects">
      <div className="grid grid-cols-2 gap-2 mb-6">
        {CONTENT_TYPES.map((type) => {
          const isSelected = type.id === selected;
          return (
            <button
              key={type.id}
              type="button"
              onClick={() => setSelected(type.id)}
              className={`rounded-lg border p-4 text-left transition-colors ${
                isSelected
                  ? "bg-plum text-gold-light border-plum shadow-sm"
                  : "bg-white text-plum-deep border-plum/20 hover:border-gold/60"
              }`}
            >
              <div className="font-medium text-sm">{type.label}</div>
              <div className={`text-xs mt-1 ${isSelected ? "text-gold-light/80" : "text-plum-deep/50"}`}>
                {type.description}
              </div>
            </button>
          );
        })}
      </div>

      {selected && (
        <div className="mb-6">
          <label htmlFor="title" className="font-mincho text-base text-plum-deep mb-1.5 block">
            プロジェクト名<span className="ml-1.5 text-xs font-normal text-plum-deep/40">(任意)</span>
          </label>
          <input
            id="title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="未入力の場合は自動でつけます"
            className="w-full rounded-lg border border-plum/20 bg-white p-3 text-sm text-plum-deep placeholder:text-plum-deep/40 focus:outline-none focus:ring-2 focus:ring-gold/60"
          />
        </div>
      )}

      <PrimaryButton onClick={handleCreate} disabled={!selected} loading={creating} loadingLabel="作成しています...">
        この内容で作る
      </PrimaryButton>
    </PageShell>
  );
}
