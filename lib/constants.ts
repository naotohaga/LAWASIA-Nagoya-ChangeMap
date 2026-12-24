// 選択肢定数の一元定義(要件6章・8章)

// プロジェクトの段階
export const PROJECT_STATUSES = ["提案", "検討", "準備", "実行中", "完了"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export function isProjectStatus(value: unknown): value is ProjectStatus {
  return PROJECT_STATUSES.some((status) => status === value);
}

export const PROJECT_STATUS_COLORS: Record<ProjectStatus, string> = {
  提案: "bg-stone-100 text-stone-600",
  検討: "bg-violet-100 text-violet-700",
  準備: "bg-sky-100 text-sky-700",
  実行中: "bg-teal-100 text-teal-700",
  完了: "bg-green-100 text-green-700",
};

export const STATUS_ACCENTS: Record<ProjectStatus, { dot: string; text: string }> = {
  提案: { dot: "bg-stone-500", text: "text-stone-600" },
  検討: { dot: "bg-violet-500", text: "text-violet-700" },
  準備: { dot: "bg-sky-500", text: "text-sky-700" },
  実行中: { dot: "bg-teal-600", text: "text-teal-700" },
  完了: { dot: "bg-green-600", text: "text-green-700" },
};
// 意見の種類(要件6.3.3)
export const FEEDBACK_TYPES = [
  "質問",
  "改善提案",
  "リスク・懸念",
  "現場情報",
  "利用希望",
  "プロジェクト参加希望",
  "既存業務への影響",
  "その他",
] as const;
export type FeedbackType = (typeof FEEDBACK_TYPES)[number];

// 意見の処理ステータス(要件6.3.7)
export const FEEDBACK_STATUSES = [
  "受付済み",
  "未確認",
  "確認中",
  "追加情報待ち",
  "対応予定",
  "判断に反映",
  "一部反映",
  "今回は対応しない",
  "将来検討",
  "回答済み",
  "対応終了",
] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export const FEEDBACK_STATUS_COLORS: Record<string, string> = {
  受付済み: "bg-sky-100 text-sky-800",
  未確認: "bg-gray-100 text-gray-600",
  確認中: "bg-amber-100 text-amber-800",
  追加情報待ち: "bg-orange-100 text-orange-800",
  対応予定: "bg-violet-100 text-violet-800",
  判断に反映: "bg-emerald-100 text-emerald-800",
  一部反映: "bg-emerald-50 text-emerald-700",
  今回は対応しない: "bg-stone-200 text-stone-600",
  将来検討: "bg-stone-100 text-stone-600",
  回答済み: "bg-teal-100 text-teal-700",
  対応終了: "bg-stone-100 text-stone-500",
};

// 意見の公開範囲(要件6.3.4)
export const FEEDBACK_VISIBILITIES = [
  "全職員に公開",
  "関係者のみに公開",
  "プロジェクト担当者のみに公開",
] as const;
export type FeedbackVisibility = (typeof FEEDBACK_VISIBILITIES)[number];

// 記名方式(要件6.3.5)— 完全匿名はMVPでは実装しない(誤認防止のためUI上に明示)
export const ANONYMITY_TYPES = ["記名", "表示上匿名"] as const;
export type AnonymityType = (typeof ANONYMITY_TYPES)[number];

// プロジェクト公開範囲(要件9.4)
export const PROJECT_VISIBILITIES = [
  "全職員",
  "関係部署",
  "プロジェクト関係者",
  "管理職",
  "管理者のみ",
] as const;
export type ProjectVisibility = (typeof PROJECT_VISIBILITIES)[number];

// 通知対象(要件6.4.6)
export const NOTIFICATION_TARGETS = [
  "全職員",
  "影響対象者",
  "関係部署",
  "プロジェクト参加者",
  "通知しない",
] as const;
export type NotificationTarget = (typeof NOTIFICATION_TARGETS)[number];

// 意思決定ステータス(要件6.2.3 / 7.2)
export const DECISION_STATUSES = ["決定済み", "未決定", "検討中"] as const;
export type DecisionStatus = (typeof DECISION_STATUSES)[number];

// 関係者ロール(要件8.3)
export const ACTOR_ROLES = [
  "スポンサー",
  "最終決定者",
  "プロジェクト責任者",
  "実務担当者",
  "助言者",
  "システム担当者",
  "影響対象者",
  "更新担当者",
] as const;
export type ActorRole = (typeof ACTOR_ROLES)[number];

// actor種別(要件8.2)
export const ACTOR_TYPES = ["個人", "部署", "チーム", "役職", "外部事業者"] as const;

// システム上のユーザー役割(簡易ログイン用)
export const USER_ROLES = ["general", "staff", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];
export const USER_ROLE_LABELS: Record<string, string> = {
  general: "一般職員",
  staff: "プロジェクト担当者",
  admin: "管理者",
};

// 重要度(意見の任意項目)
export const IMPORTANCE_LEVELS = ["高", "中", "低"] as const;

// 更新画面の定型文テンプレート(要件6.4.4)
export const UPDATE_TEMPLATES = [
  {
    label: "定例更新",
    changed: "◯◯の検討を進め、△△まで完了しました。",
    reason: "計画どおりの進行によるものです。",
    next: "次回は◯月◯日までに△△を行う予定です。",
  },
  {
    label: "ステータス変更",
    changed: "ステータスを「◯◯」から「△△」に変更しました。",
    reason: "◯◯が完了し、次の段階に進む条件が整ったためです。",
    next: "△△の準備として◯◯を開始します。",
  },
  {
    label: "予定変更",
    changed: "導入予定日を◯月◯日から△月△日に変更しました。",
    reason: "◯◯の対応に想定より時間を要しているためです。",
    next: "新しい予定に沿って◯◯を進めます。",
  },
  {
    label: "意見募集開始",
    changed: "◯◯について意見募集を開始しました。",
    reason: "決定前に現場の意見を反映するためです。",
    next: "募集期限後に意見を整理し、判断に反映します。",
  },
] as const;
