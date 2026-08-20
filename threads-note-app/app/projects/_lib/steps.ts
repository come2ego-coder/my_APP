export type StepKey =
  | "hearing"
  | "research"
  | "ideas"
  | "content"
  | "performance"
  | "analysis";

export const STEPS: { key: StepKey; label: string; path: string }[] = [
  { key: "hearing", label: "ヒアリング", path: "hearing" },
  { key: "research", label: "リサーチ", path: "research" },
  { key: "ideas", label: "アイデア", path: "ideas" },
  { key: "content", label: "制作・チェック", path: "content" },
  { key: "performance", label: "結果入力", path: "performance" },
  { key: "analysis", label: "分析・改善", path: "analysis" },
];

export function stepHref(projectId: string, key: StepKey): string {
  const step = STEPS.find((s) => s.key === key)!;
  return `/projects/${projectId}/${step.path}`;
}
