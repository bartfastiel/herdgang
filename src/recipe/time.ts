// How long a recipe takes from starting to read it until the food is on the table, in minutes: the header „Gesamtzeit“,
// otherwise an estimate from the free text in „Zeit“.
import type { Recipe } from './format.ts';

const UNIT_MIN: [RegExp, number][] = [
  [/^(tag|tage|tagen)$/, 1440],
  [/^(h|std|stunde|stunden)$/, 60],
  [/^(min|minute|minuten)$/, 1],
];

/** sum of all durations in a text ("1 h 30 min Gehen" → 90, "2–3 Tage" → 2880, "über Nacht" → 600); 0 if there is none */
export function durationsIn(text: string): number {
  const re = /(\d+(?:[.,]\d+)?)\s*(?:(?:–|-|bis)\s*\d+(?:[.,]\d+)?\s*)?(tagen|tage|tag|stunden|stunde|std|h|minuten|minute|min)(?![a-zäöüß])/gi;
  let sum = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const unit = m[2].toLowerCase();
    const factor = (UNIT_MIN.find(([r]) => r.test(unit)) as [RegExp, number])[1];
    sum += Number(m[1].replace(',', '.')) * factor;
  }
  if (/über nacht/i.test(text)) sum += 600;
  return Math.round(sum);
}

/** minutes from reading to eating; undefined if the recipe says nothing about time */
export function totalMinutes(r: Recipe): number | undefined {
  if (r.total !== undefined) return r.total;
  if (!r.time) return undefined;
  const whole = /([^,;(]*)\bgesamt\b/i.exec(r.time);
  return (whole && durationsIn(whole[1])) || durationsIn(r.time) || undefined;
}

/** 45 → "45 min", 110 → "1 h 50 min", 1855 → "1 Tag 7 h" (long times are rounded, nobody plans them by the minute) */
export function fmtMinutes(min: number): string {
  const m = min < 180 ? Math.round(min) : min < 1440 ? Math.round(min / 15) * 15 : Math.round(min / 60) * 60;
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  const rest = m % 60;
  return [d ? d + (d === 1 ? ' Tag' : ' Tage') : '', h ? h + ' h' : '', rest || m === 0 ? rest + ' min' : ''].filter(Boolean).join(' ');
}

/** one line for the recipe page: the total, then what „Zeit“ adds to it (without a second, differing total) */
export function timeLine(r: Recipe): string {
  if (r.total === undefined) return r.time || '';
  const parts = (r.time || '').split(/\s*,\s*/).filter((p) => /[a-zäöü]{4,}/i.test(p) && !/\bgesamt\b/i.test(p));
  return [fmtMinutes(r.total) + ' bis zum Essen', parts.length ? 'davon ' + parts.join(', ') : ''].filter(Boolean).join(', ');
}

/** choices for „Wie viel Zeit hast du?“: up to a limit, or explicitly more than the last one */
export const TIME_LIMITS = [30, 45, 60, 90, 120, 240];
export const LONG = TIME_LIMITS[TIME_LIMITS.length - 1];

/** limit 0 = any time, LONG + 1 = more than LONG; without a known time a recipe only fits „any“ */
export function fitsTime(minutes: number | undefined, limit: number): boolean {
  if (!limit) return true;
  if (minutes === undefined) return false;
  return limit > LONG ? minutes > LONG : minutes <= limit;
}
