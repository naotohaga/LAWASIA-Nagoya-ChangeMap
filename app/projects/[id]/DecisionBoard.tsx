"use client";

import { useState, type FormEvent } from "react";
import PersonSelect from "@/components/PersonSelect";
import { Section, inputCls, btnPrimary, btnSecondary } from "@/components/ui";
import type { CommitteeMember } from "@/lib/committeeRoster";
import type { DecisionStatus } from "@/lib/constants";
import { fmtDate } from "@/lib/format";
import type { Decision } from "@/lib/types";

export type BoardDecision = Pick<Decision,
  "decision_id" | "subject" | "status" | "planned_decision_date" | "decision_maker_id" |
  "decision_content" | "rationale" | "alternatives" | "review_condition" | "decided_at" | "feedback_allowed"
> & { decision_maker_name: string | null };

const columns = [
  { status: "未決定", color: "border-amber-200 bg-amber-50", dot: "bg-amber-500" },
  { status: "検討中", color: "border-sky-200 bg-sky-50", dot: "bg-sky-500" },
  { status: "決定済み", color: "border-emerald-200 bg-emerald-50", dot: "bg-emerald-500" },
] as const;

interface DecisionDraft {
  id: string | null;
  subject: string;
  deadline: string;
  makerId: string;
  makerName: string | null;
  status: DecisionStatus;
}

export default function DecisionBoard({ projectId, decisions, canManage, members, onMemberAdded, onSaved }: {
  projectId: string;
  decisions: BoardDecision[];
  canManage: boolean;
  members: CommitteeMember[] | null;
  onMemberAdded: (member: CommitteeMember) => void;
  onSaved: (entry: BoardDecision) => void;
}) {
  const [draft, setDraft] = useState<DecisionDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function open(status: DecisionStatus, decision?: BoardDecision) {
    setError("");
    setDraft({
      id: decision?.decision_id ?? null,
      subject: decision?.subject ?? "",
      deadline: decision?.planned_decision_date ?? "",
      makerId: decision?.decision_maker_id ?? "",
      makerName: decision?.decision_maker_name ?? null,
      status,
    });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || busy || !draft.subject.trim()) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const status = submitter instanceof HTMLButtonElement && submitter.value ? submitter.value : draft.status;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/projects/${projectId}/decisions`, {
        method: draft.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision_id: draft.id,
          subject: draft.subject,
          planned_decision_date: draft.deadline || null,
          decision_maker_id: draft.makerId || null,
          status,
        }),
      });
      const entry = await res.json();
      if (!res.ok) throw new Error(entry.error);
      onSaved(entry);
      setDraft(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "意思決定を保存できませんでした。");
    } finally {
      setBusy(false);
    }
  }

  const editor = draft && (
    <form onSubmit={save} className="space-y-2 rounded-lg border border-stone-200 bg-white p-3">
      <label className="block text-xs font-medium text-stone-600">
        題名
        <input className={inputCls} required autoFocus value={draft.subject} disabled={busy}
          onChange={(event) => setDraft({ ...draft, subject: event.target.value })} />
      </label>
      <label className="block text-xs font-medium text-stone-600">
        期限
        <input type="date" value={draft.deadline} disabled={busy} className={inputCls}
          onChange={(event) => setDraft({ ...draft, deadline: event.target.value })} />
      </label>
      <div>
        <p className="text-xs font-medium text-stone-600">決定者</p>
        <PersonSelect label="決定者" value={draft.makerId} members={members ?? []} disabled={busy || !members}
          onChange={(makerId) => setDraft({ ...draft, makerId })} onMemberAdded={onMemberAdded}
          additionalOptions={draft.makerId && draft.makerName && !members?.some((member) => member.actor_id === draft.makerId)
            ? [{ value: draft.makerId, label: draft.makerName }] : []}
        />
      </div>
      {error && <p className="text-xs text-red-700" role="alert">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="submit" className={`order-last ${btnPrimary}`} disabled={busy}>保存</button>
        {draft.id && columns.filter(({ status }) => status !== draft.status).map(({ status }) => (
          <button key={status} type="submit" value={status} disabled={busy} className={btnSecondary}>
            {status}へ移動
          </button>
        ))}
        <button type="button" className={btnSecondary} disabled={busy} onClick={() => setDraft(null)}>キャンセル</button>

      </div>
    </form>
  );

  return (
    <Section title="意思決定">
      <div className="grid items-start gap-3 md:grid-cols-3">
        {columns.map(({ status, color, dot }) => {
          const entries = decisions.filter((entry) => entry.status === status);
          const adding = draft?.id === null && draft.status === status;
          return (
            <section key={status} aria-label={status} className={`space-y-2 rounded-xl border p-3 ${color}`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                  <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${dot}`} />
                  {status}<span className="text-xs font-normal text-stone-500">{entries.length}件</span>
                </h3>
                {canManage && (
                  <button type="button" onClick={() => open(status)} disabled={busy}
                    aria-label={`${status}に追加`} className="text-xs font-semibold text-stone-700 hover:underline">
                    ＋追加
                  </button>
                )}
              </div>

              {adding && editor}
              {!adding && entries.length === 0 && <p className="py-3 text-center text-xs text-stone-500">まだありません</p>}
              {entries.map((decision) => {
                if (draft?.id === decision.decision_id) return <div key={decision.decision_id}>{editor}</div>;
                const cardFields = (
                  <>
                    <span className="block wrap-anywhere text-sm font-semibold text-stone-900">{decision.subject}</span>
                    <span className="mt-1 block text-xs text-stone-600">期限：{fmtDate(decision.planned_decision_date)}</span>
                    <span className="block text-xs text-stone-600">決定者：{decision.decision_maker_name ?? "未設定"}</span>
                  </>
                );
                return (
                  <article key={decision.decision_id} className="rounded-lg border border-stone-200 bg-white p-3">
                    {canManage ? (
                      <button type="button" disabled={busy} onClick={() => open(status, decision)}
                        className="w-full text-left hover:underline">{cardFields}</button>
                    ) : cardFields}
                    {(decision.decided_at || !!decision.feedback_allowed || decision.decision_content || decision.rationale || decision.alternatives || decision.review_condition) && (
                      <details className="mt-2 whitespace-pre-wrap wrap-anywhere text-xs text-stone-600">
                        <summary className="cursor-pointer">詳細</summary>
                        {decision.decided_at && <p>決定日：{fmtDate(decision.decided_at)}</p>}
                        {!!decision.feedback_allowed && <p>意見提出：受付中</p>}
                        {decision.decision_content && <p>{decision.decision_content}</p>}
                        {decision.rationale && <p>理由・判断基準：{decision.rationale}</p>}
                        {decision.alternatives && <p>選択肢：{decision.alternatives}</p>}
                        {decision.review_condition && <p>再検討条件：{decision.review_condition}</p>}
                      </details>
                    )}
                  </article>
                );
              })}
            </section>
          );
        })}
      </div>
    </Section>
  );
}
