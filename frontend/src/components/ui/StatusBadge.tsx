import { cn } from "@/lib/cn";

export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral" | "accent";

const tones: Record<StatusTone, string> = {
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  info: "bg-info-soft text-info",
  neutral: "bg-neutralsoft text-muted",
  accent: "bg-accent-soft text-accent",
};

const dotTones: Record<StatusTone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  info: "bg-info",
  neutral: "bg-muted",
  accent: "bg-accent",
};

export function StatusBadge({
  children,
  tone = "neutral",
  dot = true,
  className,
}: {
  children: string;
  tone?: StatusTone;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold",
        tones[tone],
        className,
      )}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", dotTones[tone])} aria-hidden="true" />}
      {children}
    </span>
  );
}

export function statusTone(status?: string | null): StatusTone {
  switch ((status ?? "").toLowerCase()) {
    case "active":
    case "approved":
    case "completed":
    case "success":
    case "sold":
    case "current":
      return "success";
    case "pending":
    case "warning":
    case "processing":
    case "token":
      return "warning";
    case "inactive":
    case "rejected":
    case "failed":
    case "cancelled":
    case "danger":
      return "danger";
    case "closed":
    case "info":
      return "info";
    default:
      return "neutral";
  }
}

export function booleanBadge(value: boolean, trueLabel = "Active", falseLabel = "Inactive") {
  return <StatusBadge tone={value ? "success" : "danger"}>{value ? trueLabel : falseLabel}</StatusBadge>;
}
