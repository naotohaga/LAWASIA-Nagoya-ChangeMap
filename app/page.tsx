"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { PROJECT_STATUSES } from "@/lib/constants";
import { ImportantBadge, StatusBadge } from "@/components/ui";
import { BubbleIcon } from "@/components/ProgressStepper";
import { conferenceDaysLeft, fmtDate, fmtUpdatedLabel, msUntilNextConferenceDay } from "@/lib/format";

interface Card {
  project_id: string;
  project_name: string;
  team: string | null;
  important: boolean;
  summary: string;
  status: string;
  next_action: string | null;
  next_action_date: string | null;
  responder_names: string[];
  lead_name: string | null;
  feedback_open: boolean;
  updated_at: string;
}

const OVERALL_BADGE = { label: "全体", colors: "bg-[#e7eaf1] text-[#3f4a60]" };

const TEAM_BADGES: Record<string, { label: string; colors: string }> = {
  "全体・事務局": OVERALL_BADGE,
  "その他": OVERALL_BADGE,
  "ファンドレイジング": { label: "ファンド", colors: "bg-[#fcefc2] text-[#664a00]" },
  "ロジスティクス": { label: "ロジ", colors: "bg-[#ceeeeb] text-[#145b53]" },
  "広報・プレシンポ": { label: "広報", colors: "bg-[#f8d9e8] text-[#862b57]" },
  "渉外・国際交流": { label: "国際交流", colors: "bg-[#e3daf5] text-[#554091]" },
};

const FILTERS = [
  { key: "all", label: "すべて" },
  { key: "feedback", label: "意見募集中" },
  { key: "important", label: "重要" },
] as const;

const SORTS = [
  { key: "updated", label: "最終更新日の新しい順" },
  { key: "release", label: "導入予定日の近い順" },
  { key: "name", label: "プロジェクト名順" },
  { key: "created", label: "新規登録順" },
] as const;

