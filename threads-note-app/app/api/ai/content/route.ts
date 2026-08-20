import { NextResponse } from "next/server";
import {
  enforceDailyLimit,
  generateJson,
  geminiErrorResponse,
  missingApiKeyResponse,
} from "@/lib/projects/gemini";
import { summarizeHearing, summarizeResearch } from "@/lib/projects/prompt";
import { getContentType } from "@/lib/projects/contentTypes";
import type { ContentTypeId, Hearing, Idea, ResearchItem } from "@/lib/projects/types";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "リクエストの形式が正しくありません。" }, { status: 400 });
  }

  const { contentType, hearing, research, idea } = (body ?? {}) as {
    contentType?: ContentTypeId;
    hearing?: Hearing;
    research?: ResearchItem[];
    idea?: Idea;
  };

  if (!contentType || !hearing || !idea) {
    return NextResponse.json({ error: "必要な情報が不足しています。先の工程を完了してください。" }, { status: 400 });
  }

  const missing = missingApiKeyResponse();
  if (missing) return missing;
  const limited = await enforceDailyLimit("ai-content");
  if (limited) return limited;

  const type = getContentType(contentType);

  const sectionList = type.sections.map((s) => `- ${s.id}: ${s.label}(${s.description})`).join("\n");

  const prompt = `作る媒体: ${type.label}

ヒアリング内容:
${summarizeHearing(hearing)}

リサーチ・事実確認の内容:
${summarizeResearch(research ?? [])}

採用するアイデア:
- 内容: ${idea.content}
- 狙い: ${idea.aim}

上記をもとに、以下の構成それぞれの文章を書いてください。
${sectionList}

文章のルール:
- 自然な日本語。不必要な煽り、過剰な断定、いかにもAIが書いたような定型表現(「〜してみませんか？」の多用や、絵文字の乱用など)は避ける
- リサーチで「確認できない情報」に分類されたものは事実として書かない
- ヒアリングで「絶対に入れたい内容」があれば必ず反映し、「避けたい表現」は使わない`;

  const properties: Record<string, unknown> = {};
  const required: string[] = [];
  for (const section of type.sections) {
    properties[section.id] = { type: "string" };
    required.push(section.id);
  }

  try {
    const sections = await generateJson<Record<string, string>>({
      systemInstruction:
        "あなたはSNS・記事コンテンツのライターです。指定された構成のセクションごとに自然な日本語の文章を書きます。",
      prompt,
      jsonSchema: { type: "object", properties, required },
    });
    return NextResponse.json({ sections });
  } catch (error) {
    return geminiErrorResponse(error);
  }
}
