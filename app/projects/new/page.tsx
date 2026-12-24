"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { DECISION_STATUSES, PROJECT_STATUSES, PROJECT_VISIBILITIES } from "@/lib/constants";
import { FormLabel, btnPrimary, btnSecondary, inputCls } from "@/components/ui";

import PersonSelect from "@/components/PersonSelect";
import type { CommitteeMember } from "@/lib/committeeRoster";

interface ActorOpt {
  actor_id: string;
  actor_type: string;
  name: string;
  department: string | null;
}
interface NewDecision {
  subject: string;
  status: string;
  decision_content: string;
  rationale: string;
  planned_decision_date: string;
  feedback_allowed: boolean;
}
interface NewImpact {
  affected_actor_id: string;
  affected_business: string;
  impact_level: string;
  impact_start_date: string;
  required_training: string;
}

// プロジェクト登録画面(要件12.1)
export default function NewProjectPage() {
  const router = useRouter();
  const [actors, setActors] = useState<ActorOpt[]>([]);
  const [members, setMembers] = useState<CommitteeMember[]>([]);
  const [me, setMe] = useState<{ actor_id: string; role: string } | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState("");
  const [summary, setSummary] = useState("");
  const [background, setBackground] = useState("");
  const [purpose, setPurpose] = useState("");
  const [status, setStatus] = useState<string>(PROJECT_STATUSES[0]);
  const [startDate, setStartDate] = useState("");
  const [releaseDate, setReleaseDate] = useState("");
  const [currentActivity, setCurrentActivity] = useState("");
  const [nextAction, setNextAction] = useState("");
  const [nextActionDate, setNextActionDate] = useState("");
  const [sponsorId, setSponsorId] = useState("");
  const [finalDeciderId, setFinalDeciderId] = useState("");
  const [leadId, setLeadId] = useState("");
  const [visibility, setVisibility] = useState("全職員");
  const [affectedIds, setAffectedIds] = useState<string[]>([]);
  const [decisions, setDecisions] = useState<NewDecision[]>([]);
  const [impacts, setImpacts] = useState<NewImpact[]>([]);

  useEffect(() => {
    (async () => {
      const meRes = await fetch("/api/auth/me");
      const meData = await meRes.json();
      if (!meData.user) {
        router.push("/login");
        return;
      }
      setMe(meData.user);
      const res = await fetch("/api/actors");
      const data = await res.json();
      setActors(data.actors);
      setMembers(data.members);
      setLoaded(true);
    })();
  }, [router]);

  if (!loaded || !me) return <p className="text-stone-400 text-sm">読み込み中…</p>;
  if (me.role !== "staff" && me.role !== "admin") {
    return (
      <div className="text-center py-16">
        <p className="text-stone-600">プロジェクトを登録する権限がありません。</p>
        <Link href="/" className="text-emerald-700 text-sm hover:underline mt-2 inline-block">
          一覧に戻る
        </Link>
      </div>
    );
  }

  const groups = actors.filter((a) => a.actor_type !== "個人");

  function onMemberAdded(member: CommitteeMember) {
    setMembers((current) =>
      current.some((entry) => entry.actor_id === member.actor_id) ? current : [...current, member]);
  }

  const submit = async () => {
    setError(null);
    if (!name.trim() || !summary.trim()) {
      setError("プロジェクト名と概要は必須です。");
      return;
    }
    setBusy(true);
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        project_name: name,
        summary,
        background,
        purpose,
        status,
        start_date: startDate || null,
        planned_release_date: releaseDate || null,
        current_activity: currentActivity || null,
        next_action: nextAction || null,
        next_action_date: nextActionDate || null,
        sponsor_id: sponsorId || null,
        final_decider_id: finalDeciderId || null,
        project_lead_id: leadId || me.actor_id,
        update_owner_id: leadId || me.actor_id,
        visibility,
        affected_actor_ids: affectedIds,
        decisions: decisions.filter((d) => d.subject.trim()),
        impacts: impacts.filter((i) => i.affected_actor_id || i.affected_business),
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error);
      return;
    }
    router.push(`/projects/${data.project_id}`);
  };

  return (
    <div className="max-w-2xl mx-auto">
      <Link href="/" className="text-sm text-emerald-700 hover:underline">
        ← プロジェクト一覧
      </Link>
      <h1 className="text-2xl font-bold mt-2 mb-4">プロジェクトの新規登録</h1>

      <div className="bg-white rounded-xl border border-stone-200 p-4 sm:p-6 space-y-4">
        <h2 className="font-bold text-stone-700">基本情報</h2>
        <div>
          <FormLabel required>プロジェクト名</FormLabel>
          <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
        </div>
        <div>
          <FormLabel required>概要</FormLabel>
          <textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={2} className={inputCls} placeholder="何をするプロジェクトか、1〜2文で" />
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <FormLabel>背景(なぜ行うか)</FormLabel>
            <textarea value={background} onChange={(e) => setBackground(e.target.value)} rows={3} className={inputCls} />
          </div>
          <div>
            <FormLabel>目的</FormLabel>
            <textarea value={purpose} onChange={(e) => setPurpose(e.target.value)} rows={3} className={inputCls} />
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div>
            <FormLabel>ステータス</FormLabel>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls}>
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <FormLabel>開始日</FormLabel>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <FormLabel>導入予定日</FormLabel>
            <input type="date" value={releaseDate} onChange={(e) => setReleaseDate(e.target.value)} className={inputCls} />
          </div>
        </div>
        <div>
          <FormLabel>現在行っていること</FormLabel>
          <textarea value={currentActivity} onChange={(e) => setCurrentActivity(e.target.value)} rows={2} className={inputCls} />
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <FormLabel>次に予定していること</FormLabel>
            <input value={nextAction} onChange={(e) => setNextAction(e.target.value)} className={inputCls} />
          </div>
          <div>
            <FormLabel>次回予定日</FormLabel>
            <input type="date" value={nextActionDate} onChange={(e) => setNextActionDate(e.target.value)} className={inputCls} />
          </div>
        </div>

        <h2 className="font-bold text-stone-700 border-t border-stone-100 pt-4">関係者(要件12.1)</h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <FormLabel>プロジェクト責任者</FormLabel>
            <PersonSelect label="プロジェクト責任者" value={leadId} onChange={setLeadId} members={members} onMemberAdded={onMemberAdded} />
          </div>
          <div>
            <FormLabel>最終決定者</FormLabel>
            <PersonSelect label="最終決定者" value={finalDeciderId} onChange={setFinalDeciderId} members={members} onMemberAdded={onMemberAdded} />
          </div>
          <div>
            <FormLabel>スポンサー</FormLabel>
            <PersonSelect label="スポンサー" value={sponsorId} onChange={setSponsorId} members={members} onMemberAdded={onMemberAdded} />
          </div>
        </div>
        <div>
          <FormLabel>影響対象(部署など)</FormLabel>
          <div className="flex flex-wrap gap-2">
            {groups.map((g) => (
              <label key={g.actor_id} className="flex items-center gap-1.5 text-sm border border-stone-200 rounded-md px-2 py-1">
                <input
                  type="checkbox"
                  checked={affectedIds.includes(g.actor_id)}
                  onChange={(e) =>
                    setAffectedIds((ids) =>
                      e.target.checked ? [...ids, g.actor_id] : ids.filter((i) => i !== g.actor_id)
                    )
                  }
                />
                {g.name}
              </label>
            ))}
          </div>
        </div>

        <h2 className="font-bold text-stone-700 border-t border-stone-100 pt-4">
          決定済み・未決定事項
        </h2>
        <div>
          <button
            type="button"
            onClick={() =>
              setDecisions((ds) => [
                ...ds,
                { subject: "", status: "未決定", decision_content: "", rationale: "", planned_decision_date: "", feedback_allowed: false },
              ])
            }
            className="text-sm text-emerald-700 hover:underline"
          >
            + 事項を追加する
          </button>
          <div className="space-y-2 mt-2">
            {decisions.map((d, i) => (
              <div key={i} className="border border-stone-200 rounded-lg p-3 space-y-2">
                <div className="flex gap-2">
                  <select
                    value={d.status}
                    onChange={(e) => setDecisions((ds) => ds.map((x, j) => (j === i ? { ...x, status: e.target.value } : x)))}
                    className="border border-stone-300 rounded-md px-2 py-1.5 text-sm bg-white"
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
                    placeholder="判断事項"
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={() => setDecisions((ds) => ds.filter((_, j) => j !== i))}
                    className="text-stone-400 hover:text-red-500 text-sm shrink-0"
                  >
                    ✕
                  </button>
                </div>
                {d.status === "決定済み" ? (
                  <input
                    value={d.decision_content}
                    onChange={(e) => setDecisions((ds) => ds.map((x, j) => (j === i ? { ...x, decision_content: e.target.value } : x)))}
                    placeholder="決定内容"
                    className={inputCls}
                  />
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={d.rationale}
                      onChange={(e) => setDecisions((ds) => ds.map((x, j) => (j === i ? { ...x, rationale: e.target.value } : x)))}
                      placeholder="判断基準"
                      className={`${inputCls} flex-1 min-w-[160px]`}
                    />
                    <input
                      type="date"
                      value={d.planned_decision_date}
                      onChange={(e) => setDecisions((ds) => ds.map((x, j) => (j === i ? { ...x, planned_decision_date: e.target.value } : x)))}
                      className="border border-stone-300 rounded-md px-2 py-1.5 text-sm bg-white"
                    />
                    <label className="flex items-center gap-1 text-xs">
                      <input
                        type="checkbox"
                        checked={d.feedback_allowed}
                        onChange={(e) => setDecisions((ds) => ds.map((x, j) => (j === i ? { ...x, feedback_allowed: e.target.checked } : x)))}
                      />
                      意見受付
                    </label>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <h2 className="font-bold text-stone-700 border-t border-stone-100 pt-4">影響の詳細(任意)</h2>
        <div>
          <button
            type="button"
            onClick={() =>
              setImpacts((is) => [
                ...is,
                { affected_actor_id: "", affected_business: "", impact_level: "中", impact_start_date: "", required_training: "" },
              ])
            }
            className="text-sm text-emerald-700 hover:underline"
          >
            + 影響を追加する
          </button>
          <div className="space-y-2 mt-2">
            {impacts.map((im, i) => (
              <div key={i} className="border border-stone-200 rounded-lg p-3 space-y-2">
                <div className="flex gap-2">
                  <PersonSelect
                    label="影響対象"
                    placeholder="影響対象を選択"
                    value={im.affected_actor_id}
                    onChange={(value) => setImpacts((items) => items.map((item, index) =>
                      index === i ? { ...item, affected_actor_id: value } : item))}
                    members={members}
                    onMemberAdded={onMemberAdded}
                    additionalOptions={groups.map((group) => ({ value: group.actor_id, label: group.name }))}
                  />
                  <select
                    value={im.impact_level}
                    onChange={(e) => setImpacts((is) => is.map((x, j) => (j === i ? { ...x, impact_level: e.target.value } : x)))}
                    className="border border-stone-300 rounded-md px-2 py-1.5 text-sm bg-white"
                  >
                    <option value="高">影響度: 高</option>
                    <option value="中">影響度: 中</option>
                    <option value="低">影響度: 低</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setImpacts((is) => is.filter((_, j) => j !== i))}
                    className="text-stone-400 hover:text-red-500 text-sm shrink-0"
                  >
                    ✕
                  </button>
                </div>
                <input
                  value={im.affected_business}
                  onChange={(e) => setImpacts((is) => is.map((x, j) => (j === i ? { ...x, affected_business: e.target.value } : x)))}
                  placeholder="変更される業務"
                  className={inputCls}
                />
                <div className="flex gap-2">
                  <input
                    type="date"
                    value={im.impact_start_date}
                    onChange={(e) => setImpacts((is) => is.map((x, j) => (j === i ? { ...x, impact_start_date: e.target.value } : x)))}
                    className="border border-stone-300 rounded-md px-2 py-1.5 text-sm bg-white"
                  />
                  <input
                    value={im.required_training}
                    onChange={(e) => setImpacts((is) => is.map((x, j) => (j === i ? { ...x, required_training: e.target.value } : x)))}
                    placeholder="必要な研修・準備"
                    className={inputCls}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <h2 className="font-bold text-stone-700 border-t border-stone-100 pt-4">公開設定</h2>
        <div>
          <FormLabel>公開範囲</FormLabel>
          <select value={visibility} onChange={(e) => setVisibility(e.target.value)} className={inputCls}>
            {PROJECT_VISIBILITIES.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
          <p className="text-xs text-stone-500 mt-1">
            「全職員」で登録すると全職員に公開通知が送られます。
          </p>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex gap-2 pt-1">
          <button onClick={submit} disabled={busy} className={btnPrimary}>
            {busy ? "登録中…" : "プロジェクトを登録する"}
          </button>
          <Link href="/" className={btnSecondary}>
            キャンセル
          </Link>
        </div>
      </div>
    </div>
  );
}
