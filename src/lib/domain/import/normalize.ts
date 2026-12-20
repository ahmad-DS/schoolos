/** Value normalisers for imported data. Each returns null when the value is invalid. */

/** Indian 10-digit mobile → "+91 9876543210". Accepts +91 / 91 / 0 prefixes and separators. */
export function normalizeIndianMobile(input: string): string | null {
  let digits = input.replace(/[\s\-().]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  if (!/^\d+$/.test(digits)) return null;
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (!/^[6-9]\d{9}$/.test(digits)) return null;
  return `+91 ${digits}`;
}

const ROMAN: Record<string, string> = { i: "1", ii: "2", iii: "3", iv: "4", v: "5", vi: "6", vii: "7", viii: "8", ix: "9", x: "10", xi: "11", xii: "12" };

/**
 * Class label → canonical name used in `classes.name`
 * ("Nursery", "LKG", "UKG", "1".."12"). Also splits a trailing section letter
 * ("6A", "Class 6-B"). Returns null if unrecognised.
 */
export function normalizeClass(input: string): { className: string; section: string | null } | null {
  const s = input.trim().toLowerCase().replace(/\s+/g, " ");
  if (!s) return null;
  if (/^(pre[- ]?)?nur(sery)?\b/.test(s)) return { className: "Nursery", section: trailingSection(s, /^(pre[- ]?)?nur(sery)?/) };
  if (/^(lkg|l\.k\.g\.?|jr\.? ?kg|junior kg)/.test(s)) return { className: "LKG", section: trailingSection(s, /^(lkg|l\.k\.g\.?|jr\.? ?kg|junior kg)/) };
  if (/^(ukg|u\.k\.g\.?|sr\.? ?kg|senior kg)/.test(s)) return { className: "UKG", section: trailingSection(s, /^(ukg|u\.k\.g\.?|sr\.? ?kg|senior kg)/) };

  const m = s.match(/^(?:class|std\.?|standard|grade|gr\.?)?\s*([0-9]{1,2}|xii|xi|x|ix|viii|vii|vi|v|iv|iii|ii|i)(?:st|nd|rd|th)?\s*[-/ ]?\s*([a-z])?$/);
  if (!m) return null;
  const raw = m[1]!;
  const num = /^\d+$/.test(raw) ? String(Number(raw)) : ROMAN[raw];
  if (!num || Number(num) < 1 || Number(num) > 12) return null;
  return { className: num, section: m[2] ? m[2].toUpperCase() : null };
}

function trailingSection(s: string, prefix: RegExp): string | null {
  const rest = s.replace(prefix, "").replace(/^[\s\-/]+/, "");
  return /^[a-z]$/.test(rest) ? rest.toUpperCase() : null;
}

export function normalizeSection(input: string): string | null {
  const s = input.trim().replace(/^(section|sec\.?)\s*/i, "");
  return /^[a-z]$/i.test(s) ? s.toUpperCase() : null;
}

/**
 * Date of birth → ISO date. Accepts YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY,
 * DD.MM.YYYY (Indian day-first convention). Rejects impossible dates and
 * ages outside 2–20 years on `today`.
 */
export function normalizeDob(input: string, today: string): string | null {
  const s = input.trim();
  let y: number, m: number, d: number;
  let match = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:T.*)?$/);
  if (match) [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  else {
    match = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
    if (!match) return null;
    [d, m, y] = [Number(match[1]), Number(match[2]), Number(match[3])];
  }
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  const iso = date.toISOString().slice(0, 10);
  if (iso > today) return null;
  const age = Number(today.slice(0, 4)) - y;
  if (age < 2 || age > 20) return null;
  return iso;
}

export function normalizeGender(input: string): "male" | "female" | "other" | null {
  const s = input.trim().toLowerCase();
  if (["m", "male", "boy", "b"].includes(s)) return "male";
  if (["f", "female", "girl", "g"].includes(s)) return "female";
  if (["o", "other", "others"].includes(s)) return "other";
  return null;
}

/** "b positive", "B +ve" and "B+" → "B+". */
export function normalizeBloodGroup(input: string): string | null {
  const s = input
    .toUpperCase()
    .replace(/\s/g, "")
    .replace(/(POSITIVE|POS|\+VE)$/, "+")
    .replace(/(NEGATIVE|NEG|-VE)$/, "-");
  return /^(A|B|AB|O)[+-]$/.test(s) ? s : null;
}

/** Whole number from 1 to 999. */
export function normalizeRollNo(input: string): number | null {
  const s = input.trim();
  return /^\d{1,3}$/.test(s) && Number(s) > 0 ? Number(s) : null;
}

export function isValidEmail(input: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input.trim());
}

export function splitName(full: string): { first: string; last: string } {
  const parts = full.trim().split(/\s+/);
  if (parts.length === 1) return { first: parts[0]!, last: "" };
  return { first: parts.slice(0, -1).join(" "), last: parts[parts.length - 1]! };
}
