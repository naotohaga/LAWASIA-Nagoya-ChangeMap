import { Fragment } from "react";
import { isProjectStatus, PROJECT_STATUSES, STATUS_ACCENTS } from "@/lib/constants";

// 意見募集中バッジなどで使う吹き出しアイコン
export function BubbleIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="inline-block">
      <path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z" />
    </svg>
  );
}

export function ProgressStepper({ status }: { status: string }) {
  if (!isProjectStatus(status)) return null;
  const current = PROJECT_STATUSES.indexOf(status);
  const accent = STATUS_ACCENTS[status];
  return (
    <div className="flex mt-4">
      {PROJECT_STATUSES.map((s, i) => (
        <Fragment key={s}>
          <div className="flex-1 flex flex-col items-center relative">
            {i > 0 && (
              <span
                className={`absolute top-[5px] right-1/2 w-full h-0.5 ${
                  i <= current ? accent.dot : "bg-stone-200"
                }`}
              />
            )}
            <span className="relative z-10 h-3 flex items-center">
              <span
                className={`rounded-full ${
                  i === current
                    ? `w-3 h-3 ${accent.dot}`
                    : i < current
                      ? `w-2 h-2 ${accent.dot}`
                      : "w-2 h-2 bg-stone-200"
                }`}
              />
            </span>
            <span
              className={`mt-1 text-[10px] whitespace-nowrap ${
                i === current ? `font-bold ${accent.text}` : "text-stone-400"
              }`}
            >
              {s}
            </span>
          </div>
        </Fragment>
      ))}
    </div>
  );
}
