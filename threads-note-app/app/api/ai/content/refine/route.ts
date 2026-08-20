import { NextResponse } from "next/server";
import {
  enforceDailyLimit,
  generateJson,
  geminiErrorResponse,
  missingApiKeyResponse,
} from "@/lib/projects/gemini";
import { getContentType } from "@/lib/projects/contentTypes";
import type { ContentTypeId } from "@/lib/projects/types";

// 部分修正: AIには「変更対象セクション」だけを渡し、返ってきた値のみを
// 元のsectionsにマージする。これにより指定していないセクションは
// AIが何を返してきてもコード側で必ず元のまま保たれる。
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "リクエストの形式が正しくありません。" }, { status: 400 });
  }

  const { contentType, sections, targetSectionIds, instruction } = (body ?? {}) as {
    contentType?: ContentTypeId;
    sections?: Record<string, string>;
    targetSectionIds?: string[];
    instruction?: string;
  };

  if (!contentType || !sections || !targetSectionIds || targetSectionIds.length === 0) {
    return NextResponse.json({ error: "修正したい箇所を選んでください。" }, { status: 400 });
  }
  if (!instruction || !instruction.trim()) {
    return NextResponse.json({ error: "どう直したいか指示を入力してください。" }, { status: 400 });
  }

  const missing = missingApiKeyResponse();
  if (missing) return missing;
  const limited = await enforceDailyLimit("ai-content-refine");
  if (limited) return limited;

  const type = getContentType(contentType);
  const fullText = type.sections
    .map((s) => `[${s.label}]\n${sections[s.id] ?? ""}`)
    .join("\n\n");
  const targetLabels = targetSectionIds
    .map((id) => type.sections.find((s) => s.id === id)?.label ?? id)
    .join("、");

  const prompt = `現在の全文(参考・変更禁止):
${fullText}

ユーザーからの指示:
${instruction.trim()}

上記の指示に従い、「${targetLabels}」の部分だけを書き直してください。
それ以外の部分は今回の出力には含めないでください(呼び出し側で自動的に維持します)。
指示にない変更は加えないでください。`;

  const properties: Record<string, unknown> = {};
  const required: string[] = [];
  for (const id of targetSectionIds) {
    properties[id] = { type: "string" };
    required.push(id);
  }

  try {
    const updated = await generateJson<Record<string, string>>({
      systemInstruction:
        "あなたは文章の部分修正を行うアシスタントです。指示された箇所だけを書き直し、指示されていない内容の変更は行いません。",
      prompt,
      jsonSchema: { type: "object", properties, required },
    });
    const mergedSections = { ...sections, ...updated };
    return NextResponse.json({ sections: mergedSections });
  } catch (error) {
    return geminiErrorResponse(error);
  }
}
