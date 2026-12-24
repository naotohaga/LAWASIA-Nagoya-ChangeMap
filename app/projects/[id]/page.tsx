"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import PersonSelect from "@/components/PersonSelect";
import type { CommitteeMember } from "@/lib/committeeRoster";
import { ImportantBadge, StatusBadge, Section, btnPrimary, btnSecondary, inputCls } from "@/components/ui";
import { BubbleIcon, ProgressStepper } from "@/components/ProgressStepper";
import { fmtDate, fmtDateTime, fmtUpdatedLabel, daysUntil } from "@/lib/format";

import DecisionBoard, { type BoardDecision } from "./DecisionBoard";
import { FeedbackComposer, FeedbackEntry, type ProjectFeedback } from "./ProjectFeedback";

type AssignmentField = "department_actor_id" | "responder_actor_id" | "project_lead_id";

interface AssignmentOptions {
  members: CommitteeMember[];
  departments: { actor_id: string; name: string }[];
}

interface Detail {
  project: {
    project_id: string;
    project_name: string;
    important: boolean;
    summary: string;
    purpose: string | null;
    status: string;
    current_activity: string | null;
    completed_items: string | null;
    next_action: string | null;
    next_action_date: string | null;
    project_lead_name: string | null;
    project_lead_id: string | null;
    feedback_status: string | null;
    feedback_deadline: string | null;
    updated_at: string;
  };
  relations: {
    actor_id: string;
    role: string;
    actor_name: string;
    actor_type: string;
    responsibility: string | null;
  }[];
  decisions: BoardDecision[];
  updates: {
    update_id: string;
    changed_content: string;
    change_reason: string;
    next_action: string;
    author_name: string | null;
    created_at: string;
  }[];
  feedbacks: ProjectFeedback[];
  permissions: { can_manage: boolean; is_admin: boolean; public_view_only: boolean };
}

