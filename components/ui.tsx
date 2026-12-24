import { PROJECT_STATUS_COLORS, FEEDBACK_STATUS_COLORS, isProjectStatus } from "@/lib/constants";

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${
        isProjectStatus(status) ? PROJECT_STATUS_COLORS[status] : "bg-stone-100 text-stone-600"
      }`}
    >
      {status}
    </span>
  );
}

export function ImportantBadge() {
  return (
    <span className="inline-block whitespace-nowrap rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">
      重要
    </span>
  );
}

export function FeedbackStatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${
        FEEDBACK_STATUS_COLORS[status] ?? "bg-stone-100 text-stone-600"
      }`}
    >
      {status}
    </span>
  );
}

export function Section({
  title,
  children,
  accent,
}: {
  title: string;
  children: React.ReactNode;
  accent?: string;
}) {
  return (
    <section className="bg-white rounded-2xl border border-stone-200/80 p-4 sm:p-5">
      <h2 className={`text-base font-bold mb-3 ${accent ?? "text-stone-800"}`}>{title}</h2>
      {children}
    </section>
  );
}

export function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-stone-400">{label}</dt>
      <dd className="text-sm mt-0.5 whitespace-pre-wrap">{value ?? "—"}</dd>
    </div>
  );
}

export function FormLabel({
  children,
  required,
}: {
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <label className="block text-sm font-medium text-stone-700 mb-1">
      {children}
      {required && <span className="ml-1 text-xs text-red-600 font-normal">必須</span>}
    </label>
  );
}

export const inputCls =
  "w-full border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-stone-400";
export const btnPrimary =
  "inline-flex items-center justify-center bg-stone-900 text-white font-medium rounded-full px-5 py-2 text-sm hover:bg-stone-700 disabled:opacity-50";
export const btnSecondary =
  "inline-flex items-center justify-center border border-stone-300 bg-white text-stone-700 font-medium rounded-full px-5 py-2 text-sm hover:bg-stone-100 disabled:opacity-50";
