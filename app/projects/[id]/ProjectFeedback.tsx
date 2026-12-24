"use client";

import { useEffect, useState, type FormEvent, type KeyboardEvent } from "react";
import { FeedbackStatusBadge } from "@/components/ui";
import PersonSelect from "@/components/PersonSelect";
import type { CommitteeMember } from "@/lib/committeeRoster";
import { fmtDateTime } from "@/lib/format";

export interface ProjectFeedback {
  feedback_id: string;
  receipt_number: string;
  feedback_type: string;
  body: string;
  status: string;
  response: string | null;
  response_signer_name: string | null;
  response_signer_actor_id: string | null;
  submitter_display_name: string;
  is_mine: boolean;
  created_at: string;
}

function MessageComposer({
  reply = false, initialBody = "", initialSigner = "", onSend,
}: {
  reply?: boolean;
  initialBody?: string;
  initialSigner?: string;
  onSend: (body: string, signer: string) => Promise<void>;
}) {
  const [body, setBody] = useState(initialBody);
  const [signer, setSigner] = useState(initialSigner);
  const [members, setMembers] = useState<CommitteeMember[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/actors", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const data = await response.json();
        setMembers(data.members);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("人物名簿を読み込めませんでした。");
      });
    return () => controller.abort();
  }, []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !body.trim()) return;
    if (!signer) {
      setError(reply ? "回答者を選択してください。" : "投稿者を選択してください。");
      return;
    }

    setBusy(true);
    setError("");
    try {
      await onSend(body.trim(), signer);
      setBody("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : (reply ? "回答を送信できませんでした。" : "意見を送信できませんでした。"));
    } finally {
      setBusy(false);
    }
  }

  function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  return (
    <form onSubmit={send} className="mt-3 rounded-xl border border-stone-300 p-3">
      <textarea
        aria-label={reply ? "回答" : "意見・質問"}
        placeholder={reply ? "回答を入力" : "意見・質問を入力"}
        rows={2}
        autoFocus
        value={body}
        onChange={(event) => setBody(event.target.value)}
        onKeyDown={sendOnEnter}
        className="block w-full resize-y rounded-md p-1 text-sm focus-visible:outline-stone-400"
      />
      <div className="mt-2 flex items-center justify-end gap-2">
        <PersonSelect
          label={reply ? "回答者" : "投稿者"}
          placeholder={reply ? "回答者を選択" : "投稿者を選択"}
          value={signer}
          onChange={setSigner}
          members={members}
          onMemberAdded={(member) => setMembers((current) =>
            current.some((entry) => entry.actor_id === member.actor_id) ? current : [...current, member])}
        />
        <button
          type="submit"
          aria-label="送信"
          title="送信（Enter）"
          disabled={busy || !body.trim()}
          className="grid size-8 place-items-center rounded-full bg-stone-900 text-white disabled:opacity-40"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 5v6a3 3 0 0 1-3 3H4m5-5-5 5 5 5" />
          </svg>
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-700" role="alert">{error}</p>}
    </form>
  );
}

