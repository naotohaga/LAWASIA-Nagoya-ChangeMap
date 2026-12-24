// 日付表示ユーティリティ

export function fmtDate(value: string | null | undefined): string {
  if (!value) return "未定";
  const d = new Date(value);
  if (isNaN(d.getTime())) return value;
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

export function fmtDateTime(value: string | null | undefined): string {
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return value;
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
}

// 「今日」「昨日」「3日前」のような相対表示
export function fmtRelative(value: string | null | undefined): string {
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return value;
  const startOfDay = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOfDay(new Date()) - startOfDay(d)) / (24 * 60 * 60 * 1000));
  if (days <= 0) return "今日";
  if (days === 1) return "昨日";
  if (days < 7) return `${days}日前`;
  if (days < 28) return `${Math.floor(days / 7)}週間前`;
  if (days < 365) return `${Math.floor(days / 30)}か月前`;
  return `${Math.floor(days / 365)}年前`;
}

// 「今日更新」「3日前に更新」のような更新表示
export function fmtUpdatedLabel(value: string | null | undefined): string {
  const rel = fmtRelative(value);
  if (!rel) return "";
  return rel === "今日" ? "今日更新" : `${rel}に更新`;
}

// 「11月30日」のような年なしの短い日付
export function fmtDateShort(value: string | null | undefined): string {
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return value;
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

export function daysUntil(value: string | null | undefined): number | null {
  if (!value) return null;
  const target = new Date(value + "T00:00:00");
  if (isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
}

// 初日の午前0時（日本時間）を基準に、暦日の差を数える。
const CONFERENCE_START_JST = Date.parse("2027-06-03T00:00:00+09:00");
const DAY_MS = 24 * 60 * 60 * 1000;

export function conferenceDaysLeft(now: number): number {
  return Math.ceil((CONFERENCE_START_JST - now) / DAY_MS);
}

export function msUntilNextConferenceDay(now: number): number {
  const elapsed = ((now - CONFERENCE_START_JST) % DAY_MS + DAY_MS) % DAY_MS;
  return DAY_MS - elapsed;
}
