"use client";

import { useEffect, useState, type FormEvent } from "react";

export default function LoginPage() {
  const [passcodeRequired, setPasscodeRequired] = useState<boolean | null>(null);
  const [passcode, setPasscode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/auth/users")
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (data.passcode_required) setPasscodeRequired(true); else window.location.replace("/");
      })
      .catch(() => setError("ログイン設定を取得できませんでした。ページを再読み込みしてください。"));
  }, []);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "general", passcode }),
      });
      if (response.ok) {
        window.location.replace("/");
        return;
      }
      const data = await response.json();
      setError(data.error ?? "ログインできませんでした。");
    } catch {
      setError("ログインできませんでした。もう一度お試しください。");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={login} className="mx-auto mt-10 max-w-md space-y-5 rounded-2xl border border-stone-200 bg-white p-6 sm:p-8">
      <h1 className="text-2xl font-bold text-stone-900">LAWASIA 名古屋2027 を開く</h1>
      {passcodeRequired && (
        <label className="block text-sm font-medium text-stone-700">
          合言葉
          <input
            type="password"
            value={passcode}
            onChange={(event) => setPasscode(event.target.value)}
            required
            className="mt-2 w-full rounded-lg border border-stone-300 px-3 py-2"
          />
        </label>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex">
        <button type="submit" disabled={busy || passcodeRequired === null} className="rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-stone-700 disabled:opacity-50">
          一般用で開く
        </button>
      </div>
    </form>
  );
}
