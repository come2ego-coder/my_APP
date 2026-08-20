"use client";

import { useCallback, useEffect, useState } from "react";
import { getProject, saveProject } from "@/lib/projects/store";
import type { Project } from "@/lib/projects/types";

// 各STEP画面共通のプロジェクト読み込み・保存フック。
export function useProject(id: string) {
  const [project, setProject] = useState<Project | null | undefined>(undefined);

  const reload = useCallback(async () => {
    const p = await getProject(id);
    setProject(p);
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from IndexedDB after mount
    reload();
  }, [reload]);

  const update = useCallback(
    async (updater: (current: Project) => Project) => {
      setProject((current) => {
        if (!current) return current;
        const next = updater(current);
        saveProject(next);
        return next;
      });
    },
    [],
  );

  return { project, loading: project === undefined, notFound: project === null, update, reload };
}
