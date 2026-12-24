"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  DECISION_STATUSES,
  NOTIFICATION_TARGETS,
  PROJECT_STATUSES,
  UPDATE_TEMPLATES,
} from "@/lib/constants";
import { btnPrimary, btnSecondary, inputCls } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";

interface ProjectInfo {
  project_id: string;
  project_name: string;
  status: string;
  planned_release_date: string | null;
  next_action: string | null;
  next_action_date: string | null;
  current_activity: string | null;
  completed_items: string | null;
  feedback_status: string | null;
  feedback_deadline: string | null;
  visibility: string;
}
interface PastUpdate {
  update_id: string;
  changed_content: string;
  change_reason: string;
  next_action: string;
  author_name: string | null;
  created_at: string;
}
interface NewDecision {
  subject: string;
  status: string;
  decision_content: string;
  rationale: string;
  planned_decision_date: string;
  feedback_allowed: boolean;
}

// 必須3項目の入力欄(番号バッジ+記入例)
function RequiredField({
  no,
  label,
  hint,
  value,
  onChange,
  placeholder,
}: {
  no: number;
  label: string;
  hint: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-1">
        <span className="w-6 h-6 rounded-full bg-stone-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
          {no}
        </span>
        <label className="text-sm font-bold text-stone-800">{label}</label>
        <span className="text-xs text-stone-400">{hint}</span>
      </div>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={2}
        placeholder={placeholder}
        className={inputCls}
      />
    </div>
  );
}

// 追加項目用の小さな折りたたみ
function OptionFold({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="border border-stone-200 rounded-xl group">
      <summary className="cursor-pointer list-none select-none flex items-center justify-between px-3 py-2.5">
        <span className="text-sm font-medium text-stone-700">{title}</span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="text-stone-400 transition-transform group-open:rotate-180"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </summary>
      <div className="px-3 pb-3 space-y-3">{children}</div>
    </details>
  );
}

