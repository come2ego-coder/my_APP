import { NextResponse } from "next/server";
import {
  enforceDailyLimit,
  generateJson,
  geminiErrorResponse,
  missingApiKeyResponse,
} from "@/lib/projects/gemini";
import { summarizeHearing, summarizeResearch } from "@/lib/projects/prompt";
import { getContentType } from "@/lib/projects/contentTypes";
import type { ContentTypeId, Hearing, ResearchItem } from "@/lib/projects/types";

type IdeaJson = { content: string; aim: string; merit: string; weakness: string };

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "リクエストの形式が正しくありません。" }, { status: 400 });
  }

  const { contentType, hearing, research, instruction } = (body ?? {}) as {
    contentType?: ContentTypeId;
    hearing?: Hearing;
    research?: ResearchItem[];
    instruction?: string;
  };

  if (!contentType || !hearing) {
    return NextResponse.json({ error: "必要な情報が不足しています。" }, { status: 400 });
  }

  const missing = missingApiKeyResponse();
  if (missing) return missing;
  const limited = await enforceDailyLimit("ai-ideas");
  if (limited) return limited;

  const type = getContentType(contentType);

  const prompt = `作りたいもの: ${type.label}(${type.description})

ヒアリング内容:
${summarizeHearing(hearing)}

リサーチ・事実確認の内容:
${summarizeResearch(research ?? [])}

${instruction?.trim() ? `追加の指示: ${instruction.trim()}\n` : ""}
上記をもとに、内容の異なる案を3つ考えてください。各案について、内容・狙い・メリット・弱点を書いてください。
最後に3案のうち最もおすすめする1つを選び、そのインデックス(0始まり)と理由を書いてください。`;

  try {
    const result = await generateJson<{
      ideas: IdeaJson[];
      recommendedIndex: number;
      recommendReason: string;
    }>({
      systemInstruction:
        "あなたはコンテンツ企画のアシスタントです。ヒアリングとリサーチの内容だけを根拠にし、そこにない事実を作り出さないでください。",
      prompt,
      jsonSchema: {
        type: "object",
        properties: {
          ideas: {
            type: "array",
            minItems: 3,
            maxItems: 3,
            items: {
              type: "object",
              properties: {
                content: { type: "string" },
                aim: { type: "string" },
                merit: { type: "string" },
                weakness: { type: "string" },
              },
              required: ["content", "aim", "merit", "weakness"],
            },
          },
          recommendedIndex: { type: "integer" },
          recommendReason: { type: "string" },
        },
        required: ["ideas", "recommendedIndex", "recommendReason"],
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    return geminiErrorResponse(error);
  }
}