export default function ProjectListPage() {
  const [cards, setCards] = useState<Card[] | null>(null);
  const [departments, setDepartments] = useState<string[]>([]);
  const [filter, setFilter] = useState("all");
  const [status, setStatus] = useState("");
  const [department, setDepartment] = useState("");
  const [sort, setSort] = useState("updated");
  const [q, setQ] = useState("");
  const [daysToConference, setDaysToConference] = useState(() => conferenceDaysLeft(Date.now()));
  const router = useRouter();

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (filter !== "all") params.set("filter", filter);
    if (status) params.set("status", status);
    if (department) params.set("department", department);
    if (sort) params.set("sort", sort);
    if (q.trim()) params.set("q", q.trim());
    const res = await fetch(`/api/projects?${params}`);
    if (res.status === 401) {
      router.push("/login");
      return;
    }
    const data = await res.json();
    setCards(data.projects);
    setDepartments(data.departments);
  }, [filter, status, department, sort, q, router]);

  useEffect(() => {
    const t = setTimeout(load, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      const now = Date.now();
      setDaysToConference(conferenceDaysLeft(now));
      timer = setTimeout(update, msUntilNextConferenceDay(now));
    };
    update();
    return () => clearTimeout(timer);
  }, []);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className="text-2xl font-bold text-stone-900">プロジェクト一覧</h1>
        <div className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm">
          <p className="font-semibold text-stone-900">ローエイシア　実行委員会</p>
          <p className="text-xs text-stone-600">１２月２４日　９：００～　　３階委員会室+ZOOM</p>
        </div>
        {daysToConference >= 0 && (
          <p className="ml-auto rounded-full border border-stone-200 bg-white px-3 py-1.5 text-sm font-semibold text-stone-800">
            {daysToConference === 0 ? "大会初日" : (
              <>大会まであと<span className="px-1 text-base tabular-nums">{daysToConference}</span>日</>
            )}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 mb-3">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`inline-flex items-center gap-1.5 text-sm px-4 py-2 rounded-full transition ${
              filter === f.key
                ? "bg-stone-900 text-white font-semibold"
                : "bg-white text-stone-600 border border-stone-200 hover:border-stone-400"
            }`}
          >
            {f.key === "feedback" && <BubbleIcon />}
            {f.label}
          </button>
        ))}
      </div>

      {/* 検索・絞り込み・並べ替え(要件6.1.5〜6.1.6) */}
      <div className="flex flex-wrap items-center gap-2 mb-5">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="プロジェクトを検索"
          placeholder="プロジェクトを検索"
          className="flex-1 min-w-[180px] bg-white border border-stone-200 rounded-full px-4 py-1.5 text-sm text-stone-700 focus:outline-none focus:ring-2 focus:ring-stone-300"
        />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="text-xs text-stone-500 bg-white border border-stone-200 rounded-full px-3 py-1.5"
        >
          <option value="">ステータス: すべて</option>
          {PROJECT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          className="text-xs text-stone-500 bg-white border border-stone-200 rounded-full px-3 py-1.5"
        >
          <option value="">チーム・部署: すべて</option>
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="text-xs text-stone-500 bg-white border border-stone-200 rounded-full px-3 py-1.5"
        >
          {SORTS.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      <div className="relative mb-5">
        <textarea
          aria-label="ChatGPTのように入力する"
          rows={2}
          placeholder="ChatGPTのように入力する"
          className="block w-full resize-none rounded-xl border border-stone-200 bg-white py-2 pl-4 pr-20 text-sm leading-5 text-stone-800 placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-stone-300"
        />
        <button
          type="button"
          disabled
          aria-label="送信（API未接続）"
          className="absolute bottom-2 right-2 grid size-8 place-items-center rounded-full bg-black text-white disabled:cursor-not-allowed"
        >
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 19V5m-6 6 6-6 6 6" />
          </svg>
        </button>
      </div>

      {cards === null && <p className="text-stone-400 text-sm">読み込み中…</p>}
      {cards !== null && cards.length === 0 && (
        <p className="text-stone-500 text-sm bg-white border border-stone-200 rounded-2xl p-6 text-center">
          条件に一致するプロジェクトはありません。
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {cards?.map((c) => {
          const team = c.team ? TEAM_BADGES[c.team] : undefined;
          return (
            <Link
              key={c.project_id}
              href={`/projects/${c.project_id}`}
              className="block bg-white border border-stone-200/80 rounded-2xl p-5 hover:border-stone-300 hover:shadow-md transition"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  {c.important && <ImportantBadge />}
                  <StatusBadge status={c.status} />
                </div>
                <div className="flex flex-wrap justify-end gap-1">
                  {team && (
                    <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${team.colors}`}>
                      {team.label}
                    </span>
                  )}
                </div>
              </div>
              {c.feedback_open && (
                  <span className="inline-flex items-center gap-1 mt-2 text-xs font-semibold text-amber-700 bg-amber-100/80 px-2.5 py-1 rounded-full">
                    <BubbleIcon />
                    意見募集中
                  </span>
              )}

              <h2 className="text-lg font-bold text-stone-900 leading-snug mt-3">
                {c.project_name}
              </h2>
              <p className="text-sm text-stone-500 leading-relaxed mt-1.5 line-clamp-2">
                {c.summary}
              </p>


              <div className="mt-4 border-t border-stone-100 pt-3 text-sm">
                <p className="text-xs leading-relaxed wrap-anywhere text-stone-600">
                  次の予定：<span className="block font-semibold text-stone-800">{c.next_action ?? "未定"}</span>
                </p>
                <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1 text-xs">
                  <dt className="text-stone-500">期限：</dt>
                  <dd className="text-stone-700">{fmtDate(c.next_action_date)}</dd>
                  <dt className="text-stone-500">対応者：</dt>
                  <dd className="text-stone-700">{c.responder_names.join("、") || "未設定"}</dd>
                  <dt className="text-stone-500">責任者：</dt>
                  <dd className="text-stone-700">{c.lead_name ?? "未設定"}</dd>
                </dl>
              </div>

              <p className="text-xs text-stone-400 mt-3">{fmtUpdatedLabel(c.updated_at)}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
