"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { fmtDateTime } from "@/lib/format";

interface Me {
  actor_id: string;
  name: string;
  department: string | null;
  role: string;
}

interface Notification {
  notification_id: string;
  type: string;
  project_id: string | null;
  message: string;
  read_flag: number;
  created_at: string;
}

export default function Header() {
  const [me, setMe] = useState<Me | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [publicViewOnly, setPublicViewOnly] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [bellOpen, setBellOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const bellRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const router = useRouter();

  const loadNotifications = useCallback(async () => {
    const res = await fetch("/api/notifications");
    if (res.ok) {
      const data = await res.json();
      setNotifications(data.notifications);
      setUnread(data.unread_count);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const res = await fetch("/api/auth/me");
      const data = await res.json();
      setMe(data.user);
      setPublicViewOnly(!!data.public_view_only);
      setLoaded(true);
      if (data.user && !data.public_view_only) loadNotifications();
    })();
  }, [pathname, loadNotifications]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) setBellOpen(false);
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ all: true }),
    });
    loadNotifications();
  };

  const openNotification = async (n: Notification) => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: [n.notification_id] }),
    });
    setBellOpen(false);
    loadNotifications();
    if (n.project_id) router.push(`/projects/${n.project_id}`);
  };

  const displayName = me?.role === "admin" ? "管理者用" : null;

  const navLink = (href: string, label: string) => (
    <Link
      href={href}
      onClick={() => setMenuOpen(false)}
      className={`block px-3 py-2 rounded-full text-sm ${
        pathname === href
          ? "font-bold text-stone-900"
          : "text-stone-500 hover:text-stone-900"
      }`}
    >
      {label}
    </Link>
  );

  return (
    <header className="bg-[#f2f0e9]/90 backdrop-blur sticky top-0 z-40 border-b border-stone-200/80">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-14 gap-2">
          <div className="flex items-center gap-4 min-w-0">
            <Link href="/" className="flex items-baseline gap-2 whitespace-nowrap">
              <span className="text-lg font-bold text-stone-900">LAWASIA名古屋</span>
              <span className="hidden lg:inline text-xs text-stone-400">
                地元実行委員会
              </span>
            </Link>
            <nav className="hidden md:flex items-center">
              {me && navLink("/", "一覧")}
              {me && navLink("/roadmap", "ロードマップ")}
              {me && (me.role === "staff" || me.role === "admin") && navLink("/projects/new", "新規登録")}
            </nav>
          </div>
          <div className="flex items-center gap-2">
            {me && !publicViewOnly && (
              <div className="relative" ref={bellRef}>
                <button
                  onClick={() => setBellOpen((v) => !v)}
                  className="relative p-2 rounded-full text-stone-500 hover:bg-stone-200/60 hover:text-stone-800"
                  aria-label="通知"
                >
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.7 21a2 2 0 01-3.4 0" />
                  </svg>
                  {unread > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 bg-amber-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
                      {unread}
                    </span>
                  )}
                </button>
                {bellOpen && (
                  <div className="absolute right-0 mt-1 w-80 max-w-[90vw] bg-white text-stone-800 rounded-2xl shadow-xl border border-stone-200 overflow-hidden">
                    <div className="flex items-center justify-between px-3 py-2 border-b border-stone-100">
                      <span className="text-sm font-semibold">通知</span>
                      <button onClick={markAllRead} className="text-xs text-emerald-700 hover:underline">
                        すべて既読にする
                      </button>
                    </div>
                    <div className="max-h-80 overflow-y-auto">
                      {notifications.length === 0 && (
                        <p className="text-sm text-stone-400 p-4 text-center">通知はありません</p>
                      )}
                      {notifications.map((n) => (
                        <button
                          key={n.notification_id}
                          onClick={() => openNotification(n)}
                          className={`block w-full text-left px-3 py-2 text-sm border-b border-stone-50 hover:bg-stone-50 ${
                            n.read_flag ? "text-stone-500" : "font-medium"
                          }`}
                        >
                          {!n.read_flag && <span className="inline-block w-2 h-2 bg-amber-500 rounded-full mr-1.5" />}
                          {n.message}
                          <span className="block text-xs text-stone-400 mt-0.5">{fmtDateTime(n.created_at)}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
            {loaded && me && (
              <div className="hidden md:flex items-center gap-2">
                {displayName && <span className="text-sm text-stone-600">{displayName}</span>}
                {!publicViewOnly && navLink("/settings", "設定")}
              </div>
            )}
            {loaded && !me && pathname !== "/login" && (
              <Link
                href="/login"
                className="text-sm text-stone-700 border border-stone-300 rounded-full px-4 py-1 hover:bg-stone-200/60"
              >
                ログイン
              </Link>
            )}
            {me && (
              <button
                className="md:hidden p-2 rounded-full text-stone-600 hover:bg-stone-200/60"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="メニュー"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 6h18M3 12h18M3 18h18" />
                </svg>
              </button>
            )}
          </div>
        </div>
        {menuOpen && me && (
          <nav className="md:hidden pb-3 space-y-1">
            {navLink("/", "一覧")}
            {navLink("/roadmap", "ロードマップ")}
            {(me.role === "staff" || me.role === "admin") && navLink("/projects/new", "新規登録")}
            <div className="px-3 py-2 text-xs text-stone-500 flex items-center justify-between">
              {displayName && <span>{displayName}</span>}
              {!publicViewOnly && navLink("/settings", "設定")}
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}
