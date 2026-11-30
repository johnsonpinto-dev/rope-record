// Equipment register, encrypted (1.10.0, owner's ruling Q1, 30-Nov-2026). The public site serves only register.enc.json:
// AES-256-GCM, key made from the company passcode with PBKDF2-SHA-256 (600 000 rounds, random salt). The passcode is
// typed once on each phone; the phone keeps the key (not the passcode) and opens every later register.enc.json with it,
// offline. The passcode is never in the code, the repository or any file. Used by the app and by dev/register-lock.mjs.
// Later replaced by each engineer's own login in Kuzo Inspect (HANDOVER).
export const REG_FILE = "register.enc.json";
export const REG_FORMAT = "rope-record-register";
export const ITERATIONS = 600000;
const AAD = new TextEncoder().encode("rope-record-register-v1");
const C = globalThis.crypto;
export const b64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
export const unb64 = (t) => { const s = atob(String(t || "")), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
export const normPasscode = (p) => String(p ?? "").normalize("NFC").trim();
// the AES key for this file's salt; extractable false: the phone can use the key but never read it back out
export async function deriveKey(passcode, salt, iterations = ITERATIONS) {
  const base = await C.subtle.importKey("raw", new TextEncoder().encode(normPasscode(passcode)), "PBKDF2", false, ["deriveKey"]);
  return C.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
// what goes into the file: only what the app fills from (owner Q-R5, 30-Nov-2026: the register's verification status is
// not shown - certificates are controlled when the job is issued and the engineer checks the unit before site - so it is
// not carried either)
export const registerPayload = (r) => ({
  document: String(r.document || ""),
  heads: (r.heads || []).map((h) => ({ model: h.model, serials: (h.serials || []).map(String), basic_unit: h.basic_unit ?? "", d_mm: h.d_mm, liners: (h.liners || []).map(String) })),
  basic_units: (r.basic_units || []).map((u) => ({ unit: u.unit, serial: String(u.serial ?? "") })),
  interface_units: (r.interface_units || []).map((u) => ({ unit: u.unit, serial: String(u.serial ?? "") })),
});
// a passcode of figures only: the phone shows the number pad (owner Q-R1, 30-Nov-2026: six digits accepted as a stopgap)
export const isDigits = (p) => /^[0-9]+$/.test(normPasscode(p));
export const isRegFile = (f) => !!(f && f.format === REG_FORMAT && f.version === 1 && f.salt && f.iv && f.data);
// payload -> the file the site serves. salt: reuse the published file's salt so the phones' kept key still opens it.
export async function lockRegister(payload, passcode, { salt = null, made = "" } = {}) {
  if (normPasscode(passcode).length < 1) throw new Error("no passcode");
  const s = salt || C.getRandomValues(new Uint8Array(16)), iv = C.getRandomValues(new Uint8Array(12)), key = await deriveKey(passcode, s);
  const ct = new Uint8Array(await C.subtle.encrypt({ name: "AES-GCM", iv, additionalData: AAD }, key, new TextEncoder().encode(JSON.stringify(payload))));
  return { format: REG_FORMAT, version: 1, cipher: "AES-256-GCM", kdf: "PBKDF2-SHA-256", iterations: ITERATIONS, salt: b64(s), iv: b64(iv), data: b64(ct),
    ...(made ? { made } : {}), ...(isDigits(passcode) ? { keypad: "digits" } : {}), note: "Encrypted equipment register. Opened on the phone with the company passcode; nothing readable here." };
}
// open with a key (throws when the key does not fit: wrong passcode, or a new passcode / salt since the key was kept)
export async function openRegister(file, key) {
  if (!isRegFile(file)) throw new Error("not a register file");
  const pt = await C.subtle.decrypt({ name: "AES-GCM", iv: unb64(file.iv), additionalData: AAD }, key, unb64(file.data));
  const reg = JSON.parse(new TextDecoder().decode(pt));
  if (!reg || !Array.isArray(reg.heads)) throw new Error("register content not recognised");
  return reg;
}
// passcode -> { key, reg } (throws "wrong passcode" when it does not open the file)
export async function unlockRegister(file, passcode) {
  if (!isRegFile(file)) throw new Error("not a register file");
  const key = await deriveKey(passcode, unb64(file.salt), file.iterations || ITERATIONS);
  try { return { key, reg: await openRegister(file, key) }; } catch { throw new Error("wrong passcode"); }
}
