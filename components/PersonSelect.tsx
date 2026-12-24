"use client";

import { useState, type KeyboardEvent } from "react";
import type { CommitteeMember } from "@/lib/committeeRoster";
import { inputCls } from "@/components/ui";

const ADD_PERSON = "__add_person__";

interface AdditionalOption {
  value: string;
  label: string;
}

export default function PersonSelect({
  value, onChange, members, onMemberAdded, label, placeholder = "未設定", additionalOptions = [], disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  members: CommitteeMember[];
  onMemberAdded: (member: CommitteeMember) => void;
  label: string;
  placeholder?: string;
  additionalOptions?: AdditionalOption[];
  disabled?: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const [surname, setSurname] = useState("");
  const [givenName, setGivenName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const counts = new Map<string, number>();
  for (const member of members) counts.set(member.surname, (counts.get(member.surname) ?? 0) + 1);

  async function addPerson() {
    if (busy || !surname.trim()) return;
    setBusy(true);
    setError("");

    try {
      const res = await fetch("/api/actors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ surname, given_name: givenName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onMemberAdded(data.member);
      onChange(data.member.actor_id);
      setAdding(false);
      setSurname("");
      setGivenName("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "人物を追加できませんでした。");
    } finally {
      setBusy(false);
    }
  }

  function handleEnter(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter" || event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    void addPerson();
  }

  return (
    <div className="min-w-0">
      <select aria-label={label} value={adding ? ADD_PERSON : value} disabled={busy || disabled}
        className={inputCls}
        onChange={(event) => {
          setError("");
          setAdding(event.target.value === ADD_PERSON);
          if (event.target.value !== ADD_PERSON) onChange(event.target.value);
        }}
      >
        <option value="">{placeholder}</option>
        {members.map((member) => {
          const option = <option key={member.actor_id} value={member.actor_id}>{member.surname}先生</option>;
          return (counts.get(member.surname) ?? 0) > 1
            ? <optgroup key={member.actor_id} label={member.given_name ? `名：${member.given_name}` : "名の登録なし"}>{option}</optgroup>
            : option;
        })}
        {additionalOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        <option value={ADD_PERSON}>追加する</option>
      </select>
      {adding && (
        <div className="mt-2 space-y-2 rounded-lg border border-stone-200 bg-white p-2">
          <div className="grid gap-2 sm:grid-cols-2">
            <input aria-label="名字" placeholder="名字" autoFocus maxLength={50} value={surname} disabled={busy}
              onChange={(event) => setSurname(event.target.value)} onKeyDown={handleEnter} className={inputCls} />
            <input aria-label="名前（任意）" placeholder="名前（任意）" maxLength={50} value={givenName} disabled={busy}
              onChange={(event) => setGivenName(event.target.value)} onKeyDown={handleEnter} className={inputCls} />
          </div>
          <div className="flex flex-wrap justify-end gap-3 text-sm">
            <button type="button" disabled={busy} onClick={() => { setAdding(false); setError(""); }}>キャンセル</button>
            <button type="button" disabled={busy || !surname.trim()} className="font-semibold text-emerald-700 disabled:opacity-50"
              onClick={() => void addPerson()}>追加</button>
          </div>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        </div>
      )}
    </div>
  );
}