// 件数付きの折りたたみセクション
function Fold({
  title,
  count,
  initiallyOpen,
  children,
}: {
  title: string;
  count?: number;
  initiallyOpen?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details open={initiallyOpen} className="bg-white rounded-2xl border border-stone-200/80 group">
      <summary className="cursor-pointer list-none flex items-center justify-between p-4 sm:p-5 select-none">
        <span className="text-base font-bold text-stone-800">
          {title}
          {count !== undefined && (
            <span className="ml-2 text-xs font-normal text-stone-400">{count}件</span>
          )}
        </span>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="text-stone-400 transition-transform group-open:rotate-180"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </summary>
      <div className="px-4 sm:px-5 pb-5">{children}</div>
    </details>
  );
}

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savingImportance, setSavingImportance] = useState(false);
  const [importanceError, setImportanceError] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);
  const [savingDeadline, setSavingDeadline] = useState(false);
  const [deadlineError, setDeadlineError] = useState("");
  const [assignmentOptions, setAssignmentOptions] = useState<AssignmentOptions | null>(null);
  const [savingAssignment, setSavingAssignment] = useState(false);
  const [assignmentError, setAssignmentError] = useState("");
  const canManage = data?.permissions.can_manage;
  const router = useRouter();

  useEffect(() => {
    if (!canManage) return;
    const controller = new AbortController();
    fetch("/api/actors", { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const result = await res.json();
        setAssignmentOptions({
          members: result.members,
          departments: result.actors.filter((actor: { actor_id: string; actor_type: string }) =>
            actor.actor_type === "部署" && actor.actor_id.startsWith("dep_lawasia_")),
        });
      })
      .catch(() => {
        if (!controller.signal.aborted) setAssignmentError("部署と人物名簿を読み込めませんでした。");
      });
    return () => controller.abort();
  }, [canManage]);

  async function updateAssignment(field: AssignmentField, actorId: string) {
    setSavingAssignment(true);
    setAssignmentError("");
    try {
      const res = await fetch(`/api/projects/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: actorId || null }),
      });
      if (!res.ok) throw new Error();
      const result = await res.json();
      setData((current) => current?.project.project_id === id
        ? {
            ...current,
            relations: result.relations,
            project: {
              ...current.project,
              project_lead_id: result.project_lead_id,
              project_lead_name: result.project_lead_name,
            },
          }
        : current);
    } catch {
      setAssignmentError("担当の変更を保存できませんでした。");
    } finally {
      setSavingAssignment(false);
    }
  }

  function addAssignmentMember(member: CommitteeMember) {
    setAssignmentOptions((current) =>
      current && !current.members.some((entry) => entry.actor_id === member.actor_id)
        ? { ...current, members: [...current.members, member] }
        : current);
  }

  async function updateDeadline(date: string) {
    setSavingDeadline(true);
    setDeadlineError("");
    try {
      const res = await fetch(`/api/projects/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ next_action_date: date || null }),
      });
      if (!res.ok) throw new Error();
      setData((current) => current?.project.project_id === id
        ? { ...current, project: { ...current.project, next_action_date: date || null } }
        : current);
    } catch {
      setDeadlineError("期限を保存できませんでした。");
    } finally {
      setSavingDeadline(false);
    }
  }

  function updateFeedbacks(apply: (feedbacks: ProjectFeedback[]) => ProjectFeedback[]) {
    setData((current) => current?.project.project_id === id
      ? { ...current, feedbacks: apply(current.feedbacks) }
      : current);
  }

  async function updateImportance(important: boolean) {
    setSavingImportance(true);
    setImportanceError("");

    try {
      const res = await fetch(`/api/projects/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ important }),
      });
      if (!res.ok) throw new Error();
      setData((current) => current?.project.project_id === id
        ? { ...current, project: { ...current.project, important } }
        : current);
    } catch {
      setImportanceError("重要の指定を保存できませんでした。");
    } finally {
      setSavingImportance(false);
    }
  }

  useEffect(() => {
    (async () => {
      const res = await fetch(`/api/projects/${id}`);
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const body = await res.json();
      if (!res.ok) {
        setError(body.error);
        return;
      }
      setData(body);
    })();
  }, [id, router]);

  if (error) {
    return (
      <div className="text-center py-16">
        <p className="text-stone-600">{error}</p>
        <Link href="/" className="text-emerald-700 text-sm hover:underline mt-2 inline-block">
          一覧に戻る
        </Link>
      </div>
    );
  }
  if (!data) return <p className="text-stone-400 text-sm">読み込み中…</p>;

  const { project: p, decisions, updates, feedbacks, relations, permissions } = data;
  const deadlineDays = daysUntil(p.feedback_deadline);
  const feedbackOpen = !!p.feedback_status && (deadlineDays === null || deadlineDays >= 0);
  const finalDeciders = relations.filter((r) => r.role === "最終決定者").map((r) => r.actor_name);
  const departments = relations.filter((r) => r.role === "実務担当者" && r.actor_type === "部署");
  const responders = relations.filter((r) => r.role === "実務担当者" && r.actor_type === "個人");
  const department = departments[0];
  const responder = responders[0];
  const departmentOptions = assignmentOptions?.departments ?? [];
  const personOptions = assignmentOptions?.members ?? [];
  const assignmentDisabled = !assignmentOptions || savingAssignment;
  const deadline = p.next_action_date;

  return (
    <div className="space-y-4">
      <div>
        <Link href="/" className="text-sm text-emerald-700 hover:underline">
          ← プロジェクト一覧
        </Link>
      </div>

      {/* 概要カード: ここだけ読めば全体が分かる情報に絞る */}
      <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {p.important && <ImportantBadge />}
            <StatusBadge status={p.status} />
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            {feedbackOpen && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/80 px-2.5 py-1 text-xs font-semibold text-amber-700">
                <BubbleIcon />
                意見募集中
              </span>
            )}
          </div>
        </div>
        <h1 className="text-xl sm:text-2xl font-bold text-stone-900 mt-3">{p.project_name}</h1>
        <p className="text-sm text-stone-500 leading-relaxed mt-1.5">{p.summary}</p>
        {p.purpose && (
          <p className="text-sm mt-2">
            <span className="text-stone-400">目的 — </span>
            {p.purpose}
          </p>
        )}

        <ProgressStepper status={p.status} />

        <div className="mt-4 space-y-1 text-sm text-stone-500">
          <p>
            次の予定 — <span className="font-bold text-stone-800">{p.next_action ?? "未定"}</span>
          </p>
          {canManage ? (
            <div className="grid gap-2 py-1 sm:grid-cols-3">
              <div>
                <label htmlFor="assignment-department">部署：</label>
                <select id="assignment-department" value={department?.actor_id ?? ""} disabled={assignmentDisabled}
                  className={inputCls} onChange={(event) => void updateAssignment("department_actor_id", event.target.value)}>
                  <option value="">未設定</option>
                  {department && !departmentOptions.some((option) => option.actor_id === department.actor_id) && (
                    <option value={department.actor_id}>{department.actor_name}</option>
                  )}
                  {departmentOptions.map((option) => (
                    <option key={option.actor_id} value={option.actor_id}>{option.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <p>対応者：</p>
                <PersonSelect label="対応者" value={responder?.actor_id ?? ""} disabled={assignmentDisabled}
                  members={personOptions} onMemberAdded={addAssignmentMember}
                  onChange={(value) => void updateAssignment("responder_actor_id", value)}
                  additionalOptions={responder && !personOptions.some((option) => option.actor_id === responder.actor_id)
                    ? [{ value: responder.actor_id, label: responder.actor_name }] : []}
                />
              </div>
              <div>
                <p>責任者：</p>
                <PersonSelect label="責任者" value={p.project_lead_id ?? ""} disabled={assignmentDisabled}
                  members={personOptions} onMemberAdded={addAssignmentMember}
                  onChange={(value) => void updateAssignment("project_lead_id", value)}
                  additionalOptions={p.project_lead_id && p.project_lead_name && !personOptions.some((option) => option.actor_id === p.project_lead_id)
                    ? [{ value: p.project_lead_id, label: p.project_lead_name }] : []}
                />
              </div>
            </div>
          ) : (
            <dl className="flex flex-wrap gap-x-5 gap-y-1">
              <div><dt className="inline">部署：</dt><dd className="inline">{departments.map((entry) => entry.actor_name).join("、") || "未設定"}</dd></div>
              <div><dt className="inline">対応者：</dt><dd className="inline">{responders.map((entry) => entry.actor_name).join("、") || "未設定"}</dd></div>
              <div><dt className="inline">責任者：</dt><dd className="inline">{p.project_lead_name ?? "未設定"}</dd></div>
            </dl>
          )}
          {assignmentError && <p role="alert" className="text-xs text-red-700">{assignmentError}</p>}
          {finalDeciders.length > 0 && <p>最終決定者：{finalDeciders.join("、")}</p>}
          <div className="flex flex-wrap items-center gap-2">
            {permissions.can_manage ? (
              <label className="inline-flex items-center gap-2">
                期限：
                <input
                  type="date"
                  value={deadline ?? ""}
                  disabled={savingDeadline}
                  onClick={(event) => event.currentTarget.showPicker?.()}
                  onChange={(event) => void updateDeadline(event.target.value)}
                  className="rounded-md border border-stone-300 bg-white px-2 py-1 text-sm text-stone-800 disabled:opacity-60"
                />
              </label>
            ) : <span>期限：<span className="font-semibold text-stone-800">{fmtDate(deadline)}</span></span>}
            <span className="text-xs text-stone-400">{fmtUpdatedLabel(p.updated_at)}</span>
          </div>
          {deadlineError && <p className="text-xs text-red-700" role="alert">{deadlineError}</p>}
        </div>

        {!permissions.public_view_only && <div className="flex flex-wrap gap-2 mt-5">
          <button type="button" aria-expanded={composerOpen} aria-controls="feedback-composer"
            onClick={() => setComposerOpen((open) => !open)}
            className={feedbackOpen ? btnPrimary : btnSecondary}
          >
            意見・質問を送る
          </button>
          {permissions.can_manage && (
            <>

              <Link href={`/projects/${p.project_id}/manage-feedback`} className={btnSecondary}>
                意見を処理する
              </Link>
            </>
          )}
        </div>}
        {!permissions.public_view_only && composerOpen && (
          <div id="feedback-composer">
            <FeedbackComposer projectId={p.project_id} onPosted={(entry) => updateFeedbacks((entries) => [entry, ...entries])} />
          </div>
        )}
        {permissions.can_manage && (
          <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
            {importanceError && <p role="alert" className="text-sm text-red-700">{importanceError}</p>}
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-stone-300 px-3 py-1.5 text-sm font-medium">
              <input
                type="checkbox"
                checked={p.important}
                disabled={savingImportance}
                onChange={(event) => updateImportance(event.target.checked)}
                className="size-4 accent-red-700"
              />
              重要
            </label>
          </div>
        )}
      </section>

      {/* 意見募集(要件6.2.2) */}
      {p.feedback_status && (
        <section
          className={`rounded-2xl border p-4 sm:p-5 ${
            feedbackOpen ? "bg-amber-50 border-amber-200" : "bg-stone-100 border-stone-200"
          }`}
        >
          <div className="flex items-center gap-2 mb-1.5">
            <h2 className="text-sm font-bold text-stone-800">意見募集</h2>
            <span
              className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                feedbackOpen ? "bg-amber-500 text-white" : "bg-stone-400 text-white"
              }`}
            >
              {feedbackOpen ? "受付中" : "受付終了"}
            </span>
            <span className="text-xs text-stone-500">
              期限 {fmtDate(p.feedback_deadline)}
              {feedbackOpen && deadlineDays !== null && `(あと${deadlineDays}日)`}
            </span>
          </div>
          <p className="text-sm whitespace-pre-wrap">{p.feedback_status}</p>
        </section>
      )}

      {/* 現在地(要件6.2.2) */}
      <Section title="現在地">
        <dl className="grid sm:grid-cols-3 gap-3">
          <div className="bg-teal-50 rounded-xl p-3">
            <dt className="text-xs font-semibold text-teal-700">現在行っていること</dt>
            <dd className="text-sm mt-1 whitespace-pre-wrap">{p.current_activity ?? "—"}</dd>
          </div>
          <div className="bg-emerald-50 rounded-xl p-3">
            <dt className="text-xs font-semibold text-emerald-700">完了したこと</dt>
            <dd className="text-sm mt-1 whitespace-pre-wrap">{p.completed_items ?? "—"}</dd>
          </div>
          <div className="bg-amber-50 rounded-xl p-3">
            <dt className="text-xs font-semibold text-amber-700">次に予定されていること</dt>
            <dd className="text-sm mt-1 whitespace-pre-wrap">{p.next_action ?? "—"}</dd>
          </div>
        </dl>
      </Section>

      <DecisionBoard
        key={p.project_id}
        projectId={p.project_id}
        decisions={decisions}
        canManage={permissions.can_manage}
        members={assignmentOptions?.members ?? null}
        onMemberAdded={addAssignmentMember}
        onSaved={(decision) => setData((current) => {
          if (current?.project.project_id !== id) return current;
          const decisions = current.decisions.some((entry) => entry.decision_id === decision.decision_id)
            ? current.decisions.map((entry) => entry.decision_id === decision.decision_id ? decision : entry)
            : [...current.decisions, decision];
          return { ...current, decisions };
        })}
      />

      <Fold title="提出された意見" count={feedbacks.length} initiallyOpen>
        {feedbacks.length === 0 && <p className="text-sm text-stone-400">公開されている意見はありません</p>}
        <div className="space-y-2">
          {feedbacks.map((feedback) => (
            <FeedbackEntry
              key={feedback.feedback_id}
              feedback={feedback}
              canDelete={permissions.is_admin}
              canEdit={!permissions.public_view_only}
              canReply={permissions.can_manage}
              onReplied={(reply) => updateFeedbacks((entries) => entries.map((entry) =>
                entry.feedback_id === feedback.feedback_id ? { ...entry, ...reply } : entry))}
              onEdited={(body) => updateFeedbacks((entries) => entries.map((entry) =>
                entry.feedback_id === feedback.feedback_id ? { ...entry, body } : entry))}
              onDeleted={() => updateFeedbacks((entries) => entries.filter((entry) =>
                entry.feedback_id !== feedback.feedback_id))}
            />
          ))}
        </div>
      </Fold>

      {permissions.is_admin && (
        <Fold title="更新履歴" count={updates.length}>
          {updates.length === 0 && <p className="text-sm text-stone-400">まだ更新はありません</p>}
          <ol className="relative border-l-2 border-stone-200 ml-2 space-y-4">
            {updates.map((u) => (
              <li key={u.update_id} className="ml-4">
                <span className="absolute -left-[7px] mt-1.5 w-3 h-3 rounded-full bg-emerald-600 border-2 border-white" />
                <p className="text-xs text-stone-500">
                  {fmtDateTime(u.created_at)} — {u.author_name ?? "不明"}
                </p>
                <dl className="text-sm mt-1 space-y-1">
                  <div>
                    <dt className="inline font-semibold text-stone-700">何が変わったか: </dt>
                    <dd className="inline whitespace-pre-wrap">{u.changed_content}</dd>
                  </div>
                  <div>
                    <dt className="inline font-semibold text-stone-700">なぜ変わったか: </dt>
                    <dd className="inline whitespace-pre-wrap">{u.change_reason}</dd>
                  </div>
                  <div>
                    <dt className="inline font-semibold text-stone-700">次に何を行うか: </dt>
                    <dd className="inline whitespace-pre-wrap">{u.next_action}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ol>
        </Fold>
      )}
    </div>
  );
}
