import { NextResponse } from "next/server";
import {
  enforceDailyLimit,
  generateJson,
  geminiErrorResponse,
  missingApiKeyResponse,
} from "@/lib/projects/gemini";
import { summarizeHearing } from "@/lib/projects/prompt";
import { getContentType } from "@/lib/projects/contentTypes";
import type { AnalysisInsight, ContentTypeId, Hearing, Performance } from "@/lib/projects/types";

const METRIC_LABELS: Record<keyof Performance, string> = {
  postedAt: "投稿日",
  plays: "再生数",
  reach: "リーチ",
  skipRate: "スキップ率",
  avgWatchTime: "平均視聴時間(秒)",
  saves: "保存",
  shares: "シェア",
  comments: "コメント",
  profileAccess: "プロフィールアクセス",
  follows: "フォロー",
  linkClicks: "リンククリック",
  sales: "売上",
};

function summarizePerformance(performance: Performance): string {
  const lines = (Object.keys(METRIC_LABELS) as (keyof Performance)[])
    .filter((key) => performance[key] !== undefined && performance[key] !== "")
    .map((key) => `- ${METRIC_LABELS[key]}: ${performance[key]}`);
  return lines.length > 0 ? lines.join("\n") : "(数値は未入力です)";
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "リクエストの形式が正しくありません。" }, { status: 400 });
  }

  const { contentType, sections, hearing, performance } = (body ?? {}) as {
    contentType?: ContentTypeId;
    sections?: Record<string, string>;
    hearing?: Hearing;
    performance?: Performance;
  };

  if (!contentType || !sections || !performance) {
    return NextResponse.json({ error: "分析する投稿結果がありません。" }, { status: 400 });
  }

  const missing = missingApiKeyResponse();
  if (missing) return missing;
  const limited = await enforceDailyLimit("ai-analysis");
  if (limited) return limited;

  const type = getContentType(contentType);
  const fullText = type.sections.map((s) => `[${s.label}]\n${sections[s.id] ?? ""}`).join("\n\n");

  const prompt = `投稿した文章(${type.label}):
${fullText}

想定読者:
${hearing ? summarizeHearing(hearing) : "(未入力)"}

投稿後の数字(空欄=未入力、未入力の項目から数値を推測しないこと):
${summarizePerformance(performance)}

上記をもとに分析してください。入力されていない数字については、それに関する事実や良し悪しの判断を行わず「判断できないこと」に入れてください。
原因については必ず「仮説」として扱い、断定しないでください。

最後に、次回検証すべき変更点を1つだけ提案してください。テーマ・構成・CTAなど他の要素はなるべく維持し、
何が数字に影響したか比較しやすい変更(例: 冒頭フックだけ変える)を選び、なぜその変更を選んだかも書いてください。`;

  try {
    const result = await generateJson<{
      insight: AnalysisInsight;
      nextImprovement: string;
      nextImprovementReason: string;
    }>({
      systemInstruction:
        "あなたはSNS運用の分析アシスタントです。入力されたデータのみから判断し、推測は必ず仮説として明示します。次回の改善提案は多くても1つに絞ります。",
      prompt,
      jsonSchema: {
        type: "object",
        properties: {
          insight: {
            type: "object",
            properties: {
              facts: { type: "array", items: { type: "string" } },
              good: { type: "array", items: { type: "string" } },
              bad: { type: "array", items: { type: "string" } },
              hypotheses: { type: "array", items: { type: "string" } },
              unknown: { type: "array", items: { type: "string" } },
            },
            required: ["facts", "good", "bad", "hypotheses", "unknown"],
          },
          nextImprovement: { type: "string" },
          nextImprovementReason: { type: "string" },
        },
        required: ["insight", "nextImprovement", "nextImprovementReason"],
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    return geminiErrorResponse(error);
  }
}
