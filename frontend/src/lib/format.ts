const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const LONG_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function toDate(value?: string | Date | null): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Bangladesh lakh/crore grouping: 1250000 -> 12,50,000 */
export function formatMoney(value: number | string | null | undefined, withSymbol = true): string {
  if (value === null || value === undefined || value === "") return "—";
  const number = typeof value === "string" ? Number(value) : value;
  if (Number.isNaN(number)) return "—";
  const fixed = Math.abs(number) < 1 ? number.toFixed(2) : number.toFixed(0);
  const [whole, decimals] = fixed.split(".");
  const lastThree = whole.slice(-3);
  const rest = whole.slice(0, -3);
  const grouped = rest
    ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${lastThree}`
    : lastThree;
  const sign = number < 0 ? "-" : "";
  return `${sign}${withSymbol ? "৳ " : ""}${grouped}${decimals ? `.${decimals}` : ""}`;
}

export function formatNumber(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const number = typeof value === "string" ? Number(value) : value;
  if (Number.isNaN(number)) return "—";
  return new Intl.NumberFormat("en-IN").format(number);
}

export function formatDate(value?: string | Date | null): string {
  const date = toDate(value);
  if (!date) return "—";
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatDateTime(value?: string | Date | null): string {
  const date = toDate(value);
  if (!date) return "—";
  return `${formatDate(date)}, ${date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

export function formatDateLong(value?: Date | null): string {
  const date = value ?? new Date();
  return `${WEEKDAYS[date.getDay()]}, ${date.getDate()} ${LONG_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatPhone(value?: string | null): string {
  return value && value.trim() ? value : "—";
}

export function initials(name?: string | null): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function titleCase(value?: string | null): string {
  if (!value) return "—";
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export function truncate(value: string | null | undefined, length = 60): string {
  if (!value) return "—";
  return value.length > length ? `${value.slice(0, length - 1)}…` : value;
}

export function isValidBdMobile(value: string): boolean {
  return /^01[3-9]\d{8}$/.test(value);
}

export function currentDateInputValue(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  return new Date(now.getTime() - offset * 60 * 1000).toISOString().slice(0, 10);
}

export function firstName(name?: string | null): string {
  return name?.trim().split(/\s+/)[0] ?? "";
}

export function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/**
 * The server stores audit timestamps (created_at, call_time…) as naive UTC.
 * Mark them as UTC before formatting so they show in the viewer's local time.
 * Business times such as next_activity_at are already company-local: use
 * formatDateTime for those.
 */
export function formatUtcDateTime(value?: string | null): string {
  if (!value) return "—";
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/.test(value);
  return formatDateTime(hasZone ? value : `${value}Z`);
}

/** WhatsApp chat link for a Bangladesh mobile such as 01712345678. */
export function whatsappLink(mobile?: string | null): string | null {
  if (!mobile) return null;
  const digits = mobile.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("01")) return `https://wa.me/880${digits.slice(1)}`;
  if (digits.length === 13 && digits.startsWith("880")) return `https://wa.me/${digits}`;
  return null;
}

/** Value for <input type="datetime-local"> in the viewer's local time. */
export function datetimeLocalValue(date: Date): string {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60 * 1000).toISOString().slice(0, 16);
}
