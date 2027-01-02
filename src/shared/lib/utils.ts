import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import dayjs from "dayjs";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Same output as the app's formatCurrency (core/i18n/utils.ts): "$" and
 * thousands grouped with commas, e.g. "$1,234.50". Kept identical so a
 * report reads the same on the phone and on the web.
 */
export const formatCurrency = (amount: number | string | null | undefined) => {
  const value = Number(amount);
  const safe = Number.isFinite(value) ? value : 0;
  const fixed = Math.abs(safe).toFixed(2);
  const [integer, decimals] = fixed.split(".");
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const sign = safe < 0 && fixed !== "0.00" ? "-" : "";
  return `${sign}$${grouped}.${decimals}`;
};

export function formatStringDate(
  dateString: string,
  format: string = "DD/MM/YYYY HH:mm",
): string {
  if (!dateString) return "";

  const date = dayjs(dateString);

  if (!date.isValid()) return "Invalid date";

  return date.format(format);
}

export function formatMinutesFromNow(date: string | Date, currentTime: number) {
  const now = dayjs(currentTime);
  const target = dayjs(date);

  const diffMinutes = target.diff(now, "minute");

  if (diffMinutes > 0) {
    return `en ${diffMinutes} minuto${diffMinutes === 1 ? "" : "s"}`;
  }

  const pastMinutes = Math.abs(diffMinutes);

  return `hace ${pastMinutes} minuto${pastMinutes === 1 ? "" : "s"}`;
}