export default function ProjectUpdatePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const draftKey = `changemap-draft-${id}`;

  const [project, setProject] = useState<ProjectInfo | null>(null);
  const [pastUpdates, setPastUpdates] = useState<PastUpdate[]>([]);
  const [canManage, setCanManage] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);

  // 必須3項目(要件6.4.2)
  const [changed, setChanged] = useState("");
  const [reason, setReason] = useState("");
  const [next, setNext] = useState("");
  // 追加入力項目(要件6.4.3)
  const [status, setStatus] = useState("");
  const [releaseDate, setReleaseDate] = useState("");
  const [nextActionDate, setNextActionDate] = useState("");
  const [currentActivity, setCurrentActivity] = useState("");
  const [completedItems, setCompletedItems] = useState("");
  const [feedbackStatus, setFeedbackStatus] = useState("");
  const [feedbackDeadline, setFeedbackDeadline] = useState("");
  const [notifyTarget, setNotifyTarget] = useState("影響対象者");
  const [decisions, setDecisions] = useState<NewDecision[]>([]);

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
      setPastUpdates(data.updates);
      setCanManage(data.permissions.can_manage);
      setStatus(data.project.status);
      setReleaseDate(data.project.planned_release_date ?? "");
      setNextActionDate(data.project.next_action_date ?? "");
      setCurrentActivity(data.project.current_activity ?? "");
      setCompletedItems(data.project.completed_items ?? "");
      setFeedbackStatus(data.project.feedback_status ?? "");
      setFeedbackDeadline(data.project.feedback_deadline ?? "");
      // 下書きの復元(要件6.4.4)
      const draft = localStorage.getItem(draftKey);
      if (draft) {
        try {
          const d = JSON.parse(draft);
          setChanged(d.changed ?? "");
          setReason(d.reason ?? "");
          setNext(d.next ?? "");
          setDraftSavedAt(d.saved_at ?? null);
        } catch {
          /* 壊れた下書きは無視 */
        }
      }
    })();
  }, [id, router, draftKey]);

  const saveDraft = useCallback(() => {
    const saved_at = new Date().toISOString();
    localStorage.setItem(draftKey, JSON.stringify({ changed, reason, next, saved_at }));
    setDraftSavedAt(saved_at);
  }, [draftKey, changed, reason, next]);

  const applyTemplate = (t: (typeof UPDATE_TEMPLATES)[number]) => {
    if (!changed) setChanged(t.changed);
    if (!reason) setReason(t.reason);
    if (!next) setNext(t.next);
  };

  const validate = () => {
    const w: string[] = [];
    if (!changed.trim()) w.push("「何が変わったか」が未入力です");
    if (!reason.trim()) w.push("「なぜ変わったか」が未入力です");
    if (!next.trim()) w.push("「次に何を行うか」が未入力です");
    setWarnings(w);
    return w.length === 0;
  };

  const submit = async () => {
    if (!validate()) {
      setPreview(false);
      return;
    }
    setBusy(true);
    setError(null);
    const payload: Record<string, unknown> = {
      changed_content: changed,
      change_reason: reason,
      next_action: next,
      notification_target: notifyTarget,
      current_activity: currentActivity,
      completed_items: completedItems,
      feedback_status: feedbackStatus || "",
      feedback_deadline: feedbackDeadline || "",
      next_action_date: nextActionDate || "",
      planned_release_date: releaseDate || "",
      new_decisions: decisions
        .filter((d) => d.subject.trim())
        .map((d) => ({
          ...d,
          planned_decision_date: d.planned_decision_date || null,
        })),
    };
    if (status && status !== project?.status) payload.status = status;
    const res = await fetch(`/api/projects/${id}/updates`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error);
      setPreview(false);
      return;
    }
    localStorage.removeItem(draftKey);
    router.push(`/projects/${id}`);
  };

  if (error && !project) return <p className="text-stone-600 text-center py-16">{error}</p>;
  if (!project || canManage === null) return <p className="text-stone-400 text-sm">読み込み中…</p>;
  if (!canManage) {
    return (
      <div className="text-center py-16">
        <p className="text-stone-600">このプロジェクトを更新する権限がありません。</p>
        <Link href={`/projects/${id}`} className="text-emerald-700 text-sm hover:underline mt-2 inline-block">
          プロジェクトに戻る
        </Link>
      </div>
    );
  }

  const statusChanged = status !== project.status;
  const extras: string[] = [];
  if (statusChanged) extras.push(`ステータス: ${project.status} → ${status}`);
  if (releaseDate !== (project.planned_release_date ?? "")) extras.push("導入予定日の変更");
  if (feedbackStatus !== (project.feedback_status ?? ""))
    extras.push(feedbackStatus ? "意見募集の設定" : "意見募集の終了");
  const decisionCount = decisions.filter((d) => d.subject.trim()).length;
  if (decisionCount > 0) extras.push(`決定事項の追加 ${decisionCount}件`);

  return (
    <div className="max-w-2xl mx-auto">
      <Link href={`/projects/${id}`} className="text-sm text-emerald-700 hover:underline">
        ← {project.project_name}
      </Link>
      <h1 className="text-2xl font-bold mt-2 mb-1">状況の更新</h1>
      <p className="text-sm text-stone-500 mb-4">
        下の3つに答えるだけで更新できます。それ以外の入力は任意です。
      </p>

      <div className="bg-white rounded-2xl border border-stone-200/80 p-4 sm:p-6 space-y-5">
        <RequiredField
          no={1}
          label="何が変わったか"
          hint="事実をひとこと"
          value={changed}
          onChange={setChanged}
          placeholder="例: 試験導入を完了し、評価結果をまとめました。"
        />
        <RequiredField
          no={2}
          label="なぜ変わったか"
          hint="理由・きっかけ"
          value={reason}
          onChange={setReason}
          placeholder="例: 予定していた2か月の試験期間が終了したためです。"
        />
        <RequiredField
          no={3}
          label="次に何を行うか"
          hint="今後の予定"
          value={next}
          onChange={setNext}
          placeholder="例: 評価結果をもとに、8月中に全社導入の計画を作成します。"
        />

        {/* 入力支援: 文例と過去の更新(要件6.4.4) */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-400">
          迷ったら文例:
          {UPDATE_TEMPLATES.map((t) => (
            <button
              key={t.label}
              onClick={() => applyTemplate(t)}
              className="text-xs text-stone-600 border border-stone-300 bg-white rounded-full px-2.5 py-1 hover:border-stone-400"
            >
              {t.label}
            </button>
          ))}
        </div>
        {pastUpdates.length > 0 && (
          <details className="bg-stone-50 rounded-xl p-3 -mt-2">
            <summary className="text-xs text-stone-500 cursor-pointer select-none">
              前回の更新を見る({fmtDateTime(pastUpdates[0].created_at)})
            </summary>
            <div className="mt-2 space-y-3 max-h-60 overflow-y-auto">
              {pastUpdates.map((u) => (
                <div key={u.update_id} className="text-xs border-l-2 border-stone-300 pl-2">
                  <p className="text-stone-400">
                    {fmtDateTime(u.created_at)} — {u.author_name}
                  </p>
                  <p>何が: {u.changed_content}</p>
                  <p>なぜ: {u.change_reason}</p>
                  <p>次に: {u.next_action}</p>
                </div>
              ))}
            </div>
          </details>
        )}

        {/* 追加項目: 変えたいものだけ開く(要件6.4.3) */}
        <div className="space-y-2 border-t border-stone-100 pt-4">
          <p className="text-xs text-stone-400">変更がある場合だけ開いてください(任意)</p>

          <OptionFold title="ステータス・予定日を変える">
            <div className="grid sm:grid-cols-3 gap-3 pt-1">
              <div>
                <label className="block text-xs text-stone-500 mb-1">ステータス</label>
                <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls}>
                  {PROJECT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-stone-500 mb-1">導入予定日</label>
                <input type="date" value={releaseDate} onChange={(e) => setReleaseDate(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className="block text-xs text-stone-500 mb-1">次回予定日</label>
                <input type="date" value={nextActionDate} onChange={(e) => setNextActionDate(e.target.value)} className={inputCls} />
              </div>
            </div>
            {statusChanged && (
              <p className="text-xs text-amber-600">
                ステータスが「{project.status}」→「{status}」に変わります
              </p>
            )}
          </OptionFold>

          <OptionFold title="現在地(やっていること・完了したこと)を書き換える">
            <div className="pt-1 space-y-3">
              <div>
                <label className="block text-xs text-stone-500 mb-1">現在行っていること</label>
                <textarea value={currentActivity} onChange={(e) => setCurrentActivity(e.target.value)} rows={2} className={inputCls} />
              </div>
              <div>
                <label className="block text-xs text-stone-500 mb-1">完了したこと</label>
                <textarea value={completedItems} onChange={(e) => setCompletedItems(e.target.value)} rows={2} className={inputCls} />
              </div>
            </div>
          </OptionFold>

          <OptionFold title="意見募集を始める・終える">
            <div className="pt-1 space-y-3">
              <div>
                <label className="block text-xs text-stone-500 mb-1">
                  意見を募集したい事項(空欄にすると募集終了)
                </label>
                <textarea
                  value={feedbackStatus}
                  onChange={(e) => setFeedbackStatus(e.target.value)}
                  rows={2}
                  className={inputCls}
                  placeholder="例: 移行時期についてご意見を募集しています。"
                />
              </div>
              <div>
                <label className="block text-xs text-stone-500 mb-1">募集期限</label>
                <input type="date" value={feedbackDeadline} onChange={(e) => setFeedbackDeadline(e.target.value)} className={inputCls} />
              </div>
            </div>
          </OptionFold>

          <OptionFold title="決定した・未決定になった事項を追加する">
            <div className="pt-1">
              <button
                type="button"
                onClick={() =>
                  setDecisions((ds) => [
                    ...ds,
                    { subject: "", status: "決定済み", decision_content: "", rationale: "", planned_decision_date: "", feedback_allowed: false },
                  ])
                }
                className="text-sm text-emerald-700 hover:underline"
              >
                + 事項を追加する
              </button>
              <div className="space-y-2 mt-2">
                {decisions.map((d, i) => (
                  <div key={i} className="border border-stone-200 rounded-xl p-3 space-y-2">
                    <div className="flex gap-2">
                      <select
                        value={d.status}
                        onChange={(e) => setDecisions((ds) => ds.map((x, j) => (j === i ? { ...x, status: e.target.value } : x)))}
                        className="border border-stone-300 rounded-lg px-2 py-1.5 text-sm bg-white"
                      >
                        {DECISION_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <input
                        value={d.subject}
                        onChange={(e) => setDecisions((ds) => ds.map((x, j) => (j === i ? { ...x, subject: e.target.value } : x)))}
                        placeholder="判断事項(例: 移行方式)"
                        className={inputCls}
                      />
                      <button
                        type="button"
                        onClick={() => setDecisions((ds) => ds.filter((_, j) => j !== i))}
                        className="text-stone-400 hover:text-red-500 text-sm shrink-0"
                        aria-label="削除"
                      >
                        ✕
                      </button>
                    </div>
                    {d.status === "決定済み" ? (
                      <>
                        <input
                          value={d.decision_content}
                          onChange={(e) => setDecisions((ds) => ds.map((x, j) => (j === i ? { ...x, decision_content: e.target.value } : x)))}
                          placeholder="決定内容"
                          className={inputCls}
                        />
                        <input
                          value={d.rationale}
                          onChange={(e) => setDecisions((ds) => ds.map((x, j) => (j === i ? { ...x, rationale: e.target.value } : x)))}
                          placeholder="決定理由"
                          className={inputCls}
                        />
                      </>
                    ) : (
                      <>
                        <input
                          value={d.rationale}
                          onChange={(e) => setDecisions((ds) => ds.map((x, j) => (j === i ? { ...x, rationale: e.target.value } : x)))}
                          placeholder="判断基準(何を基準に決めるか)"
                          className={inputCls}
                        />
                        <div className="flex items-center gap-3">
                          <input
                            type="date"
                            value={d.planned_decision_date}
                            onChange={(e) => setDecisions((ds) => ds.map((x, j) => (j === i ? { ...x, planned_decision_date: e.target.value } : x)))}
                            className="border border-stone-300 rounded-lg px-2 py-1.5 text-sm bg-white"
                          />
                          <label className="flex items-center gap-1.5 text-xs">
                            <input
                              type="checkbox"
                              checked={d.feedback_allowed}
                              onChange={(e) => setDecisions((ds) => ds.map((x, j) => (j === i ? { ...x, feedback_allowed: e.target.checked } : x)))}
                            />
                            意見提出を受け付ける
                          </label>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </OptionFold>
        </div>

        <div className="flex items-center gap-3 border-t border-stone-100 pt-4">
          <label className="text-sm text-stone-600 shrink-0">お知らせする相手</label>
          <select
            value={notifyTarget}
            onChange={(e) => setNotifyTarget(e.target.value)}
            className="border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white"
          >
            {NOTIFICATION_TARGETS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        {/* 反映される変更のまとめ */}
        {extras.length > 0 && (
          <p className="text-xs text-stone-500 bg-stone-50 rounded-xl px-3 py-2">
            この更新で反映される変更: {extras.join(" / ")}
          </p>
        )}

        {/* 未入力項目の警告(要件6.4.4) */}
        {warnings.length > 0 && (
          <ul className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm text-amber-800 space-y-1">
            {warnings.map((w) => (
              <li key={w}>⚠ {w}</li>
            ))}
          </ul>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex flex-wrap gap-2 pt-1 items-center">
          <button onClick={submit} disabled={busy} className={btnPrimary}>
            {busy ? "更新中…" : "この内容で更新する"}
          </button>
          <button onClick={() => validate() && setPreview(true)} className={btnSecondary}>
            プレビュー
          </button>
          <button onClick={saveDraft} className={btnSecondary}>
            下書き保存
          </button>
          <Link href={`/projects/${id}`} className="text-sm text-stone-500 hover:underline px-2">
            キャンセル
          </Link>
          {draftSavedAt && (
            <span className="text-xs text-stone-400">下書き保存済み: {fmtDateTime(draftSavedAt)}</span>
          )}
        </div>
      </div>

      {/* 公開前プレビュー(要件6.4.4) */}
      {preview && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setPreview(false)}>
          <div
            className="bg-white rounded-2xl max-w-lg w-full p-5 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-bold text-lg mb-3">更新内容のプレビュー</h2>
            <dl className="text-sm space-y-2">
              <div><dt className="text-xs text-stone-400">何が変わったか</dt><dd className="whitespace-pre-wrap">{changed}</dd></div>
              <div><dt className="text-xs text-stone-400">なぜ変わったか</dt><dd className="whitespace-pre-wrap">{reason}</dd></div>
              <div><dt className="text-xs text-stone-400">次に何を行うか</dt><dd className="whitespace-pre-wrap">{next}</dd></div>
              {extras.length > 0 && (
                <div><dt className="text-xs text-stone-400">その他の変更</dt><dd>{extras.join(" / ")}</dd></div>
              )}
              <div><dt className="text-xs text-stone-400">お知らせする相手</dt><dd>{notifyTarget}</dd></div>
            </dl>
            <div className="flex gap-2 mt-5">
              <button onClick={submit} disabled={busy} className={btnPrimary}>
                {busy ? "更新中…" : "この内容で更新する"}
              </button>
              <button onClick={() => setPreview(false)} className={btnSecondary}>
                修正する
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
