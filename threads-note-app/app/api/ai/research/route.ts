import { NextResponse } from "next/server";
import {
  enforceDailyLimit,
  generateJson,
  geminiErrorResponse,
  missingApiKeyResponse,
} from "@/lib/projects/gemini";
import type { ResearchCategory } from "@/lib/projects/types";

type ResearchJsonItem = { category: ResearchCategory; content: string };

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "リクエストの形式が正しくありません。" }, { status: 400 });
  }

  const { rawNotes, theme } = (body ?? {}) as { rawNotes?: string; theme?: string };
  if (!rawNotes || !rawNotes.trim()) {
    return NextResponse.json({ error: "整理したい情報を入力してください。" }, { status: 400 });
  }

  const missing = missingApiKeyResponse();
  if (missing) return missing;
  const limited = await enforceDailyLimit("ai-research");
  if (limited) return limited;

  const prompt = `テーマ: ${theme?.trim() || "(未指定)"}

以下はユーザーが集めたメモ・情報です。このアプリはWeb検索は行わないため、
ここに書かれていないことを新たに調べて補うことは絶対にしないでください。

---
${rawNotes.trim()}
---

上記のメモを1件ずつの項目に分解し、それぞれを次の4分類のいずれかに仕分けしてください。
- fact: 出典や具体的根拠のある確認済みの事実
- experience: ユーザー自身の体験・実績として書かれているもの
- hypothesis: メモの中で推測・意見として書かれているもの
- unknown: 分類に迷う、根拠が不明、確認が取れないもの`;

  try {
    const result = await generateJson<{ items: ResearchJsonItem[] }>({
      systemInstruction:
        "あなたはリサーチアシスタントです。与えられたメモを事実・経験・仮説・不明の4分類に整理します。メモにない情報を創作してはいけません。",
      prompt,
      jsonSchema: {
        type: "object",
        properties: {
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                category: { type: "string", enum: ["fact", "experience", "hypothesis", "unknown"] },
                content: { type: "string" },
              },
              required: ["category", "content"],
            },
          },
        },
        required: ["items"],
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    return geminiErrorResponse(error);
  }
}
