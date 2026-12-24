"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { FEEDBACK_STATUSES } from "@/lib/constants";
import { FeedbackStatusBadge, btnPrimary, btnSecondary, inputCls } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";

interface Fb {
  feedback_id: string;
  receipt_number: string;
  feedback_type: string;
  body: string;
  submitter_name: string;
  anonymity_type: string;
  related_department: string | null;
  importance: string | null;
  visibility: string;
  response_required: number;
  status: string;
  response: string | null;
  related_decision_id: string | null;
  created_at: string;
  updated_at: string;
}
interface DecisionOpt {
  decision_id: string;
  subject: string;
  status: string;
}

export default function ManageFeedbackPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [projectName, setProjectName] = useState("");
  const [feedbacks, setFeedbacks] = useState<Fb[]>([]);
  const [decisions, setDecisions] = useState<DecisionOpt[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [me, setMe] = useState<{ role: string } | null>(null);
  // 編集中の意見
  const [editing, setEditing] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState("");
  const [editResponse, setEditResponse] = useState("");
  const [editDecision, setEditDecision] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/projects/${id}/feedbacks`);
    if (res.status === 401) {
      router.push("/login");
      return;
    }
    const data = await res.json();
    if (!res.ok) {
      setError(data.error);
      return;
    }
    setProjectName(data.project.project_name);
    setFeedbacks(data.feedbacks);
    setDecisions(data.decisions);
  }, [id, router]);

  useEffect(() => {
    load();
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setMe(d.user));
  }, [load]);

  const startEdit = (f: Fb) => {
    setEditing(f.feedback_id);
    setEditStatus(f.status);
    setEditResponse(f.response ?? "");
    setEditDecision(f.related_decision_id ?? "");
  };

  const save = async (feedbackId: string) => {
    setBusy(true);
    const res = await fetch(`/api/feedbacks/${feedbackId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: editStatus,
        response: editResponse,
        related_decision_id: editDecision || "",
      }),
    });
    setBusy(false);
    if (res.ok) {
      setEditing(null);
      load();
    }
  };

  const remove = async (feedbackId: string) => {
    if (!confirm("この投稿を削除します。よろしいですか?(元に戻せません)")) return;
    const res = await fetch(`/api/feedbacks/${feedbackId}`, { method: "DELETE" });
    if (res.ok) load();
  };

  if (error) return <p className="text-stone-600 text-center py-16">{error}</p>;

  return (
    <div className="max-w-3xl mx-auto">
      <Link href={`/projects/${id}`} className="text-sm text-emerald-700 hover:underline">
        ← {projectName || "プロジェクト"}
      </Link>
      <h1 className="text-2xl font-bold mt-2 mb-1">意見の処理</h1>
      <p className="text-sm text-stone-500 mb-4">
        提出された意見に処理ステータスと回答を設定します。
      </p>

      {feedbacks.length === 0 && (
        <p className="text-stone-500 text-sm bg-white border border-stone-200 rounded-xl p-6 text-center">
          このプロジェクトへの意見はまだありません。
        </p>
      )}

      <div className="space-y-3">
        {feedbacks.map((f) => (
          <div key={f.feedback_id} className="bg-white border border-stone-200 rounded-xl p-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
              <span className="font-mono font-semibold text-stone-700">{f.receipt_number}</span>
              <span className="bg-stone-100 px-1.5 py-0.5 rounded-full">{f.feedback_type}</span>
              <FeedbackStatusBadge status={f.status} />
              {f.importance && <span>重要度: {f.importance}</span>}
              {f.response_required === 1 && (
                <span className="text-amber-700 font-semibold">回答希望あり</span>
              )}
            </div>
            <p className="text-sm mt-2 whitespace-pre-wrap">{f.body}</p>
            <p className="text-xs text-stone-500 mt-2">
              投稿者: {f.submitter_name}
              {f.anonymity_type === "表示上匿名" && "(一般には匿名表示)"} /{" "}
              {f.related_department && `関係部署: ${f.related_department} / `}
              公開範囲: {f.visibility} / {fmtDateTime(f.created_at)}
            </p>
            {f.response && editing !== f.feedback_id && (
              <div className="mt-2 bg-emerald-50 rounded-xl p-2.5">
                <p className="text-xs font-semibold text-emerald-800">回答</p>
                <p className="text-sm mt-0.5 whitespace-pre-wrap">{f.response}</p>
              </div>
            )}

            {editing === f.feedback_id ? (
              <div className="mt-3 border-t border-stone-100 pt-3 space-y-3">
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-stone-600 mb-1">処理ステータス</label>
                    <select value={editStatus} onChange={(e) => setEditStatus(e.target.value)} className={inputCls}>
                      {FEEDBACK_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-600 mb-1">関連する意思決定</label>
                    <select value={editDecision} onChange={(e) => setEditDecision(e.target.value)} className={inputCls}>
                      <option value="">関連付けなし</option>
                      {decisions.map((d) => (
                        <option key={d.decision_id} value={d.decision_id}>
                          {d.subject}({d.status})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">回答</label>
                  <textarea
                    value={editResponse}
                    onChange={(e) => setEditResponse(e.target.value)}
                    rows={3}
                    className={inputCls}
                    placeholder="投稿者に表示される回答を入力"
                  />
                </div>
                <div className="flex gap-2">
                  <button onClick={() => save(f.feedback_id)} disabled={busy} className={btnPrimary}>
                    {busy ? "保存中…" : "保存する"}
                  </button>
                  <button onClick={() => setEditing(null)} className={btnSecondary}>
                    キャンセル
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2 mt-3">
                <button onClick={() => startEdit(f)} className={btnSecondary}>
                  処理・回答する
                </button>
                {me?.role === "admin" && (
                  <button
                    onClick={() => remove(f.feedback_id)}
                    className="text-sm text-red-600 border border-red-200 rounded-full px-4 py-2 hover:bg-red-50"
                  >
                    削除(管理者)
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
