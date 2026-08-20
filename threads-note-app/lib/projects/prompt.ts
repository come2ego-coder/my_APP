import type { Hearing, ResearchItem } from "./types";

const HEARING_LABELS: Record<keyof Hearing, string> = {
  audience: "誰に届けるか",
  purpose: "目的",
  theme: "テーマ",
  keyMessage: "一番伝えたいこと",
  experience: "自分の経験",
  achievements: "実績",
  mustInclude: "絶対に入れたい内容",
  avoid: "避けたい表現",
  reference: "参考情報",
};

export function summarizeHearing(hearing: Hearing): string {
  const lines = (Object.keys(HEARING_LABELS) as (keyof Hearing)[])
    .filter((key) => hearing[key]?.trim())
    .map((key) => `- ${HEARING_LABELS[key]}: ${hearing[key].trim()}`);
  return lines.length > 0 ? lines.join("\n") : "(まだヒアリング情報は入力されていません)";
}

const CATEGORY_LABELS: Record<ResearchItem["category"], string> = {
  fact: "確認できた事実",
  experience: "ユーザー自身の経験・実績",
  hypothesis: "仮説",
  unknown: "確認できない情報",
};

export function summarizeResearch(items: ResearchItem[]): string {
  if (items.length === 0) return "(リサーチ情報はまだありません)";
  return items.map((item) => `- [${CATEGORY_LABELS[item.category]}] ${item.content}`).join("\n");
}
