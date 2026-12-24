"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ANONYMITY_TYPES,
  FEEDBACK_TYPES,
  FEEDBACK_VISIBILITIES,
  IMPORTANCE_LEVELS,
} from "@/lib/constants";
import { FormLabel, Section, btnPrimary, btnSecondary, inputCls } from "@/components/ui";
import { FeedbackStatusBadge } from "@/components/ui";

interface ProjectInfo {
  project_name: string;
  feedback_status: string | null;
  feedback_deadline: string | null;
}
interface DecisionOpt {
  decision_id: string;
  subject: string;
  status: string;
  feedback_allowed: number;
}

interface Receipt {
  receipt_number: string;
  status: string;
  response_estimate: string;
}

export default function FeedbackPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [project, setProject] = useState<ProjectInfo | null>(null);
  const [decisions, setDecisions] = useState<DecisionOpt[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);

  // 入力値
  const [feedbackType, setFeedbackType] = useState("");
  const [body, setBody] = useState("");
  const [visibility, setVisibility] = useState("");
  const [anonymity, setAnonymity] = useState<string>("記名");
  const [relatedDepartment, setRelatedDepartment] = useState("");
  const [relatedBusiness, setRelatedBusiness] = useState("");
  const [importance, setImportance] = useState("");
  const [responseRequired, setResponseRequired] = useState(false);
  const [attachmentName, setAttachmentName] = useState("");
  const [relatedDecisionId, setRelatedDecisionId] = useState("");

  useEffect(() => {
    (async () => {
      const res = await fetch(`/api/projects/${id}`);
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.error);
        return;
      }
      setProject(data.project);
      setDecisions(
        data.decisions.filter((d: DecisionOpt) => d.status !== "決定済み")
      );
    })();
  }, [id, router]);

  const submit = async () => {
    setError(null);
    if (!feedbackType || !body.trim() || !visibility) {
      setError("「意見の種類」「意見本文」「公開範囲」は必須です。");
      return;
    }
    setBusy(true);
    const res = await fetch(`/api/projects/${id}/feedbacks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        feedback_type: feedbackType,
        body,
        visibility,
        anonymity_type: anonymity,
        related_department: relatedDepartment || null,
        related_business: relatedBusiness || null,
        importance: importance || null,
        response_required: responseRequired,
        attachment_name: attachmentName || null,
        related_decision_id: relatedDecisionId || null,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error);
      return;
    }
    setReceipt(data);
    window.scrollTo(0, 0);
  };

  if (error && !project) {
    return <p className="text-stone-600 text-center py-16">{error}</p>;
  }
  if (!project) return <p className="text-stone-400 text-sm">読み込み中…</p>;

  // 投稿完了画面(要件6.3.6)
  if (receipt) {
    return (
      <div className="max-w-xl mx-auto space-y-4">
        <section className="bg-white rounded-xl border border-emerald-300 p-6 text-center">
          <div className="text-4xl mb-2">✅</div>
          <h1 className="text-xl font-bold text-emerald-700">意見を受け付けました</h1>
          <p className="text-sm text-stone-600 mt-3">
            受付番号: <span className="font-mono font-bold text-lg">{receipt.receipt_number}</span>
          </p>
          <p className="text-sm text-stone-600 mt-1">
            現在の処理状況: <FeedbackStatusBadge status={receipt.status} />
          </p>
          <p className="text-xs text-stone-500 mt-3">{receipt.response_estimate}</p>
        </section>
        <Section title="投稿内容の確認">
          <dl className="text-sm space-y-2">
            <div><span className="text-xs text-stone-500 block">対象プロジェクト</span>{project.project_name}</div>
            <div><span className="text-xs text-stone-500 block">意見の種類</span>{feedbackType}</div>
            <div><span className="text-xs text-stone-500 block">本文</span><span className="whitespace-pre-wrap">{body}</span></div>
            <div><span className="text-xs text-stone-500 block">公開範囲</span>{visibility}</div>
            <div><span className="text-xs text-stone-500 block">氏名表示</span>{anonymity}</div>
          </dl>
        </Section>
        <div className="flex gap-2 justify-center">
          <Link href={`/projects/${id}`} className={btnSecondary}>
            プロジェクトに戻る
          </Link>
          <Link href="/my-feedback" className={btnPrimary}>
            自分の投稿を確認する
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto">
      <Link href={`/projects/${id}`} className="text-sm text-emerald-700 hover:underline">
        ← {project.project_name}
      </Link>
      <h1 className="text-2xl font-bold mt-2 mb-1">意見の提出</h1>
      <p className="text-sm text-stone-500 mb-4">
        質問・提案・懸念など、どんな内容でも1分程度で提出できます。
      </p>

      {project.feedback_status && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4 text-sm">
          <span className="font-semibold text-amber-700">現在の意見募集事項: </span>
          {project.feedback_status}
        </div>
      )}

      <div className="bg-white rounded-xl border border-stone-200 p-4 sm:p-6 space-y-4">
        <div>
          <FormLabel required>対象プロジェクト</FormLabel>
          <p className="text-sm bg-stone-50 border border-stone-200 rounded-md px-3 py-2">
            {project.project_name}
          </p>
        </div>

        <div>
          <FormLabel required>意見の種類</FormLabel>
          <div className="grid grid-cols-2 gap-1.5">
            {FEEDBACK_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFeedbackType(t)}
                className={`text-sm px-3 py-2 rounded-lg border text-left ${
                  feedbackType === t
                    ? "bg-stone-900 text-white border-stone-900"
                    : "bg-white border-stone-300 hover:border-stone-400"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div>
          <FormLabel required>意見本文</FormLabel>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={5}
            placeholder="内容を自由にお書きください。"
            className={inputCls}
          />
        </div>

        <div>
          <FormLabel required>公開範囲</FormLabel>
          <div className="space-y-1.5">
            {FEEDBACK_VISIBILITIES.map((v) => (
              <label key={v} className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="visibility"
                  checked={visibility === v}
                  onChange={() => setVisibility(v)}
                />
                {v}
              </label>
            ))}
          </div>
        </div>

        <div>
          <FormLabel>氏名表示</FormLabel>
          <div className="space-y-1.5">
            {ANONYMITY_TYPES.map((a) => (
              <label key={a} className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="anonymity"
                  checked={anonymity === a}
                  onChange={() => setAnonymity(a)}
                />
                {a}
                {a === "表示上匿名" && (
                  <span className="text-xs text-stone-500">
                    (画面上は匿名。担当者・管理者には氏名が表示されます)
                  </span>
                )}
              </label>
            ))}
          </div>
        </div>

        <details className="border-t border-stone-100 pt-3">
          <summary className="text-sm font-medium text-stone-600 cursor-pointer">
            任意項目(関係部署・重要度など)
          </summary>
          <div className="space-y-3 mt-3">
            {decisions.length > 0 && (
              <div>
                <FormLabel>関連する未決定事項</FormLabel>
                <select
                  value={relatedDecisionId}
                  onChange={(e) => setRelatedDecisionId(e.target.value)}
                  className={inputCls}
                >
                  <option value="">選択しない</option>
                  {decisions.map((d) => (
                    <option key={d.decision_id} value={d.decision_id}>
                      {d.subject}({d.status})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <FormLabel>関係部署</FormLabel>
              <input value={relatedDepartment} onChange={(e) => setRelatedDepartment(e.target.value)} className={inputCls} placeholder="例: 経理部" />
            </div>
            <div>
              <FormLabel>関係業務</FormLabel>
              <input value={relatedBusiness} onChange={(e) => setRelatedBusiness(e.target.value)} className={inputCls} placeholder="例: 月次決算" />
            </div>
            <div>
              <FormLabel>重要度</FormLabel>
              <select value={importance} onChange={(e) => setImportance(e.target.value)} className={inputCls}>
                <option value="">未選択</option>
                {IMPORTANCE_LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={responseRequired}
                onChange={(e) => setResponseRequired(e.target.checked)}
              />
              回答を希望する
            </label>
            <div>
              <FormLabel>添付資料(ファイル名のみ記録)</FormLabel>
              <input value={attachmentName} onChange={(e) => setAttachmentName(e.target.value)} className={inputCls} placeholder="例: 業務フロー図.pdf" />
            </div>
          </div>
        </details>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex gap-2 pt-1">
          <button onClick={submit} disabled={busy} className={btnPrimary}>
            {busy ? "送信中…" : "意見を送信する"}
          </button>
          <Link href={`/projects/${id}`} className={btnSecondary}>
            キャンセル
          </Link>
        </div>
      </div>
    </div>
  );
}
