import { GoogleGenAI, ApiError } from "@google/genai";
import { NextResponse } from "next/server";
import { checkDailyLimit } from "@/lib/dailyLimit";

// AIコンテンツ制作ツールの各AI処理で共通して使うGemini呼び出しヘルパー。
// threads-note-app 既存の app/api/generate/route.ts と同じエラーハンドリング方針を踏襲する。

export function missingApiKeyResponse(): NextResponse | null {
  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json(
      { error: "サーバーにGEMINI_API_KEYが設定されていません。.envファイルを確認してください。" },
      { status: 500 },
    );
  }
  return null;
}

export async function enforceDailyLimit(key: string): Promise<NextResponse | null> {
  const result = await checkDailyLimit(key);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 429 });
  }
  return null;
}

export function geminiErrorResponse(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403) {
      return NextResponse.json(
        { error: "APIキーが無効です。GEMINI_API_KEYの設定を確認してください。" },
        { status: 401 },
      );
    }
    if (error.status === 429) {
      return NextResponse.json(
        {
          error:
            "アクセスが集中しているか、無料枠の上限に達しました。しばらく待ってからもう一度お試しください。",
        },
        { status: 429 },
      );
    }
    return NextResponse.json(
      { error: `AIとの通信でエラーが発生しました: ${error.message}` },
      { status: error.status || 500 },
    );
  }
  const message = error instanceof Error ? error.message : "不明なエラーが発生しました。";
  return NextResponse.json({ error: `予期しないエラーが発生しました: ${message}` }, { status: 500 });
}

// JSON構造での応答を要求するGemini呼び出し。
// responseJsonSchemaで形を強制しつつ、事実の創作を避ける共通指示を必ず付与する。
export async function generateJson<T>(opts: {
  systemInstruction: string;
  prompt: string;
  jsonSchema: object;
}): Promise<T> {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  const response = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL || "gemini-flash-latest",
    contents: opts.prompt,
    config: {
      systemInstruction: `${opts.systemInstruction}

重要なルール:
- 確認できていない情報を事実であるかのように断定しないこと。分からない場合は該当フィールドに「確認できません」と明記すること。
- 出力は指定されたJSON形式のみ。前置き・後書き・説明文は一切つけないこと。`,
      responseMimeType: "application/json",
      responseJsonSchema: opts.jsonSchema,
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error("AIからテキストの応答が得られませんでした。もう一度お試しください。");
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error("AIの応答をJSONとして読み込めませんでした。もう一度お試しください。");
  }
}

// 自然文での応答を要求するGemini呼び出し(制作・部分修正など)。
export async function generateText(opts: { systemInstruction: string; prompt: string }): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  const response = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL || "gemini-flash-latest",
    contents: opts.prompt,
    config: { systemInstruction: opts.systemInstruction },
  });
  const text = response.text;
  if (!text) {
    throw new Error("AIからテキストの応答が得られませんでした。もう一度お試しください。");
  }
  return text;
}
