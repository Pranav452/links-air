/**
 * Reference-number parsing shared by the browser (TrackBox) and the API.
 *
 * MAWB  "PPP-SSSSSSSS": 3-digit airline prefix + 8-digit serial whose last digit is the
 *       IATA check digit = (first 7 serial digits as a number) mod 7.
 *       Accepted input: with or without dash/spaces, e.g. "176-12345675", "17612345675".
 * HAWB  Links house bill: "LNK" + 7 digits, case-insensitive, e.g. "LNK0412305".
 * Flight number: 2-char airline designator + 1–4 digits (+ optional letter), e.g. "EK205", "7L 501".
 */

export const mawbCheckDigit = (serial7: string | number) => Number(serial7) % 7;

export type MawbParse =
  | { ok: true; mawb: string; prefix: string; serial: string }
  | { ok: false; code: 'invalid_format' | 'check_digit'; error: string };

export function parseMawb(input: string): MawbParse {
  const digits = input.trim().replace(/[\s\-.]/g, '');
  if (!/^\d{11}$/.test(digits)) {
    return { ok: false, code: 'invalid_format', error: 'An air waybill number has 11 digits: a 3-digit airline prefix and an 8-digit serial, e.g. 176-12345675.' };
  }
  const prefix = digits.slice(0, 3), serial = digits.slice(3);
  const expected = mawbCheckDigit(serial.slice(0, 7));
  if (Number(serial[7]) !== expected) {
    return { ok: false, code: 'check_digit', error: `The last digit of ${prefix}-${serial} should be ${expected}. Please check the number on the waybill.` };
  }
  return { ok: true, mawb: `${prefix}-${serial}`, prefix, serial };
}

/** Builds a valid MAWB string from a prefix and a 7-digit serial number. */
export function makeMawb(prefix: string, serial7: number): string {
  const s = String(serial7).padStart(7, '0');
  return `${prefix}-${s}${mawbCheckDigit(s)}`;
}

export const HAWB_RE = /^LNK\d{7}$/;

export function parseHawb(input: string): { ok: true; hawb: string } | { ok: false; error: string } {
  const v = input.trim().replace(/[\s\-]/g, '').toUpperCase();
  return HAWB_RE.test(v) ? { ok: true, hawb: v } : { ok: false, error: 'A Links house bill is "LNK" followed by 7 digits, e.g. LNK0412305.' };
}

export type TrackRef =
  | { kind: 'mawb'; ref: string; prefix: string }
  | { kind: 'hawb'; ref: string }
  | { kind: 'invalid'; code: 'invalid_format' | 'check_digit'; error: string };

/** Classifies a tracking reference (MAWB or HAWB). */
export function parseTrackRef(input: string): TrackRef {
  const v = (input ?? '').trim();
  if (/^lnk/i.test(v)) {
    const h = parseHawb(v);
    return h.ok ? { kind: 'hawb', ref: h.hawb } : { kind: 'invalid', code: 'invalid_format', error: h.error };
  }
  const m = parseMawb(v);
  return m.ok ? { kind: 'mawb', ref: m.mawb, prefix: m.prefix } : { kind: 'invalid', code: m.code, error: m.error };
}

export type FlightNoParse =
  | { ok: true; code: string; number: string; compact: string; display: string }
  | { ok: false; error: string };

export function parseFlightNo(input: string): FlightNoParse {
  const v = (input ?? '').trim().replace(/\s+/g, '').toUpperCase();
  const m = /^([A-Z0-9]{2})(\d{1,4}[A-Z]?)$/.exec(v);
  if (!m || /^\d\d$/.test(m[1])) return { ok: false, error: 'Enter a flight number such as EK205 or QR 8155.' };
  const number = m[2].replace(/^0+(?=\d)/, '');
  return { ok: true, code: m[1], number, compact: `${m[1]}${number}`, display: `${m[1]} ${number}` };
}

/** "EK 0205" / "ek205" → "EK205" (or the trimmed upper-case input when it does not parse). */
export function normFlightNo(input: string): string {
  const p = parseFlightNo(input);
  return p.ok ? p.compact : (input ?? '').replace(/\s+/g, '').toUpperCase();
}
