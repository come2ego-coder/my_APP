import { NextResponse } from "next/server";
import {
  enforceDailyLimit,
  generateJson,
  geminiErrorResponse,
  missingApiKeyResponse,
} from "@/lib/projects/gemini";
import { summarizeHearing } from "@/lib/projects/prompt";
import { getContentType } from "@/lib/projects/contentTypes";
import type { ContentTypeId, CritiqueIssue, Hearing } from "@/lib/projects/types";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "リクエストの形式が正しくありません。" }, { status: 400 });
  }

  const { contentType, sections, hearing } = (body ?? {}) as {
    contentType?: ContentTypeId;
    sections?: Record<string, string>;
    hearing?: Hearing;
  };

  if (!contentType || !sections) {
    return NextResponse.json({ error: "チェックする文章がありません。" }, { status: 400 });
  }

  const missing = missingApiKeyResponse();
  if (missing) return missing;
  const limited = await enforceDailyLimit("ai-critique");
  if (limited) return limited;

  const type = getContentType(contentType);
  const fullText = type.sections
    .map((s) => `[${s.label}]\n${sections[s.id] ?? ""}`)
    .join("\n\n");

  const prompt = `想定読者:
${hearing ? summarizeHearing(hearing) : "(未入力)"}

チェック対象の文章(${type.label}):
${fullText}

この文章を批判的にチェックしてください。見つかった問題だけを挙げ、問題がなければ空の配列を返してください。
チェック観点: 事実誤認、根拠のない断定、論理矛盾、重複、分かりにくさ、ターゲットとのズレ、抽象的すぎる箇所、冒頭の弱さ、離脱しそうな箇所、CTAの不自然さ、誇張表現。
それぞれの指摘について、問題点・理由・修正案をセットで書いてください。`;

  try {
    const result = await generateJson<{ issues: CritiqueIssue[] }>({
      systemInstruction:
        "あなたは編集者として文章を厳しく批評します。褒めるのではなく、公開前に直すべき点を具体的に指摘してください。問題がない項目については無理に指摘を作らないでください。",
      prompt,
      jsonSchema: {
        type: "object",
        properties: {
          issues: {
            type: "array",
            items: {
              type: "object",
              properties: {
                category: {
                  type: "string",
                  enum: [
                    "fact",
                    "assertion",
                    "logic",
                    "duplication",
                    "clarity",
                    "audience_mismatch",
                    "abstract",
                    "weak_opening",
                    "drop_off",
                    "cta",
                    "exaggeration",
                  ],
                },
                point: { type: "string" },
                reason: { type: "string" },
                suggestion: { type: "string" },
              },
              required: ["category", "point", "reason", "suggestion"],
            },
          },
        },
        required: ["issues"],
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    return geminiErrorResponse(error);
  }
}
