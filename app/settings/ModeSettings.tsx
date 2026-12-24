"use client";

import { useState, type FormEvent } from "react";

export default function ModeSettings({ admin }: { admin: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [password, setPassword] = useState("");

  async function switchMode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(admin ? { mode: "general" } : { mode: "admin", password }),
      });
      if (response.ok) {
        window.location.replace("/");
        return;
      }
      const data = await response.json();
      setError(data.error ?? "利用モードを切り替えられませんでした。");
    } catch {
      setError("利用モードを切り替えられませんでした。もう一度お試しください。");
    }
    setBusy(false);
  }

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-4 text-2xl font-bold text-stone-900">設定</h1>
      <form onSubmit={switchMode} className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6">
        {admin && <p className="text-sm text-stone-600">現在の利用モード：管理者用</p>}
        {!admin && (
          <label className="block text-sm font-medium text-stone-700">
            管理者パスワード
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-2 w-full rounded-lg border border-stone-300 px-3 py-2"
            />
          </label>
        )}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button type="submit" disabled={busy} className="rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-stone-700 disabled:opacity-50">
          {admin ? "一般用に戻る" : "管理者用を開く"}
        </button>
      </form>
    </div>
  );
}
