import type { Database } from "better-sqlite3";

// 初回起動時に投入するサンプルデータ(要件17章: 5件以上のプロジェクト)
// リセットする場合は data/changemap.db を削除して再起動する。

export function seed(db: Database) {
  const insActor = db.prepare(
    `INSERT INTO actors (actor_id, actor_type, name, department, position, contact_information, active_status, role)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?)`
  );
  const insProject = db.prepare(
    `INSERT INTO projects (project_id, project_name, summary, background, purpose, status,
       start_date, planned_release_date, current_activity, completed_items, next_action, next_action_date,
       sponsor_id, project_lead_id, update_owner_id, visibility, feedback_status, feedback_deadline,
       created_at, updated_at)
     VALUES (@project_id, @project_name, @summary, @background, @purpose, @status,
       @start_date, @planned_release_date, @current_activity, @completed_items, @next_action, @next_action_date,
       @sponsor_id, @project_lead_id, @update_owner_id, @visibility, @feedback_status, @feedback_deadline,
       @created_at, @updated_at)`
  );
  const insRel = db.prepare(
    `INSERT INTO project_actor_relations (project_id, actor_id, role, responsibility, authority_type)
     VALUES (?, ?, ?, ?, ?)`
  );
  const insDecision = db.prepare(
    `INSERT INTO decisions (decision_id, project_id, subject, status, decision_content, decision_maker_id,
       planned_decision_date, decided_at, rationale, alternatives, review_condition, feedback_allowed,
       visibility, created_at, updated_at)
     VALUES (@decision_id, @project_id, @subject, @status, @decision_content, @decision_maker_id,
       @planned_decision_date, @decided_at, @rationale, @alternatives, @review_condition, @feedback_allowed,
       '全職員', @created_at, @created_at)`
  );
  const insImpact = db.prepare(
    `INSERT INTO impacts (impact_id, project_id, affected_actor_id, affected_business, impact_type,
       impact_level, impact_start_date, required_action, required_training)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insFeedback = db.prepare(
    `INSERT INTO feedbacks (feedback_id, receipt_number, project_id, feedback_type, body, submitter_id,
       anonymity_type, related_department, related_business, importance, visibility, response_required,
       attachment_name, status, assigned_actor_id, response, related_decision_id, created_at, updated_at)
     VALUES (@feedback_id, @receipt_number, @project_id, @feedback_type, @body, @submitter_id,
       @anonymity_type, @related_department, NULL, @importance, @visibility, @response_required,
       NULL, @status, @assigned_actor_id, @response, @related_decision_id, @created_at, @updated_at)`
  );
  const insUpdate = db.prepare(
    `INSERT INTO updates (update_id, project_id, changed_content, change_reason, next_action, author_id,
       visibility, notification_target, created_at)
     VALUES (?, ?, ?, ?, ?, ?, '全職員', ?, ?)`
  );
  const insNotif = db.prepare(
    `INSERT INTO notifications (notification_id, recipient_actor_id, type, project_id, feedback_id, message, read_flag, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`
  );

  const tx = db.transaction(() => {
    // ---- 部署 ----
    for (const d of ["総務部", "情報システム部", "営業部", "経理部", "人事部"]) {
      insActor.run(`dep_${d}`, "部署", d, null, null, null, "general");
    }
    // ---- 個人 ----
    insActor.run("act_yamada", "個人", "山田 太郎", "情報システム部", "部長", "yamada@example.co.jp", "admin");
    insActor.run("act_sato", "個人", "佐藤 花子", "情報システム部", "主任", "sato@example.co.jp", "staff");
    insActor.run("act_suzuki", "個人", "鈴木 一郎", "総務部", "係長", "suzuki@example.co.jp", "staff");
    insActor.run("act_tanaka", "個人", "田中 美咲", "人事部", "主任", "tanaka@example.co.jp", "staff");
    insActor.run("act_takahashi", "個人", "高橋 健太", "営業部", null, "takahashi@example.co.jp", "general");
    insActor.run("act_ito", "個人", "伊藤 さくら", "経理部", null, "ito@example.co.jp", "general");
    insActor.run("act_watanabe", "個人", "渡辺 大輔", "総務部", null, "watanabe@example.co.jp", "general");
    insActor.run("act_nakamura", "個人", "中村 優子", "人事部", null, "nakamura@example.co.jp", "general");
    insActor.run("act_kobayashi", "個人", "小林 誠", "情報システム部", null, "kobayashi@example.co.jp", "general");
    insActor.run("act_kato", "個人", "加藤 剛", "営業部", "部長", "kato@example.co.jp", "general");
    insActor.run("act_vendor", "外部事業者", "ABCシステムズ株式会社", null, null, null, "general");

    const T = (daysAgo: number) =>
      new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

    // ================= 1. 新グループウェア導入 =================
    insProject.run({
      project_id: "prj_groupware",
      project_name: "新グループウェア導入",
      summary: "現行のメール・掲示板環境を統合型グループウェアに移行し、情報共有を効率化する。",
      background:
        "現行システムは保守期限が2027年3月に迫っており、メール・掲示板・スケジュールが別々のシステムに分かれているため情報が分散している。",
      purpose: "社内の情報共有基盤を一本化し、部署間の連絡・周知にかかる時間を削減する。",
      status: "導入準備中",
      start_date: "2026-02-01",
      planned_release_date: "2026-10-01",
      current_activity: "移行対象データの整理と、部署別の利用説明会の計画を進めています。",
      completed_items: "製品選定(3製品を比較評価)、試験導入(情報システム部・総務部で2か月)、セキュリティ審査",
      next_action: "移行時期の最終決定と全部署向け説明会の開催",
      next_action_date: "2026-08-01",
      sponsor_id: "act_yamada",
      project_lead_id: "act_sato",
      update_owner_id: "act_sato",
      visibility: "全職員",
      feedback_status: "移行時期(10月一斉移行か、部署ごとの段階移行か)についてご意見を募集しています。",
      feedback_deadline: "2026-07-31",
      created_at: T(160),
      updated_at: T(2),
    });
    insRel.run("prj_groupware", "act_yamada", "スポンサー", "予算承認・全体統括", "決定権限");
    insRel.run("prj_groupware", "act_yamada", "最終決定者", "移行方式の最終決定", "決定権限");
    insRel.run("prj_groupware", "act_sato", "プロジェクト責任者", "導入計画の策定・進行管理", "実行権限");
    insRel.run("prj_groupware", "act_kobayashi", "実務担当者", "データ移行作業", null);
    insRel.run("prj_groupware", "act_vendor", "システム担当者", "製品提供・技術支援", null);
    insRel.run("prj_groupware", "dep_総務部", "影響対象者", null, null);
    insRel.run("prj_groupware", "dep_営業部", "影響対象者", null, null);
    insRel.run("prj_groupware", "dep_経理部", "影響対象者", null, null);
    insRel.run("prj_groupware", "dep_人事部", "影響対象者", null, null);

    insDecision.run({
      decision_id: "dec_gw_product",
      project_id: "prj_groupware",
      subject: "導入製品の選定",
      status: "決定済み",
      decision_content: "ABCシステムズ社の「TeamHub」を採用する。",
      decision_maker_id: "act_yamada",
      planned_decision_date: null,
      decided_at: "2026-05-15",
      rationale: "3製品の比較評価で操作性・コスト・既存システム連携の総合点が最も高かったため。",
      alternatives: "X社GroupOffice、Y社ConnectSuite",
      review_condition: null,
      feedback_allowed: 0,
      created_at: T(58),
    });
    insDecision.run({
      decision_id: "dec_gw_timing",
      project_id: "prj_groupware",
      subject: "移行時期・移行方式",
      status: "未決定",
      decision_content: null,
      decision_maker_id: "act_yamada",
      planned_decision_date: "2026-08-01",
      decided_at: null,
      rationale: "業務繁忙期との重なり、移行作業の負荷、周知期間の確保を基準に判断する。",
      alternatives: "10月一斉移行 / 10月から部署ごとに段階移行",
      review_condition: null,
      feedback_allowed: 1,
      created_at: T(30),
    });
    insDecision.run({
      decision_id: "dec_gw_mobile",
      project_id: "prj_groupware",
      subject: "私用スマートフォンからの利用可否",
      status: "検討中",
      decision_content: null,
      decision_maker_id: "act_yamada",
      planned_decision_date: "2026-09-01",
      decided_at: null,
      rationale: "セキュリティリスクと利便性のバランスを情報システム部で検討中。",
      alternatives: null,
      review_condition: null,
      feedback_allowed: 1,
      created_at: T(20),
    });
    insImpact.run("imp_gw_all", "prj_groupware", "dep_総務部", "社内掲示板の運用", "業務手順の変更", "高", "2026-10-01", "新システムでの掲示手順の習得", "操作説明会(9月開催予定)");
    insImpact.run("imp_gw_sales", "prj_groupware", "dep_営業部", "顧客訪問予定の共有", "利用ツールの変更", "中", "2026-10-01", "スケジュール共有方法の変更", "操作説明会(9月開催予定)");

    insUpdate.run("upd_gw_1", "prj_groupware", "試験導入を完了し、評価結果をまとめました。", "予定していた2か月の試験期間が終了したためです。", "評価結果をもとに全社導入の計画を作成します。", "act_sato", "全職員", T(45));
    insUpdate.run("upd_gw_2", "prj_groupware", "ステータスを「試験導入中」から「導入準備中」に変更しました。", "試験導入の評価で大きな問題がなく、全社導入の条件が整ったためです。", "移行時期について意見募集を行い、8月1日に決定します。", "act_sato", "影響対象者", T(14));
    insUpdate.run("upd_gw_3", "prj_groupware", "移行時期(一斉移行か段階移行か)についての意見募集を開始しました。", "部署ごとに繁忙期が異なるため、現場の意見を確認してから決定する方針としたためです。", "7月末まで意見を受け付け、8月1日に移行方式を決定します。", "act_sato", "全職員", T(2));

    insFeedback.run({
      feedback_id: "fb_gw_1",
      receipt_number: "FB-2026-0001",
      project_id: "prj_groupware",
      feedback_type: "質問",
      body: "現在の掲示板に載っている過去のお知らせは、新システムに引き継がれますか?",
      submitter_id: "act_takahashi",
      anonymity_type: "記名",
      related_department: "営業部",
      importance: "中",
      visibility: "全職員に公開",
      response_required: 1,
      status: "回答済み",
      assigned_actor_id: "act_sato",
      response: "直近2年分のお知らせを移行対象とする予定です。それより古いものはアーカイブとして総務部で保管します。",
      related_decision_id: null,
      created_at: T(10),
      updated_at: T(7),
    });
    insFeedback.run({
      feedback_id: "fb_gw_2",
      receipt_number: "FB-2026-0002",
      project_id: "prj_groupware",
      feedback_type: "リスク・懸念",
      body: "10月は決算対応で経理部の業務が集中するため、一斉移行だと対応が難しいと感じています。段階移行を希望します。",
      submitter_id: "act_ito",
      anonymity_type: "記名",
      related_department: "経理部",
      importance: "高",
      visibility: "全職員に公開",
      response_required: 0,
      status: "確認中",
      assigned_actor_id: "act_sato",
      response: null,
      related_decision_id: "dec_gw_timing",
      created_at: T(1),
      updated_at: T(1),
    });

    // ================= 2. 経費精算ワークフロー電子化 =================
    insProject.run({
      project_id: "prj_keihi",
      project_name: "経費精算の電子化",
      summary: "紙とExcelで行っている経費精算を電子ワークフローに置き換える。",
      background: "紙の申請書の回覧に平均5営業日かかっており、差し戻しの手間も大きい。",
      purpose: "申請から承認までの期間を短縮し、経理部の入力作業を削減する。",
      status: "試験導入中",
      start_date: "2026-04-01",
      planned_release_date: "2026-09-01",
      current_activity: "総務部と経理部で電子申請の試験運用を行っています。",
      completed_items: "ワークフロー製品の選定、承認ルートの設計",
      next_action: "試験運用の結果を評価し、全社展開の可否を判断",
      next_action_date: "2026-08-15",
      sponsor_id: "act_kato",
      project_lead_id: "act_suzuki",
      update_owner_id: "act_suzuki",
      visibility: "全職員",
      feedback_status: "領収書の電子提出方法(スマホ撮影の可否)についてご意見を募集しています。",
      feedback_deadline: "2026-08-10",
      created_at: T(100),
      updated_at: T(5),
    });
    insRel.run("prj_keihi", "act_kato", "スポンサー", "予算承認", "決定権限");
    insRel.run("prj_keihi", "act_kato", "最終決定者", "全社展開の可否判断", "決定権限");
    insRel.run("prj_keihi", "act_suzuki", "プロジェクト責任者", "導入計画・試験運用の管理", "実行権限");
    insRel.run("prj_keihi", "act_ito", "実務担当者", "経理部側の運用設計", null);
    insRel.run("prj_keihi", "dep_経理部", "影響対象者", null, null);
    insRel.run("prj_keihi", "dep_総務部", "影響対象者", null, null);

    insDecision.run({
      decision_id: "dec_keihi_flow",
      project_id: "prj_keihi",
      subject: "承認ルートの段数",
      status: "決定済み",
      decision_content: "課長・部長の2段承認とする(現行の3段から簡素化)。",
      decision_maker_id: "act_kato",
      planned_decision_date: null,
      decided_at: "2026-05-20",
      rationale: "監査要件を満たしつつ処理期間を短縮するため。",
      alternatives: "現行どおり3段承認",
      review_condition: "不正利用が発生した場合は再検討する。",
      feedback_allowed: 0,
      created_at: T(53),
    });
    insDecision.run({
      decision_id: "dec_keihi_receipt",
      project_id: "prj_keihi",
      subject: "領収書の電子提出方法",
      status: "未決定",
      decision_content: null,
      decision_maker_id: "act_kato",
      planned_decision_date: "2026-08-15",
      decided_at: null,
      rationale: "電子帳簿保存法の要件と現場の手間を基準に判断する。",
      alternatives: "スマホ撮影で提出 / スキャナーで提出 / 原本も併せて提出",
      review_condition: null,
      feedback_allowed: 1,
      created_at: T(15),
    });
    insImpact.run("imp_keihi_all", "prj_keihi", "dep_経理部", "経費精算の入力・照合業務", "業務手順の変更", "高", "2026-09-01", "新ワークフローでの処理手順の習得", "操作研修(8月下旬予定)");
    insUpdate.run("upd_keihi_1", "prj_keihi", "総務部・経理部での試験運用を開始しました。", "承認ルートの設計が完了し、試験環境の準備が整ったためです。", "8月15日まで試験運用を行い、結果を評価します。", "act_suzuki", "影響対象者", T(20));
    insFeedback.run({
      feedback_id: "fb_keihi_1",
      receipt_number: "FB-2026-0003",
      project_id: "prj_keihi",
      feedback_type: "改善提案",
      body: "出張が多い営業部としては、移動中にスマホから申請できると非常に助かります。スマホ撮影での領収書提出に賛成です。",
      submitter_id: "act_takahashi",
      anonymity_type: "記名",
      related_department: "営業部",
      importance: "中",
      visibility: "全職員に公開",
      response_required: 0,
      status: "判断に反映",
      assigned_actor_id: "act_suzuki",
      response: "いただいたご意見は領収書提出方法の判断材料として経理部と共有しました。",
      related_decision_id: "dec_keihi_receipt",
      created_at: T(8),
      updated_at: T(3),
    });

    // ================= 3. テレワーク制度の見直し =================
    insProject.run({
      project_id: "prj_telework",
      project_name: "テレワーク制度の見直し",
      summary: "現行の週1日上限のテレワーク制度について、対象業務と日数上限を見直す。",
      background: "社員アンケートでテレワーク拡充の要望が多く、他社の制度と比べても日数上限が少ない。",
      purpose: "働きやすさを向上させ、人材の定着と採用競争力を高める。",
      status: "調査中",
      start_date: "2026-06-01",
      planned_release_date: "2027-01-01",
      current_activity: "部署ごとの業務のテレワーク適性を調査しています。",
      completed_items: "社員アンケートの実施(回答率82%)",
      next_action: "調査結果を整理し、制度案を2案作成",
      next_action_date: "2026-09-30",
      sponsor_id: "act_yamada",
      project_lead_id: "act_tanaka",
      update_owner_id: "act_tanaka",
      visibility: "全職員",
      feedback_status: null,
      feedback_deadline: null,
      created_at: T(41),
      updated_at: T(9),
    });
    insRel.run("prj_telework", "act_yamada", "スポンサー", "制度改定の承認", "決定権限");
    insRel.run("prj_telework", "act_tanaka", "プロジェクト責任者", "制度案の作成", "実行権限");
    insRel.run("prj_telework", "act_nakamura", "実務担当者", "アンケート集計・調査", null);
    insRel.run("prj_telework", "dep_人事部", "影響対象者", null, null);
    insDecision.run({
      decision_id: "dec_tw_scope",
      project_id: "prj_telework",
      subject: "新制度の日数上限",
      status: "検討中",
      decision_content: null,
      decision_maker_id: "act_yamada",
      planned_decision_date: "2026-11-01",
      decided_at: null,
      rationale: "業務への影響調査の結果と、部署間の公平性を基準に判断する。",
      alternatives: "週2日 / 週3日 / 部署ごとに設定",
      review_condition: null,
      feedback_allowed: 0,
      created_at: T(30),
    });
    insUpdate.run("upd_tw_1", "prj_telework", "社員アンケートを完了し、集計結果をまとめました。", "予定していた回答期間が終了したためです。", "部署別の業務適性調査を9月末まで実施します。", "act_tanaka", "全職員", T(9));

    // ================= 4. 会議室予約ルールの変更 =================
    insProject.run({
      project_id: "prj_meeting",
      project_name: "会議室予約ルールの変更",
      summary: "会議室の空予約・長時間占有を減らすため、予約ルールを変更する。",
      background: "会議室の予約が取れない一方で、実際には使われていない「空予約」が全体の2割を占めている。",
      purpose: "会議室の実利用率を高め、必要なときに予約できる状態にする。",
      status: "運用中",
      start_date: "2026-03-01",
      planned_release_date: "2026-06-01",
      current_activity: "新ルール(開始15分未使用で自動キャンセル)の運用状況を監視しています。",
      completed_items: "新ルールの策定、全社周知、6月1日からの運用開始",
      next_action: "運用開始3か月後の効果測定",
      next_action_date: "2026-09-01",
      sponsor_id: "act_kato",
      project_lead_id: "act_suzuki",
      update_owner_id: "act_watanabe",
      visibility: "全職員",
      feedback_status: null,
      feedback_deadline: null,
      created_at: T(133),
      updated_at: T(41),
    });
    insRel.run("prj_meeting", "act_kato", "スポンサー", null, "決定権限");
    insRel.run("prj_meeting", "act_suzuki", "プロジェクト責任者", "ルール策定・周知", "実行権限");
    insRel.run("prj_meeting", "act_watanabe", "更新担当者", "運用状況の記録", null);
    insDecision.run({
      decision_id: "dec_mtg_rule",
      project_id: "prj_meeting",
      subject: "自動キャンセルルールの導入",
      status: "決定済み",
      decision_content: "予約開始から15分以内に利用登録がない場合、予約を自動キャンセルする。",
      decision_maker_id: "act_kato",
      planned_decision_date: null,
      decided_at: "2026-04-25",
      rationale: "空予約対策として最も効果が見込め、運用の手間も少ないため。",
      alternatives: "予約回数の上限設定 / 予約の事前承認制",
      review_condition: "運用3か月後の効果測定で改善が見られない場合は追加策を検討する。",
      feedback_allowed: 0,
      created_at: T(78),
    });
    insUpdate.run("upd_mtg_1", "prj_meeting", "6月1日から新しい予約ルールの運用を開始しました。", "周知期間が終了し、システム設定が完了したためです。", "9月に空予約率の変化を測定し、結果を公開します。", "act_watanabe", "全職員", T(41));

    // ================= 5. 人事評価シートの様式変更 =================
    insProject.run({
      project_id: "prj_hyoka",
      project_name: "人事評価シートの様式変更",
      summary: "年2回の人事評価で使用する評価シートの様式を簡素化する。",
      background: "現行シートは記入項目が多く、評価者・被評価者双方から負担が大きいとの声がある。",
      purpose: "評価にかかる時間を削減しつつ、目標と成果の対応を分かりやすくする。",
      status: "保留",
      start_date: "2026-05-01",
      planned_release_date: null,
      current_activity: "人事制度全体の見直し方針が決まるまで一時保留としています。",
      completed_items: "現行様式の課題整理",
      next_action: "人事制度見直し方針の決定後に再開",
      next_action_date: null,
      sponsor_id: "act_yamada",
      project_lead_id: "act_tanaka",
      update_owner_id: "act_tanaka",
      visibility: "全職員",
      feedback_status: null,
      feedback_deadline: null,
      created_at: T(72),
      updated_at: T(25),
    });
    insRel.run("prj_hyoka", "act_tanaka", "プロジェクト責任者", null, "実行権限");
    insRel.run("prj_hyoka", "dep_人事部", "影響対象者", null, null);
    insUpdate.run("upd_hyoka_1", "prj_hyoka", "ステータスを「調査中」から「保留」に変更しました。", "人事制度全体の見直しが先に決定されることになり、様式変更を単独で進めると手戻りが生じるためです。", "制度見直しの方針決定(10月予定)後に再開します。", "act_tanaka", "全職員", T(25));

    // ================= 6. 社内PC入替(管理職のみ公開) =================
    insProject.run({
      project_id: "prj_pc",
      project_name: "社内PC入替計画(2027年度)",
      summary: "リース期限を迎える社内PC約200台の入替方針を検討する。",
      background: "現行PCのリース期限が2027年3月に到来する。",
      purpose: "コストを抑えつつ、業務に必要な性能のPCを計画的に更新する。",
      status: "構想中",
      start_date: "2026-07-01",
      planned_release_date: "2027-04-01",
      current_activity: "予算規模と機種構成の素案を作成しています。",
      completed_items: null,
      next_action: "予算案の役員審議",
      next_action_date: "2026-10-01",
      sponsor_id: "act_yamada",
      project_lead_id: "act_sato",
      update_owner_id: "act_kobayashi",
      visibility: "管理職",
      feedback_status: null,
      feedback_deadline: null,
      created_at: T(11),
      updated_at: T(4),
    });
    insRel.run("prj_pc", "act_yamada", "スポンサー", null, "決定権限");
    insRel.run("prj_pc", "act_sato", "プロジェクト責任者", null, "実行権限");
    insRel.run("prj_pc", "act_kobayashi", "更新担当者", null, null);
    insUpdate.run("upd_pc_1", "prj_pc", "プロジェクトを登録し、素案の作成を開始しました。", "リース期限に向けて予算検討を開始する時期になったためです。", "10月の役員審議に向けて予算案を作成します。", "act_kobayashi", "通知しない", T(4));

    // ---- 通知サンプル ----
    insNotif.run("ntf_1", "act_takahashi", "回答", "prj_groupware", "fb_gw_1", "あなたの意見(FB-2026-0001)に回答が登録されました。", T(7));
    insNotif.run("ntf_2", "act_takahashi", "更新", "prj_groupware", null, "「新グループウェア導入」で意見募集が開始されました。", T(2));
    insNotif.run("ntf_3", "act_ito", "更新", "prj_keihi", null, "「経費精算の電子化」が更新されました。", T(20));
  });

  tx();
}
