// プロジェクト全体の型定義。
// バックエンドDBを持たない単一ユーザーツールのため、7つの概念
// (Project/Content/ContentVersion/ResearchSource/Performance/Analysis/WinningPattern)
// を正規化せず、Project 1レコードにネストしたドキュメントとして表現する。

export type ContentTypeId =
  | "instagram_reel"
  | "instagram_caption"
  | "note_article"
  | "product_idea"
  | "side_business_idea"
  | "freeform";

export type ProjectStatus = "drafting" | "posted" | "verifying" | "analyzed";

export type Hearing = {
  audience: string; // 誰に届けるか
  purpose: string; // 目的
  theme: string; // テーマ
  keyMessage: string; // 一番伝えたいこと
  experience: string; // 自分の経験
  achievements: string; // 実績
  mustInclude: string; // 絶対に入れたい内容
  avoid: string; // 避けたい表現
  reference: string; // 参考情報
};

export const EMPTY_HEARING: Hearing = {
  audience: "",
  purpose: "",
  theme: "",
  keyMessage: "",
  experience: "",
  achievements: "",
  mustInclude: "",
  avoid: "",
  reference: "",
};

// リサーチ・事実確認: 情報は必ず4分類のいずれかに属する
export type ResearchCategory = "fact" | "experience" | "hypothesis" | "unknown";

export type ResearchItem = {
  id: string;
  category: ResearchCategory;
  content: string;
  source?: string; // 情報源
  url?: string;
  publishedAt?: string; // 公開日
  checkedAt?: string; // 確認日
};

export type Idea = {
  id: string;
  content: string; // 内容
  aim: string; // 狙い
  merit: string; // メリット
  weakness: string; // 弱点
};

export type IdeaSet = {
  ideas: Idea[];
  recommendedId: string | null;
  recommendReason: string; // なぜこれを選んだのか
  selectedId: string | null; // ユーザーが実際に選んだ案(別案も可)
};

export type ContentVersion = {
  id: string;
  version: number;
  sections: Record<string, string>; // 媒体別セクションID -> 本文
  createdAt: string;
  note?: string; // このバージョンで何を変えたか(壁打ち指示など)
};

export type CritiqueIssue = {
  point: string; // 問題点
  reason: string; // 理由
  suggestion: string; // 修正案
  category:
    | "fact"
    | "assertion"
    | "logic"
    | "duplication"
    | "clarity"
    | "audience_mismatch"
    | "abstract"
    | "weak_opening"
    | "drop_off"
    | "cta"
    | "exaggeration";
};

export type CritiqueResult = {
  id: string;
  versionId: string; // どのバージョンへの指摘か
  issues: CritiqueIssue[];
  createdAt: string;
};

// Instagramの投稿結果。分からない項目は undefined のままにし、
// 分母が不明な指標は自動計算しない。
export type Performance = {
  postedAt: string;
  plays?: number; // 再生数
  reach?: number; // リーチ
  skipRate?: number; // スキップ率(取得できる場合のみ、算出はしない)
  avgWatchTime?: number; // 平均視聴時間(秒)
  saves?: number; // 保存
  shares?: number; // シェア
  comments?: number; // コメント
  profileAccess?: number; // プロフィールアクセス
  follows?: number; // フォロー
  linkClicks?: number; // リンククリック
  sales?: number; // 売上
};

export type AnalysisInsight = {
  facts: string[]; // 数字から確認できる事実
  good: string[]; // 良かった点
  bad: string[]; // 悪かった点
  hypotheses: string[]; // 考えられる原因(仮説として明示)
  unknown: string[]; // 判断できないこと
};

export type Analysis = {
  insight: AnalysisInsight;
  nextImprovement: string; // 次回検証する変更点(1つ)
  nextImprovementReason: string; // なぜそこを変更するのか
  createdAt: string;
};

export type Project = {
  id: string;
  contentType: ContentTypeId;
  title: string;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
  hearing: Hearing;
  research: ResearchItem[];
  ideaSet: IdeaSet | null;
  versions: ContentVersion[];
  critiques: CritiqueResult[];
  performance: Performance | null;
  analysis: Analysis | null;
  savedAsPatternId: string | null;
};

export type WinningPattern = {
  id: string;
  projectId: string;
  theme: string;
  target: string;
  hook: string;
  structure: string;
  cta: string;
  finalText: string;
  performanceSummary: string;
  improvementHistory: string;
  promptsUsed: string;
  reason: string; // 良かったと判断した理由
  savedAt: string;
};

export function createEmptyProject(contentType: ContentTypeId, title: string): Project {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    contentType,
    title,
    status: "drafting",
    createdAt: now,
    updatedAt: now,
    hearing: { ...EMPTY_HEARING },
    research: [],
    ideaSet: null,
    versions: [],
    critiques: [],
    performance: null,
    analysis: null,
    savedAsPatternId: null,
  };
}
