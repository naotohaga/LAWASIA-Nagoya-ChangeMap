// DB行の型定義(要件8章)

export interface Actor {
  actor_id: string;
  actor_type: string; // 個人/部署/チーム/役職/外部事業者
  name: string;
  department: string | null;
  position: string | null;
  contact_information: string | null;
  active_status: number; // 1=有効
  role: string; // general/staff/admin(簡易ログイン用)
}

export interface Project {
  project_id: string;
  project_name: string;
  important: number;
  important_order: number | null;
  summary: string;
  background: string | null;
  purpose: string | null;
  status: string;
  start_date: string | null;
  planned_release_date: string | null;
  current_activity: string | null; // 現在行っていること(要件6.2.2 現在地)
  completed_items: string | null; // 現在までに完了したこと
  next_action: string | null;
  next_action_date: string | null;
  sponsor_id: string | null;
  project_lead_id: string | null;
  update_owner_id: string | null;
  visibility: string;
  feedback_status: string | null; // 意見募集中の事項(null=募集なし)
  feedback_deadline: string | null; // 意見募集期限
  created_at: string;
  updated_at: string;
}

export interface ProjectActorRelation {
  project_id: string;
  actor_id: string;
  role: string;
  responsibility: string | null;
  authority_type: string | null;
}

export interface Decision {
  decision_id: string;
  project_id: string;
  subject: string;
  status: string; // 決定済み/未決定/検討中
  decision_content: string | null;
  decision_maker_id: string | null;
  planned_decision_date: string | null;
  decided_at: string | null;
  rationale: string | null; // 決定理由 / 未決定の場合は判断基準
  alternatives: string | null;
  review_condition: string | null;
  feedback_allowed: number; // 未決定事項への意見提出可否
  visibility: string;
  created_at: string;
  updated_at: string;
}

export interface Impact {
  impact_id: string;
  project_id: string;
  affected_actor_id: string | null;
  affected_business: string | null;
  impact_type: string | null;
  impact_level: string | null;
  impact_start_date: string | null;
  required_action: string | null;
  required_training: string | null;
}

export interface Feedback {
  feedback_id: string;
  receipt_number: string;
  project_id: string;
  feedback_type: string;
  body: string;
  submitter_id: string;
  signer_name: string | null;
  anonymity_type: string;
  related_department: string | null;
  related_business: string | null;
  importance: string | null;
  visibility: string;
  response_required: number;
  attachment_name: string | null;
  status: string;
  assigned_actor_id: string | null;
  response: string | null;
  response_signer_name: string | null;
  response_signer_actor_id: string | null;
  related_decision_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectUpdate {
  update_id: string;
  project_id: string;
  changed_content: string;
  change_reason: string;
  next_action: string;
  author_id: string;
  visibility: string;
  notification_target: string;
  created_at: string;
}

export interface Notification {
  notification_id: string;
  recipient_actor_id: string;
  type: string;
  project_id: string | null;
  feedback_id: string | null;
  message: string;
  read_flag: number;
  created_at: string;
}
