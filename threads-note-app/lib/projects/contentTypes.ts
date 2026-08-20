import type { ContentTypeId } from "./types";

export type ContentSection = {
  id: string;
  label: string;
  description: string;
};

export type ContentTypeDef = {
  id: ContentTypeId;
  label: string;
  description: string;
  sections: ContentSection[];
};

export const CONTENT_TYPES: ContentTypeDef[] = [
  {
    id: "instagram_reel",
    label: "Instagramリール",
    description: "動画で見せる短尺コンテンツ",
    sections: [
      { id: "hook", label: "フック", description: "冒頭2〜3秒で離脱を防ぐ一言" },
      { id: "body", label: "本文", description: "伝えたい内容の中心部分" },
      { id: "example", label: "具体例", description: "体験談や具体的なエピソード" },
      { id: "summary", label: "まとめ", description: "要点を短く振り返る" },
      { id: "cta", label: "CTA", description: "次にとってほしい行動" },
    ],
  },
  {
    id: "instagram_caption",
    label: "Instagramキャプション",
    description: "投稿に添える文章",
    sections: [
      { id: "hook", label: "冒頭フック", description: "1行目で続きを読みたくなる一言" },
      { id: "body", label: "本文", description: "伝えたい内容" },
      { id: "hashtags", label: "ハッシュタグ案", description: "関連するタグの候補" },
      { id: "cta", label: "CTA", description: "次にとってほしい行動" },
    ],
  },
  {
    id: "note_article",
    label: "note記事",
    description: "じっくり読ませる記事コンテンツ",
    sections: [
      { id: "title", label: "タイトル", description: "記事タイトル" },
      { id: "intro", label: "導入", description: "読者を引き込む導入文" },
      { id: "headings", label: "見出し", description: "記事の構成となる見出し案" },
      { id: "body", label: "本文", description: "記事の中心部分" },
      { id: "summary", label: "まとめ", description: "要点の振り返り" },
      { id: "cta", label: "CTA", description: "次にとってほしい行動" },
    ],
  },
  {
    id: "product_idea",
    label: "商品・サービス案",
    description: "商品やサービスの企画",
    sections: [
      { id: "overview", label: "概要", description: "どんな商品・サービスか" },
      { id: "target", label: "ターゲット", description: "誰のためのものか" },
      { id: "value", label: "提供価値", description: "利用者が得られる価値" },
      { id: "differentiation", label: "差別化ポイント", description: "他との違い" },
      { id: "next_action", label: "次のアクション", description: "検証のために次にやること" },
    ],
  },
  {
    id: "side_business_idea",
    label: "副業アイデア",
    description: "副業として始められる案",
    sections: [
      { id: "overview", label: "概要", description: "どんな副業か" },
      { id: "requirements", label: "必要なスキル・準備", description: "始めるために必要なもの" },
      { id: "monetization", label: "収益化の考え方", description: "どう収益につなげるか" },
      { id: "risks", label: "リスク・注意点", description: "始める前に知っておくべきこと" },
      { id: "next_action", label: "次のアクション", description: "検証のために次にやること" },
    ],
  },
  {
    id: "freeform",
    label: "自由入力",
    description: "決まった構成を使わず自由に作る",
    sections: [{ id: "body", label: "本文", description: "自由に書く内容" }],
  },
];

export function getContentType(id: ContentTypeId): ContentTypeDef {
  const found = CONTENT_TYPES.find((c) => c.id === id);
  if (!found) throw new Error(`不明なコンテンツ種別です: ${id}`);
  return found;
}