export function FeedbackComposer({ projectId, onPosted }: {
  projectId: string;
  onPosted: (feedback: ProjectFeedback) => void;
}) {
  async function post(body: string, signer: string) {
    const response = await fetch(`/api/projects/${projectId}/feedbacks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        body,
        feedback_type: "質問",
        visibility: "全職員に公開",
        signer_actor_id: signer,
      }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    onPosted({
      feedback_id: result.feedback_id,
      receipt_number: result.receipt_number,
      feedback_type: "質問",
      body,
      status: result.status,
      response: null,
      response_signer_name: null,
      response_signer_actor_id: null,
      submitter_display_name: result.signer_name,
      is_mine: true,
      created_at: result.created_at,
    });
  }

  return <MessageComposer onSend={post} />;
}

type FeedbackReply = Pick<ProjectFeedback, "response" | "response_signer_name" | "response_signer_actor_id">;

export function FeedbackEntry({ feedback, canDelete, canEdit, canReply, onEdited, onReplied, onDeleted }: {
  feedback: ProjectFeedback;
  canDelete: boolean;
  canEdit: boolean;
  canReply: boolean;
  onEdited: (body: string) => void;
  onReplied: (reply: FeedbackReply) => void;
  onDeleted: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [replying, setReplying] = useState(false);
  const [draft, setDraft] = useState(feedback.body);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function reply(body: string, signer: string) {
    const response = await fetch(`/api/feedbacks/${feedback.feedback_id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ response: body, response_signer_actor_id: signer }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    onReplied({
      response: result.response,
      response_signer_name: result.response_signer_name,
      response_signer_actor_id: result.response_signer_actor_id,
    });
    setReplying(false);
  }

  async function save() {
    if (!draft.trim()) return;
    await change("PATCH");
  }

  async function change(method: "PATCH" | "DELETE") {
    if (busy) return;
    if (method === "DELETE" && !window.confirm("この意見を削除しますか？")) return;
    setBusy(true);
    setError("");

    try {
      const response = await fetch(`/api/feedbacks/${feedback.feedback_id}`, method === "PATCH"
        ? { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body: draft.trim() }) }
        : { method });
      if (!response.ok) throw new Error();
      if (method === "DELETE") onDeleted();
      else {
        onEdited(draft.trim());
        setEditing(false);
      }
    } catch {
      setError(method === "DELETE" ? "意見を削除できませんでした。" : "編集を保存できませんでした。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-stone-200 p-3">
      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
        <span className="rounded-full bg-stone-100 px-1.5 py-0.5">{feedback.feedback_type}</span>
        <FeedbackStatusBadge status={feedback.status} />
        <span>{feedback.receipt_number}</span>
        <span>{feedback.submitter_display_name}</span>
        <span>{fmtDateTime(feedback.created_at)}</span>
        {feedback.is_mine && <span className="font-semibold text-emerald-700">自分の投稿</span>}
      </div>
      {editing ? (
        <form onSubmit={(event) => { event.preventDefault(); void save(); }} className="mt-2">
          <textarea aria-label="意見を編集" rows={2} value={draft} autoFocus
            onChange={(event) => setDraft(event.target.value)}
            className="block w-full rounded-lg border border-stone-300 p-2 text-sm"
          />
          <div className="mt-2 flex justify-end gap-3 text-xs">
            <button type="button" disabled={busy} onClick={() => { setEditing(false); setError(""); }}>キャンセル</button>
            <button type="submit" disabled={busy || !draft.trim()} className="font-semibold text-emerald-700 disabled:opacity-50">保存</button>
          </div>
        </form>
      ) : (
        <>
          <p className="mt-1.5 whitespace-pre-wrap wrap-anywhere text-sm">{feedback.body}</p>
          <div className="mt-2 flex justify-end gap-3 text-xs">
            {canReply && (
              <button type="button" disabled={busy} aria-expanded={replying}
                className="font-medium text-emerald-700 hover:underline"
                onClick={() => setReplying((open) => !open)}>回答</button>
            )}
            {canEdit && <button type="button" disabled={busy} className="font-medium text-stone-700 hover:underline"
              onClick={() => { setDraft(feedback.body); setError(""); setReplying(false); setEditing(true); }}>編集</button>}
            {canDelete && (
              <button type="button" disabled={busy} className="font-medium text-red-700 hover:underline"
                onClick={() => void change("DELETE")}>削除</button>
            )}
          </div>
        </>
      )}
      {error && <p className="mt-2 text-sm text-red-700" role="alert">{error}</p>}
      {replying && canReply && (
        <MessageComposer reply initialBody={feedback.response ?? ""}
          initialSigner={feedback.response_signer_actor_id ?? ""} onSend={reply} />
      )}
      {feedback.response && !replying && (
        <div className="mt-2 rounded-xl bg-emerald-50 p-2.5">
          <p className="text-xs font-semibold text-emerald-800">{feedback.response_signer_name ? `${feedback.response_signer_name}の回答` : "担当者からの回答"}</p>
          <p className="mt-0.5 whitespace-pre-wrap text-sm">{feedback.response}</p>
        </div>
      )}
    </div>
  );
}
