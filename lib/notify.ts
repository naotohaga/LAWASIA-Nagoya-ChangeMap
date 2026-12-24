import type { Database } from "better-sqlite3";
import { newId, now } from "./db";
import type { Project } from "./types";

// 通知対象(要件6.4.6)から実際の受信者(個人actor_id)を解決する
export function resolveRecipients(
  db: Database,
  project: Project,
  target: string
): string[] {
  const ids = new Set<string>();
  const addDeptMembers = (deptNames: string[]) => {
    if (deptNames.length === 0) return;
    const rows = db
      .prepare(
        `SELECT actor_id FROM actors
         WHERE actor_type = '個人' AND active_status = 1
           AND department IN (${deptNames.map(() => "?").join(",")})`
      )
      .all(...deptNames) as { actor_id: string }[];
    rows.forEach((r) => ids.add(r.actor_id));
  };
  const relatedDepts = (roleFilter?: string) => {
    const rows = db
      .prepare(
        `SELECT a.name FROM project_actor_relations r
         JOIN actors a ON a.actor_id = r.actor_id
         WHERE r.project_id = ? AND a.actor_type = '部署'
           ${roleFilter ? "AND r.role = ?" : ""}`
      )
      .all(...(roleFilter ? [project.project_id, roleFilter] : [project.project_id])) as {
      name: string;
    }[];
    return rows.map((r) => r.name);
  };

  switch (target) {
    case "全職員": {
      const rows = db
        .prepare("SELECT actor_id FROM actors WHERE actor_type = '個人' AND active_status = 1")
        .all() as { actor_id: string }[];
      rows.forEach((r) => ids.add(r.actor_id));
      break;
    }
    case "影響対象者": {
      const rows = db
        .prepare(
          `SELECT r.actor_id, a.actor_type FROM project_actor_relations r
           JOIN actors a ON a.actor_id = r.actor_id
           WHERE r.project_id = ? AND r.role = '影響対象者'`
        )
        .all(project.project_id) as { actor_id: string; actor_type: string }[];
      rows.filter((r) => r.actor_type === "個人").forEach((r) => ids.add(r.actor_id));
      addDeptMembers(relatedDepts("影響対象者"));
      break;
    }
    case "関係部署": {
      addDeptMembers(relatedDepts());
      break;
    }
    case "プロジェクト参加者": {
      const rows = db
        .prepare(
          `SELECT r.actor_id FROM project_actor_relations r
           JOIN actors a ON a.actor_id = r.actor_id
           WHERE r.project_id = ? AND a.actor_type = '個人'`
        )
        .all(project.project_id) as { actor_id: string }[];
      rows.forEach((r) => ids.add(r.actor_id));
      for (const id of [project.sponsor_id, project.project_lead_id, project.update_owner_id]) {
        if (id) ids.add(id);
      }
      break;
    }
    default:
      break; // 通知しない
  }
  return [...ids];
}

export function notifyActors(
  db: Database,
  recipientIds: string[],
  params: {
    type: string;
    message: string;
    projectId?: string | null;
    feedbackId?: string | null;
    excludeActorId?: string | null; // 操作した本人には通知しない
  }
) {
  const ins = db.prepare(
    `INSERT INTO notifications (notification_id, recipient_actor_id, type, project_id, feedback_id, message, read_flag, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`
  );
  const ts = now();
  for (const id of recipientIds) {
    if (params.excludeActorId && id === params.excludeActorId) continue;
    ins.run(newId("ntf"), id, params.type, params.projectId ?? null, params.feedbackId ?? null, params.message, ts);
  }
}
