"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FeedbackStatusBadge } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";

interface Fb {
  feedback_id: string;
  receipt_number: string;
  project_id: string;
  project_name: string;
  feedback_type: string;
  body: string;
  status: string;
  response: string | null;
  related_decision: { subject: string; status: string } | null;
  visibility: string;
  anonymity_type: string;
  created_at: string;
  updated_at: string;
}

// 自分が提出した意見の確認画面(要件6.3.8)
export default function MyFeedbackPage() {
  const [feedbacks, setFeedbacks] = useState<Fb[] | null>(null);
  const router = useRouter();

  useEffect(() => {
    (async () => {
      const res = await fetch("/api/feedbacks/mine");
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const data = await res.json();
      setFeedbacks(data.feedbacks);
    })();
  }, [router]);

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold mb-1">自分の投稿</h1>
      <p className="text-sm text-stone-500 mb-4">
        提出した意見の内容と処理状況を確認できます。
      </p>

      {feedbacks === null && <p className="text-stone-400 text-sm">読み込み中…</p>}
      {feedbacks !== null && feedbacks.length === 0 && (
        <p className="text-stone-500 text-sm bg-white border border-stone-200 rounded-xl p-6 text-center">
          まだ意見を投稿していません。プロジェクト詳細画面から提出できます。
        </p>
      )}

      <div className="space-y-3">
        {feedbacks?.map((f) => (
          <div key={f.feedback_id} className="bg-white border border-stone-200 rounded-xl p-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
              <span className="font-mono font-semibold text-stone-700">{f.receipt_number}</span>
              <FeedbackStatusBadge status={f.status} />
              <span className="bg-stone-100 px-1.5 py-0.5 rounded-full">{f.feedback_type}</span>
            </div>
            <Link
              href={`/projects/${f.project_id}`}
              className="block text-sm font-semibold text-emerald-700 hover:underline mt-1.5"
            >
              {f.project_name}
            </Link>
            <p className="text-sm mt-1.5 whitespace-pre-wrap">{f.body}</p>
            {f.response && (
              <div className="mt-2 bg-emerald-50 rounded-xl p-2.5">
                <p className="text-xs font-semibold text-emerald-800">担当者からの回答</p>
                <p className="text-sm mt-0.5 whitespace-pre-wrap">{f.response}</p>
              </div>
            )}
            {f.related_decision && (
              <p className="text-xs text-stone-500 mt-2">
                関連する意思決定: {f.related_decision.subject}({f.related_decision.status})
              </p>
            )}
            <p className="text-xs text-stone-400 mt-2">
              公開範囲: {f.visibility} / 氏名表示: {f.anonymity_type} / 投稿:{" "}
              {fmtDateTime(f.created_at)} / 最終更新: {fmtDateTime(f.updated_at)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
