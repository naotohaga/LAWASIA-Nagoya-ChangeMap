"use client";

import { useState } from "react";
import teams from "./teams.json";

const months = [
  { label: "12月", meeting: "第1回", milestone: "顔合わせ・経過共有・チーム分け" },
  { label: "1月", meeting: "第2回", milestone: "会場契約・協賛依頼と参加登録の開始" },
  { label: "2月", meeting: "第3回", milestone: "委員向け勉強会・プレシンポの方針" },
  { label: "3月", meeting: "第4回", milestone: "中間確認・ホスト役の募集" },
  { label: "4月", meeting: "第5回", milestone: "プログラム確定・司会補助と報告者の決定" },
  { label: "5月", meeting: "第6回・第7回", milestone: "運営マニュアル・最終確認" },
  { label: "6月", meeting: "大会 6月3日〜5日", milestone: "大会当日の運営・振り返り" },
];

export default function Roadmap() {
  const [monthIndex, setMonthIndex] = useState(0);
  const month = months[monthIndex];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-stone-900">大会ロードマップ</h1>
        <p className="mt-2 text-sm text-stone-600">2026年12月〜2027年6月の準備予定。各月の時期は目安です。</p>
        <p className="mt-1 text-sm font-medium text-stone-800">大会は2027年6月3日〜5日。会場はエスパシオとコートヤードです。</p>
      </header>

      <div role="group" aria-label="表示月" className="flex flex-wrap gap-2">
        {months.map((item, index) => (
          <button
            key={item.label}
            type="button"
            aria-pressed={index === monthIndex}
            onClick={() => setMonthIndex(index)}
            className={`rounded-full border px-4 py-2 text-sm font-medium ${index === monthIndex ? "border-stone-900 bg-stone-900 text-white" : "border-stone-200 bg-white text-stone-700 hover:border-stone-400"}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <section aria-live="polite" className="space-y-5">
        <div className="rounded-2xl border border-stone-200 bg-stone-100 p-5">
          <h2 className="text-lg font-bold text-stone-900">{month.label}の全体の節目</h2>
          <p className="mt-2 text-sm text-stone-700">
            <span className="font-semibold">{month.meeting}</span> ・ {month.milestone}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {teams.map((team) => (
            <article key={team.name} className="rounded-2xl border border-stone-200 bg-white p-5">
              <h3 className="font-bold text-stone-900">{team.name}</h3>
              <p className="mt-1 text-xs text-stone-600">{team.contact}</p>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-stone-700">
                {team.monthly[monthIndex].map((item) => <li key={item}>{item}</li>)}
              </ul>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
