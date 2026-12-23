/** Opening hours from two offices, put into OpenStreetMap's format where the words are clear. */
type Hours = { hours?: string; hoursText?: string; shut?: boolean };
const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
const CODE = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function clock(h: string, m: string | undefined, half: string): string {
  const n = (+h % 12) + (half.toLowerCase().startsWith("p") ? 12 : 0);
  return `${String(n).padStart(2, "0")}:${m ?? "00"}`;
}
const RANGE = /(\d{1,2})(?::(\d\d))?\s*([ap])\.?m?\.?\s*(?:-|–|to)\s*(\d{1,2})(?::(\d\d))?\s*([ap])\.?m?\.?/i;
/** "8am-4pm" to "08:00-16:00". Nothing when the times make no sense, such as 10 pm to 7 pm. */
export function span(text: string): string | undefined {
  const m = RANGE.exec(text);
  if (!m) return;
  const a = clock(m[1]!, m[2], m[3]!), b = clock(m[4]!, m[5], m[6]!);
  if (+m[1]! > 12 || +m[4]! > 12 || a === b) return;
  if (b < a && b > "06:00") return;
  return `${a}-${b === "00:00" ? "24:00" : b}`;
}

const tidy = (s: string) => s.replace(/\s*\n\s*/g, ", ").replace(/\s+/g, " ").trim().slice(0, 300);
export function fromNewYork(raw?: string): Hours {
  if (!raw?.trim()) return {};
  const lines = raw.split(/\n/).map((l) => l.trim()).filter(Boolean);
  const byDay = lines.map((l) => ({ day: DAYS.findIndex((d) => l.toLowerCase().startsWith(d)), l }));
  if (byDay.length === 7 && new Set(byDay.map((d) => d.day)).size === 7 && byDay.every((d) => d.day >= 0)) {
    const rules = byDay.sort((a, b) => a.day - b.day).map(({ day, l }) => { const t = /closed/i.test(l) ? "off" : span(l); return t && `${CODE[day]} ${t}`; });
    return rules.every(Boolean) ? { hours: rules.join("; ") } : { hoursText: tidy(raw) };
  }
  // Only a plain daily range is safe to turn into a rule. Anything longer keeps the city's words.
  if (/^[\d:.\sapm–-]+(daily)?$/i.test(raw.trim())) { const t = span(raw); if (t) return { hours: `Mo-Su ${t}` }; }
  if (/^8am-4pm, Open later seasonally$/i.test(raw.trim())) return { hours: "Mo-Su 08:00-16:00", hoursText: "8am to 4pm, open later in some seasons" };
  return { hoursText: tidy(raw) };
}

export function fromAustralia(raw: string, note?: string): Hours {
  const text = raw.replace(/^OPEN:\s*/i, "").trim(), extra = note ? { hoursText: tidy(note) } : {};
  if (/^currently closed$/i.test(text)) return { shut: true, ...extra };
  if (/^24 hours$/i.test(text)) return { hours: "24/7", ...extra };
  if (/^daylight hours$/i.test(text)) return { hours: "sunrise-sunset", ...extra };
  if (/^[\d:.\sapm–-]+$/i.test(text)) { const t = span(text); if (t) return { hours: `Mo-Su ${t}`, ...extra }; }
  return { hoursText: tidy([/^(variable|venue) hours$/i.test(text) ? `${text[0]}${text.slice(1).toLowerCase()}` : text, note].filter(Boolean).join(". ")) };
}
