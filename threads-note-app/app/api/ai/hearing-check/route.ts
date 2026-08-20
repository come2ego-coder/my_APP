import { NextResponse } from "next/server";
import {
  enforceDailyLimit,
  generateJson,
  geminiErrorResponse,
  missingApiKeyResponse,
} from "@/lib/projects/gemini";
import { summarizeHearing } from "@/lib/projects/prompt";
import { getContentType } from "@/lib/projects/contentTypes";
import type { ContentTypeId, Hearing } from "@/lib/projects/types";

// ヒアリング項目は全て任意。ただし制作結果に大きく影響しそうな不足がある場合だけ、
// AIに追加質問を出させる(なければ questions は空配列)。
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "リクエストの形式が正しくありません。" }, { status: 400 });
  }

  const { contentType, hearing } = (body ?? {}) as { contentType?: ContentTypeId; hearing?: Hearing };
  if (!contentType || !hearing) {
    return NextResponse.json({ error: "必要な情報が不足しています。" }, { status: 400 });
  }

  const missing = missingApiKeyResponse();
  if (missing) return missing;
  const limited = await enforceDailyLimit("ai-hearing-check");
  if (limited) return limited;

  const type = getContentType(contentType);

  const prompt = `これから作るもの: ${type.label}

現在入力されているヒアリング内容:
${summarizeHearing(hearing)}

このヒアリング項目は基本的にすべて任意です。無理に埋めさせる必要はありません。
ただし、このまま制作に進むと結果の質に大きく影響しそうな重要な欠落がある場合のみ、
最大3つまで具体的な追加質問を挙げてください。軽微な欠落であれば質問は不要です。`;

  try {
    const result = await generateJson<{ questions: string[] }>({
      systemInstruction:
        "あなたは制作前ヒアリングの担当者です。むやみに質問を増やさず、本当に重要な欠落だけを指摘します。",
      prompt,
      jsonSchema: {
        type: "object",
        properties: { questions: { type: "array", items: { type: "string" }, maxItems: 3 } },
        required: ["questions"],
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    return geminiErrorResponse(error);
  }
}
