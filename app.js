// Rope Record Checklist - screens, live checks and pop-ups. Rules, figures and checks are in calc.js.
// 1.7.0 (owner's block 27-Nov-2026, "only what is mandated, each fact asked once"): the record starts from the set-up
// calculator's answers; values that follow from an earlier answer are filled in (editable; a change is recorded);
// ambient temperature, class-difference reason, most negative LMA, counted by and checked by are no longer asked
// (kept in older records, not shown); the basic unit is an optional drop-down.
import * as K from "./calc.js";
import * as R from "./register.js";

const V = self.RR_VERSION || { version: "?", date: "" };
// A TEST build is marked in About ("TEST build – for trying on a phone; not released."). "" for a release (1.9.0 release, owner 30-Nov-2026).
const TEST_BUILD = "";
const STORE = "rope-record-records", DRAFT = "rope-record-draft", ENGINEER = "rope-record-engineer";   // same storage keys as 1.0–1.6
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const p2 = (n) => String(n).padStart(2, "0");
const today = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const stamp = () => { const d = new Date(); return `${today()} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
const blank = "leave blank if not available – never 0";
const F = (id, label, kind = "text", extra = {}) => ({ id, label, kind, ...extra });
const isRef = (r) => r.type === "reference";
const YN = { opts: K.YESNO, labels: ["Yes", "No"] };

// ---------------- screens ----------------
// serials typed before on this phone (its saved records), for the same head model - offered, never filled in (C1)
function typedBefore(field, model) {
  const out = new Set();
  for (const r of [...records, rec].filter(Boolean)) for (const i of [1, 2, ...K.sectionHeads(r)]) {
    const v = String(r[`h${i}_${field}`] ?? "").trim();
    if (v && (!model || r[`h${i}_head`] === model)) out.add(v);
  }
  return [...out].sort();
}
// 1.10.0 equipment register (owner's ruling Q1): served encrypted; opened on this phone with the company passcode (once).
// status: "none" (no register file in this version) | "locked" (passcode not typed on this phone) | "stale" (a new
// passcode since this phone's key was kept) | "open". The key is kept in IndexedDB (not extractable); never the passcode.
const reg = { status: "none", file: null };
const KDB = "rope-record-keys", KST = "keys";
const kdb = () => new Promise((res, rej) => { const q = indexedDB.open(KDB, 1); q.onupgradeneeded = () => q.result.createObjectStore(KST); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
const kget = async () => { try { const db = await kdb(); return await new Promise((res) => { const q = db.transaction(KST).objectStore(KST).get("register"); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); } catch { return null; } };
const kput = async (v) => { try { const db = await kdb(); await new Promise((res, rej) => { const t = db.transaction(KST, "readwrite"); if (v) t.objectStore(KST).put(v, "register"); else t.objectStore(KST).delete("register"); t.oncomplete = res; t.onerror = () => rej(t.error); }); return true; } catch { return false; } };
async function loadRegister() {
  try { const r = await fetch("./" + R.REG_FILE, { cache: "no-cache" }); reg.file = r.ok ? await r.json() : null; } catch { reg.file = null; }
  if (!R.isRegFile(reg.file)) { reg.status = "none"; K.setRegister(null); return; }
  const kept = await kget();
  if (!kept || !kept.key) { reg.status = "locked"; K.setRegister(null); return; }
  try { K.setRegister(await R.openRegister(reg.file, kept.key)); reg.status = "open"; } catch { reg.status = "stale"; K.setRegister(null); }
}
const regDoc = () => (K.registerData() || {}).document || "AIC-0608-E";
// 1.11.0 A1 (owner's ruling, review Q1): the passcode is asked ONCE at the first opening on a phone (with "Skip – I'll type
// from the plates"); while still locked, again at the head pick (C1 and the calculator): "unlock to fill the serial". On C1
// the box sits BELOW the head model and serial, so the serial is on the first view. About keeps its line. Each box finds
// its own passcode input (the same box can be in About, the calculator and C1 at once).
const regLocked = () => reg.status === "locked" || reg.status === "stale";
const keypad = () => (reg.file && reg.file.keypad === "digits" ? ' inputmode="numeric" pattern="[0-9]*"' : "");
function regBox(variant = "about") {
  if (reg.status === "open") return variant === "calc" ? `<div class="calc regok"><b>Register open on this phone</b><small>The serial fills itself on C1 – check it against the plate.</small></div>`
    : `<div class="calc"><b>Register open on this phone</b><small>Check what it fills against the plates.</small></div>`;
  if (!regLocked()) return "";
  const head = variant === "about" ? (reg.status === "stale" ? "Equipment register – the company passcode has changed" : "Equipment register – locked on this phone")
    : reg.status === "stale" ? "The company passcode has changed – unlock to fill the serial" : "Equipment register locked – unlock to fill the serial";
  const why = variant === "about" ? "Type the company passcode once on this phone. The head model, serial and basic unit then fill themselves on every record, also with no signal. Or type them from the plates as before."
    : "Type the company passcode once; the serial and basic unit then fill themselves. Or type them from the plate.";
  return `<div class="calc regbox${variant === "about" ? "" : " small"}"><b>${head}</b><small>${why}</small>
    <label class="f"><span class="lab">Company passcode</span><span class="in"><input class="regpass" type="password" autocomplete="off" autocapitalize="off" spellcheck="false"${keypad()}></span></label>
    <button type="button" class="p wide" data-regunlock="1">Unlock the register</button><p class="note regmsg" role="status"></p></div>`;
}
self.RR_REGBOX = regBox;     // the set-up calculator draws the same box under its head pick
async function regUnlock(btn) {
  const box = btn ? btn.closest(".regbox, .sheet") : null, inp = box ? box.querySelector(".regpass") : null, msg = box ? box.querySelector(".regmsg") : null, pass = inp ? inp.value : "";
  if (!R.normPasscode(pass)) { if (msg) msg.textContent = "Type the passcode first."; return; }
  if (msg) msg.textContent = "Opening…";
  try { const { key, reg: r } = await R.unlockRegister(reg.file, pass); if (inp) inp.value = "";
    const ok = await kput({ key, salt: reg.file.salt }); K.setRegister(r); reg.status = "open"; keep(REG_ASKED, reg.file.salt);
    if (box && box.closest("#modal")) closeModal();
    if (rec && !$("#form").hidden) draw(); else if (!$("#about").hidden) about();
    document.dispatchEvent(new CustomEvent("rr:reg"));
    if (!ok) finishMsg("The register is open now, but this phone would not keep the key – the passcode will be asked again next time.");
    else if (box && !box.closest("#form") && !box.closest("#about")) toast("Register open on this phone – head serial and basic unit fill themselves on C1.");
  } catch { if (msg) msg.textContent = "That passcode does not open the register – check it with the office. Nothing was kept."; }
}
async function regForget() { await kput(null); K.setRegister(null); reg.status = R.isRegFile(reg.file) ? "locked" : "none"; about(); document.dispatchEvent(new CustomEvent("rr:reg")); }
document.addEventListener("click", (e) => { const u = e.target.closest("[data-regunlock]"); if (u) regUnlock(u); if (e.target.closest("[data-regforget]")) regForget(); if (e.target.closest("[data-regskip]")) { keep(REG_ASKED, reg.file && reg.file.salt); closeModal(); } });
document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target && e.target.classList && e.target.classList.contains("regpass")) { e.preventDefault(); regUnlock(e.target); } });
// the first opening on a phone (and once more after the office changes the passcode): asked once, skipping is the engineer's choice
const REG_ASKED = "rope-record-register-asked";
function regFirstAsk() {
  if (!regLocked() || !reg.file || load(REG_ASKED, "") === reg.file.salt || !$("#modal").hidden) return;
  modal(`<h2>${reg.status === "stale" ? "The company passcode has changed" : "Equipment register locked on this phone"}</h2>
    <p>Type the company passcode once. The head model, serial and basic unit then fill themselves on every record, also with no signal.</p>
    <label class="f"><span class="lab">Company passcode</span><span class="in"><input class="regpass" type="password" autocomplete="off" autocapitalize="off" spellcheck="false"${keypad()}></span></label>
    <p class="note regmsg" role="status"></p>
    <div class="row"><button type="button" data-regskip="1">Skip – I'll type from the plates</button><button type="button" class="p" data-regunlock="1">Unlock</button></div>`);
}
const regSn = (model) => (K.registerData() ? K.regSerials(model) : []);
const regBu = (model) => (K.registerData() ? K.regUnits(model).offer : []);

// i = 1 or 2 (heads of the record), or "s<n>" (1.9.0 R9: an added section's own head - the same screens, full calibration)
function headScreens(i) {
  const p = `h${i}_`, H = () => K.headOf(rec[p + "head"]), sh = K.isSecHead(i), HN = K.headName(i);
  const hc = () => K.compute(rec).heads.find((x) => x.i === i) || {};
  const route = () => rec[p + "route"];
  const airBox = () => {
    const c = hc(); if (!c.h) return "";
    const v = c.air != null ? `${c.air} %` : K.OWN_MANUAL;
    const ov = (rec.ovr || {})[`air${i}`];
    return `<div class="big ${c.air == null ? "amber" : ""}"><small>Air value to TYPE INTO THE ${esc(c.h.unit === "BU-M" ? "BU-M" : "basic unit")}</small><b>${esc(v)}</b>
      <small>${esc(c.airWorking)}${ov && ov.value ? ` · OVERRIDDEN (${esc(ov.reason)}, ${esc(ov.time)})` : ""}</small><i class="src">${esc(K.airSrc(c.h.model))}</i>
      ${c.hasTable ? `<button type="button" class="ovr" data-ovr="air${i}">Change (reason needed)</button>` : ""}</div>`;
  };
  const S = (id, step, title, accept, fields, extra = {}) => ({ id: `h${i}-${id}`, short: SHORT[title] || title, group: HN, step, title: `${HN} · ${title}`, accept, fields, ...(sh ? { chip: `S${i.slice(1)} ${step} head` } : {}), ...extra });
  return [
    S("c1", "C1", "Equipment status", () => `${sh ? `A different head from section 1's (${esc(rec.h1_head || "–")}): its own full calibration for this section. ` : ""}Head on the equipment register (AIC-0608-E) and verified within the last 12 months. Basic unit: optional (owner's ruling 27-Nov-2026).|PRO-AIC-0608 C1, §5.4; ${K.REGISTER_SRC}`,
      [F(p + "head", "Magnetic head model", "select", { opts: K.HEAD_CHOICES, req: true }),
        // 1.9.0 (owner 30-Nov-2026, C1): no register serials in the app - typed; serials typed before on this phone are offered
        F(p + "head_sn", "Head serial No.", "text", { req: true, picks: () => (regSn(rec[p + "head"]).length > 1 ? regSn(rec[p + "head"]) : []), list: () => [...new Set([...regSn(rec[p + "head"]), ...typedBefore("head_sn", rec[p + "head"])])], hint: () => (K.registerData() ? "from the register when only one such head is held – check it against the plate; the register's serials are offered" : K.HEAD_SN_HINT) }),
        F(p + "bu_sn", "Basic unit (optional)", "text", { picks: () => (regBu(rec[p + "head"]).length > 1 ? regBu(rec[p + "head"]) : []), list: () => [...new Set([...regBu(rec[p + "head"]), K.BU_MHPC, ...typedBefore("bu_sn")])], hint: K.BU_HINT })], { bottom: () => regBox("c1") }),
    S("c2", "C2", "Head and liners", () => { const h = H(), c = K.compute(rec); return h ? `Measured diameter incl. coating ${c.D ? K.r1(c.D, 2) + " mm" : "–"} inside ${h.model} range <b>${h.d[0]}–${h.d[1]} mm</b> and the liner range.|PRO-AIC-0608 §5.2 head limits, C2` : "Pick the head first.|PRO-AIC-0608 C2"; },
      [F(p + "liner", "Liner set fitted", "text", { req: true, hint: () => { const l = hc().liner, rl = K.registerData() && rec[p + "head"] ? K.regLiners(rec[p + "head"]) : []; return (l ? `${l.value ? "Proposed from the manual's liner table: " : ""}${l.text} (${l.src})` : "") + (rl.length ? ` Liner sets on the register for ${rec[p + "head"]}: ${rl.join(", ")}.` : ""); } })]),
    S("c3", "C3", "Settling and function check", () => { const h = H(); return `${h && h.settle ? `Let the instrument settle <b>${h.settle} h</b> to site conditions. ` : "No settling time stated for this head. "}Self-test passes; distance counter counts both ways.|PRO-AIC-0608 §5.2, C3`; },
      [F(p + "settled", "Settled for the time the manual states?", "radio", { ...YN, req: true, show: () => !!(H() && H().settle) }),
        F(p + "selftest", "Self-test passed?", "radio", { ...YN, req: true }),
        F(p + "counter", "Distance counter counts both ways?", "radio", { ...YN, req: true })], { top: airBox }),
    S("c4", "C4", "LMA calibration", () => `Route 1: zero segment <b>0 ± 0.5 %</b>, segment 2 within <b>± 0.5 %</b> of its known value. Routes 2 and 3: zero section <b>0 ± 0.5 %</b>; sound section at least <b>${H() ? H().sound : 0.5} m</b>; route 3 at least <b>5 %</b> LMA.|PRO-AIC-0608 C4, §5.2`,
      [F(p + "route", "Calibration route", "radio", { opts: K.LMA_ROUTES, req: true }),
        F(p + "r1_id", "Reference rope ID", "text", { req: true, show: () => route() === K.LMA_ROUTES[0] }),
        F(p + "r1_zero", "Zero segment reads", "snum", { unit: "%", req: true, show: () => route() === K.LMA_ROUTES[0] }),
        F(p + "r1_known", "Segment 2 known LMA", "num", { unit: "%", req: true, show: () => route() === K.LMA_ROUTES[0] }),
        F(p + "r1_seg2", "Segment 2 reads", "num", { unit: "%", req: true, show: () => route() === K.LMA_ROUTES[0] }),
        F(p + "r2_from", "Zero (sound) section from", "num", { unit: "m", req: true, show: () => route() && route() !== K.LMA_ROUTES[0] }),
        F(p + "r2_to", "Zero (sound) section to", "num", { unit: "m", req: true, show: () => route() && route() !== K.LMA_ROUTES[0] }),
        F(p + "r2_passes", "Head passed at least twice each way?", "radio", { ...YN, req: true, show: () => route() && route() !== K.LMA_ROUTES[0] }),
        F(p + "r3_n", "Number of added wires", "int", { req: true, show: () => route() === K.LMA_ROUTES[2] }),
        F(p + "r3_dw", "Added wire diameter (caliper)", "num", { unit: "mm", req: true, show: () => route() === K.LMA_ROUTES[2], hint: "filled in from δmax when the same wire size is used – caliper it" }),
        F(p + "r3_set", "LMA value set", "snum", { unit: "%", req: true, show: () => route() === K.LMA_ROUTES[2] }),
        F(p + "r3_zero", "Zero check reads", "snum", { unit: "%", req: true, show: () => route() === K.LMA_ROUTES[2] }),
        F(p + "cal_time", "Calibration time", "time", { req: true })],
      { top: () => { const c = hc(); let t = route() === K.LMA_ROUTES[1] ? airBox() : ""; if (route() === K.LMA_ROUTES[2] && c.r3set != null) t += `<div class="calc"><b>LMA to set: ${K.r1(c.r3set, 2)} %</b><small>−(ΔS ÷ S) × 100, ΔS = ${K.r1(c.dS, 2)} mm², S = ${K.r1(K.compute(rec).Aair, 1)} mm²</small><i class="src">PRO-AIC-0608 C4 route 3</i></div>`; return t; } }),
    S("c4air", "C4", "Air value", () => `Switch off, remove and close the head, place it clear of steel, enter the maker's air value for A, re-mount and read the zero section: <b>0 ± 0.5 %</b>.|PRO-AIC-0608 C4 route 2 (manual v1.3 2.4.2.6–2.4.2.8)`,
      [F(p + "air_auto", "Maker's automatic calibration used instead of an air value?", "radio", { ...YN, req: () => !(H() && K.AIR[H().model]) }),
        F(p + "air", "Air value you actually entered", "num", { unit: "%", req: () => rec[p + "air_auto"] !== "yes", show: () => rec[p + "air_auto"] !== "yes" }),
        F(p + "r2_zero", "Zero check on the zero section", "snum", { unit: "%", req: true })], { top: airBox, show: () => route() === K.LMA_ROUTES[1] }),
    S("c5", "C5", "LF calibration", () => `On the reference rope's fault, a known break, or two added wires each at least <b>${H() ? H().wireLen : 0.3} m</b> long with their ends <b>1 to 3 wire diameters</b> apart. Repeat test: load the base-trace configuration file first.|PRO-AIC-0608 C5, §5.2`,
      [F(p + "lfm", "LF calibrated on", "radio", { opts: K.LF_METHODS, req: true }),
        F(p + "lf_at", "Known break at", "num", { unit: "m", req: true, show: () => rec[p + "lfm"] === K.LF_METHODS[2] }),
        F(p + "lfwd", "Added wire diameter", "num", { unit: "mm", req: true, show: () => rec[p + "lfm"] === K.LF_METHODS[3], hint: "filled in from δmax when the same wire size is used – caliper it" }),
        F(p + "lflen", "Each wire length", "num", { unit: "m", req: true, show: () => rec[p + "lfm"] === K.LF_METHODS[3] }),
        F(p + "lfgap", "Gap between the wire ends", "num", { unit: "mm", req: true, show: () => rec[p + "lfm"] === K.LF_METHODS[3] }),
        F(p + "cs_from", "Clean section from", "num", { unit: "m", req: true, show: () => rec[p + "lfm"] === K.LF_CLEAN, group: "Clean section (last resort)" }),
        F(p + "cs_to", "Clean section to", "num", { unit: "m", req: true, show: () => rec[p + "lfm"] === K.LF_CLEAN, group: "Clean section (last resort)" }),
        F(p + "cs_mv", "Highest LF reading on it (two passes)", "num", { unit: "mV", req: true, show: () => rec[p + "lfm"] === K.LF_CLEAN, group: "Clean section (last resort)" }),
        F(p + "sig_est", "Estimated one-wire signal (optional)", "num", { unit: "mV", show: () => rec[p + "lfm"] === K.LF_CLEAN, group: "Clean section (last resort)", hint: "wire count marked 'estimated'" })],
      { top: () => rec[p + "lfm"] === K.LF_CLEAN ? `<div class="calc"><b>${esc(K.cleanRule(H()))}</b><small>${esc(K.CLEAN_TEXT)}</small><i class="src">${esc(K.CLEAN_SRC)}</i></div>` : "" }),
    S("c5sig", "C5", "One-wire LF signal", () => "The local fault gives a clear pulse above the noise. Record the one-wire LF signal.|PRO-AIC-0608 C5",
      [F(p + "sig", "One-wire LF signal", "num", { unit: "mV", req: true })], { show: () => rec[p + "lfm"] !== K.LF_CLEAN }),
    S("c5thr", "C5", "LF threshold and alarm", () => "Record the LF threshold and the alarm as set on the basic unit. Rope Record does not check them – Kuzo checks the threshold.|PRO-AIC-0608 C5; owner's ruling D5 (24-Nov-2026)",
      [F(p + "thr", "LF threshold set", "num", { unit: "mV", req: true }),
        F(p + "alarm", "LF alarm (blank = not set)", "num", { unit: "mV" }),
        F(p + "speedcomp", "Speed compensation mode", "text", { hint: "where the instrument has one" }),
        F(p + "config", "Configuration file name", "text", { req: true }),
        F(p + "scanstep", "Scan step set on the basic unit (if read)", "num", { unit: "mm", hint: "optional – Kuzo compares it with the scan" }),
        ...(i === 1 ? [F("h2on", "Calibrate a second head on this rope?", "radio", { ...YN, req: true })] : [])],
      ),
    S("c6", "C6", "Closing check (after the recording)", () => "Read the LMA again on the zero section: <b>0 ± 0.5 %</b>. Length within <b>1 %</b>: Kuzo compares the odometer length in the scan with the rope length on the Job screen (owner 27-Nov-2026).|PRO-AIC-0608 C6",
      [F(p + "c6_done", "Closing check done?", "radio", { opts: ["yes", "no"], labels: ["Yes", "Not yet – after the recording"], req: true }),
        F(p + "c6_zero", "Closing zero reads", "snum", { unit: "%", req: true, show: () => rec[p + "c6_done"] === "yes" }),
        // owner 27-Nov-2026: no recorded / known length boxes here - the recorded length is the odometer's (in the scan); the
        // known length is the installed rope length, asked once on the Job screen and shown here. Old records keep c6_len / c6_known.
      ], { top: () => `<div class="calc"><b>Installed rope length: ${K.num(rec.length) != null ? esc(rec.length) + " m" : "not known"}</b><small>From the Job screen (client). Kuzo compares the odometer length in the scan with it, within 1 %.</small><i class="src">PRO-AIC-0608 C6</i></div>` }),
  ];
}

// 1.9.0 (owner's rulings 28-Nov-2026, answers 29-Nov-2026). Every rope: one "Recording" screen - the datum (site ropes)
// and how it was recorded (one tap) - then "Condition at a position". A site rope recorded in more than one set-up gets
// a section only when the engineer taps "Add a section"; each added section asks only its own facts (job and rope carried
// over), the start at / before the tape mark first. Reference ropes are one piece.
const ropeLine = (r) => `${r.type === "reference" ? r.ref || "Reference rope" : [r.jobno, r.position].filter(Boolean).join(" – ") || "Site rope"} · ${r.dnom ? r.dnom + " mm" : "–"} ${r.construction || ""}`.trim();
const OTHER_HINT = "kept for review – may become a choice in a later version";
// RR-a: short step-tab names, so a tab is never cut at phone width
const SHORT = { "Equipment status": "Equipment", "Head and liners": "Liners", "Settling and function check": "Settling", "LMA calibration": "LMA", "Air value": "Air value",
  "LF calibration": "LF", "One-wire LF signal": "One-wire signal", "LF threshold and alarm": "Threshold", "Closing check (after the recording)": "Closing check" };
function carriedCal() {
  const c = K.secCalibration({ ...rec, rs0_cal: "no" }, 0) || {}, f = (x, u) => (x == null ? "–" : `${x}${u}`);
  return `air value ${f(c.air_value_set_pct, " %")} · zero section ${c.zero_section_from_m != null ? `${c.zero_section_from_m}–${c.zero_section_to_m} m` : "–"} · LF threshold ${f(c.lf_threshold_mv, " mV")}`;
}
function sectionScreens(n) {
  const k = (x) => K.secKey(n, x), v = (x) => rec[k(x)], many = K.secCount(rec) > 1, site = rec.type !== "reference";
  if (n === 1) return [
    { id: "rsec1", group: "Recording", step: many ? "S1" : "", chip: many ? "S1 Recording" : "Recording", title: many ? `${K.secTitle(rec, 1)} · recording` : "Recording",
      accept: () => `${site ? "The datum, and h" : "H"}ow the rope was recorded – one tap. ${K.ZERO_RULE}|${K.SEC_SRC}`,
      fields: [
        ...(site ? [F("rec_datum", "Datum ('0') is at", "select", { opts: K.DATUMS.map((o, i) => ({ value: o, label: K.DATUM_LABELS[i] })), req: true }),     // 1.11.0 F8: the rule is on the card once
          F("rec_datum_o", "Datum (other)", "text", { req: true, show: () => rec.rec_datum === K.OTHER, hint: OTHER_HINT })] : []),
        F(k("how"), "How it was recorded", "radio", { opts: K.SEC_HOW, labels: K.SEC_HOW_LABELS, req: true }),
        F(k("how_o"), "How it was recorded (other)", "text", { req: true, show: () => v("how") === K.OTHER, hint: OTHER_HINT }),
        ...scanFields(n),
      ] },
    condScreen(1), photoScreen(1)];
  const dirs = () => K.dirChoices(v("how")), dirs1 = () => K.dirChoices(rec.rs1_how), same = () => v("headsame") !== "no";
  const h1 = () => [rec.h1_head, rec.h1_head_sn].filter(Boolean).join(" · ") || "–";
  return [{ id: `rsec${n}`, group: "Rope section", step: `S${n}`, chip: `S${n} Section`, title: `${K.secTitle(rec, n)} · added section`,
    accept: () => `Another section of the SAME rope, recorded in its own set-up. Only this section's facts are asked; the job and rope data are carried over.|${K.SEC_SRC}; owner's answers 30-Nov-2026`,
    fields: [
      F(k("start"), "Did this section start at the tape mark, or before it?", "radio", { opts: K.SEC_START, labels: K.SEC_START_LABELS, req: true }),
      F(k("overlap"), "How far before the tape mark the head was refitted (measured)", "num", { unit: "m", req: true, show: () => v("start") === K.SEC_START[1], hint: () => K.OVERLAP_WHY_FOR(rec) }),
      // 1.11.0 A4: one minimum overlap for this rope, 2.0 m unless changed (rope size, head, site); the change is recorded with the time
      F("min_overlap", K.MIN_OVERLAP_LABEL, "num", { unit: "m", req: true, show: () => !!v("start"), hint: "a change is recorded with the time; an overlap under it is flagged amber, never a stop" }),
      F(k("name"), "Section of the rope", "radio", { opts: K.SEC_NAMES, labels: K.SEC_NAME_LABELS, req: true }),
      F(k("name_o"), "Section name (other)", "text", { req: true, show: () => v("name") === K.OTHER, hint: OTHER_HINT }),
      F(k("how"), "How it was recorded", "radio", { opts: K.SEC_HOW, labels: K.SEC_HOW_LABELS, req: true }),
      F(k("how_o"), "How it was recorded (other)", "text", { req: true, show: () => v("how") === K.OTHER, hint: OTHER_HINT }),
      F(k("dir"), "Pass A ran", "radio", { opts: () => dirs()[0], labels: () => dirs()[1], req: true, show: () => !!v("how"), hint: "pass B is set to the opposite way" }),
      ...scanFields(n),
      // R7 (owner 30-Nov-2026): section 1's engineer, carried; a name only when someone else recorded this section
      F(k("eng"), "Engineer for this section (only if not section 1's)", "text", { hint: () => `blank = carried from section 1: ${rec.engineer || "–"}` }),
      // R9 (owner 30-Nov-2026): same head as section 1, carried; a different head asks which head and a full calibration
      F(k("headsame"), "Head used for this section", "radio", { opts: ["yes", "no"], labels: () => [`Same head as section 1 (${h1()}) – carried`, "A different head – which head, and a full calibration for this section"], req: true }),
      F(k("refit"), "Head taken off and refitted for this section?", "radio", { ...YN, req: true, show: same }),
      F(k("orient"), () => (same() ? "Head refitted the same way round (same orientation as section 1)?" : "Head fitted the same way round as section 1's head (same orientation)?"), "radio", { ...YN, show: () => !same() || v("refit") === "yes", hint: "not answered = a warning – confirm it on site" }),     // 1.11.0 A4
      F(k("cal"), "Calibration redone for this section?", "radio", { ...YN, req: true, show: same, hint: "If No, section 1's LMA and LF values are carried over" }),     // 1.11.0 F9
      F(k("air"), "Air value set", "num", { unit: "%", req: true, show: () => same() && v("cal") === "yes", group: "New calibration values", hint: () => { const h = K.compute(rec).heads.find((x) => x.i === 1) || {}; return h.air != null ? `${rec.h1_head} table: ${h.air} % (${h.airWorking})` : ""; } }),
      F(k("zf"), "Zero (sound) section from", "num", { unit: "m", req: true, show: () => same() && v("cal") === "yes", group: "New calibration values" }),
      F(k("zt"), "Zero (sound) section to", "num", { unit: "m", req: true, show: () => same() && v("cal") === "yes", group: "New calibration values" }),
      F(k("thr"), "LF threshold set", "num", { unit: "mV", req: true, show: () => same() && v("cal") === "yes", group: "New calibration values" }),
      // R8 (owner 30-Nov-2026): the first extra section asks section 1's name and pass A direction, now (after this section's own questions)
      ...(n === 2 ? [
        F("rs1_name", "Section 1 of the rope was", "radio", { opts: K.SEC_NAMES, labels: K.SEC_NAME_LABELS, req: true, group: "Section 1 – asked now the rope has a second section" }),
        F("rs1_name_o", "Section 1 name (other)", "text", { req: true, show: () => rec.rs1_name === K.OTHER, hint: OTHER_HINT, group: "Section 1 – asked now the rope has a second section" }),
        F("rs1_dir", "Section 1: pass A ran", "radio", { opts: () => dirs1()[0], labels: () => dirs1()[1], req: true, show: () => !!rec.rs1_how, group: "Section 1 – asked now the rope has a second section",
          hint: () => `section 1 was recorded: ${rec.rs1_how === K.OTHER ? rec.rs1_how_o || "other" : rec.rs1_how || "–"} · pass B is set to the opposite way` }),
      ] : []),
    ],
    top: () => (rec.mode ? `<div class="calc"><b>Same rope: ${esc(ropeLine(rec))}</b><small>Job and rope data carried over (test date ${esc(rec.date || "–")}). Only this section's facts are asked.</small>${cardSrc(K.SEC_SRC) ? `<i class="src">${esc(cardSrc(K.SEC_SRC))}</i>` : ""}</div>` : "")
      + (K.passB(v("dir")) ? `<div class="calc"><b>Pass A ${esc(v("dir"))} · pass B ${esc(K.passB(v("dir")))}</b><small>Pass B is the opposite way – set automatically.</small></div>` : "")
      + (same() && v("cal") === "no" ? `<div class="calc"><b>Calibration carried from section 1</b><small>${esc(carriedCal())} – same head, not redone.</small></div>` : "")
      + (!same() ? `<div class="calc"><b>A different head for this section</b><small>The next screens ask which head and its full calibration (C1–C6), as for head 1.</small></div>` : ""),
    custom: () => (!rec.mode && n === K.secCount(rec) ? `<p><button type="button" class="wide" data-secrm="${n}">Remove section ${n} (added by mistake)</button></p>` : "") },
  ...(v("headsame") === "no" ? headScreens(`s${n}`).filter((s) => !s.show || s.show()) : []),
  condScreen(n), photoScreen(n)];
}
// RR-b (1.10.0): optional scan numbers per section - Kuzo can match the section to its scan files by number.
// Q-R6 (owner 30-Nov-2026): pass A and pass B, then "Add pass" for pass C, D and so on.
const scanFields = (n) => { const c = K.scanCount(rec, n), G = "Scan numbers on the unit (optional)", L = K.SCAN_PASSES;
  return [...L.slice(0, c).split("").map((x, i) => F(K.scanKey(n, x), `Scan number – pass ${x}`, "text", { hint: i === 0 ? K.SCAN_HINT : "", group: G })),
    F(K.secKey(n, "scans"), "", "act", { group: G, html: () => `${c < L.length ? `<button type="button" class="wide" data-scanadd="${n}">+ Add pass ${L[c]}</button>` : ""}${c > 2 && !String(rec[K.scanKey(n, L[c - 1])] ?? "").trim() ? `<button type="button" class="wide" data-scanrm="${n}">Remove pass ${L[c - 1]} (empty)</button>` : ""}` })]; };
$("#fields").addEventListener("click", (e) => {
  const a = e.target.closest("[data-scanadd]"), r = e.target.closest("[data-scanrm]"); if (!a && !r) return;
  const n = +(a || r).dataset[a ? "scanadd" : "scanrm"], c = K.scanCount(rec, n);
  if (r && String(rec[K.scanKey(n, K.SCAN_PASSES[c - 1])] ?? "").trim()) return;
  if (r) delete rec[K.scanKey(n, K.SCAN_PASSES[c - 1])];
  rec[K.secKey(n, "scans")] = String(a ? c + 1 : c - 1); draw();
  if (a) goField(K.scanKey(n, K.SCAN_PASSES[c]));
});
// 1.10.0 site photos (owner's ruling 30-Nov-2026): the standard photos for this section, then any number more
function photoScreen(n) {
  const many = K.secCount(rec) > 1;
  return { id: `photos${n}`, group: n === 1 && !many ? "Recording" : "Rope section", step: many ? `S${n}` : "", chip: many ? `S${n} Photos` : "Photos", title: many ? `${K.secTitle(rec, n)} · photos` : "Photos",
    accept: () => `The standard photos, then any more you want – each with its position along the rope (m from the datum) and a short note. None is required.|${K.PHOTO_SRC}`,
    fields: [], custom: () => photoListHTML(n) };
}
function condScreen(n) {
  const many = K.secCount(rec) > 1;
  return { id: `cond${n}`, group: n === 1 && !many ? "Recording" : "Rope section", step: many ? `S${n}` : "", chip: many ? `S${n} Condition` : "Condition", title: many ? `${K.secTitle(rec, n)} · condition at a position` : "Condition at a position",
    accept: () => `At each position looked at: distance from the datum, corrosion, visible broken wires, diameter (two readings at 90°) and a photo with a caption. Add none if nothing was looked at.|PRO-AIC-0608 §8 visual check, B2; ${K.SEC_SRC}`,
    fields: [], custom: () => condListHTML(n) + (K.canAddSection(rec) && n === K.secCount(rec)
      ? `<div class="sec"><h3>Recorded in more than one set-up?</h3><p class="note">Only when this rope was recorded in another set-up as well (e.g. near winch, then the remaining boom), each with its own pass A and pass B. A different rope is a new record.</p><button type="button" class="wide" data-secadd="1">+ Add a section of this rope</button></div>` : "") };
}
const FINISH = () => ({ id: "finish", group: "Save", chip: "Save", title: rec && rec.mode ? `Save section ${rec.mode} with this rope` : "Problems, sign-off and save", finish: true, accept: () => "Every red problem fixed or given a reason; reasons and overrides are saved in the CSV with the time.|Rope Record",
  fields: rec && rec.mode ? [] : [F("notes", "Notes / remarks", "textarea", { hint: "site sheet Remarks – also where the class differs from the certificate, say why" })] });
// 1.11.0 A3: the Scan files screen at the end of the record (before Save), also when a section is added
const SCANFILES = () => ({ id: "scanfiles", group: "Scan files", chip: "Scan files", title: "Scan files – one per section and pass",
  accept: () => `Attach each scan (SLB) file to its section and pass – from Files, e.g. straight off the basic unit. Save and Share give the files beside the Kuzo file and the CSV, and the Kuzo file lists which file is which.|${K.SCAN_FILES_SRC}`,
  fields: [], custom: () => scanFilesHTML() });
const SCREENS = (r) => r.mode ? [...sectionScreens(r.mode), ...(K.secCount(r) ? [SCANFILES()] : []), FINISH()] : [
  { id: "job", group: "Job", title: "Job", accept: () => "Rope and extent confirmed with the client's representative.|PRO-AIC-0608 A1",
    fields: [
      F("type", "Job type", "radio", { opts: ["site", "reference"], labels: ["Site rope", "Reference rope"], req: true }),
      F("ref", "Reference rope number", "text", { req: true, show: () => isRef(rec), hint: "e.g. AIC-RR-48-01" }),
      F("jobno", "Job order No.", "text", { req: () => !isRef(rec) }),
      F("client", "Client", "text"),
      F("position", "Crane / rope position", "text", { req: () => !isRef(rec) }),
      // 1.10.0 (owner 30-Nov-2026): the record may be filled in later at the office - the time on site is set here
      F("insp_at", K.INSP_LABEL, "datetime", { req: () => rec.inspDefault != null, hint: () => (rec.inspDefault != null ? "" : "not asked when this record was made – optional") }),
      // owner's answer Q4: today by default (editable when filled later from a paper checklist); the job order's date shown beside it
      F("date", "Test date", "date", { req: true, hint: () => (rec.jo_date ? `job order date: ${rec.jo_date} – the test date is the day on site` : "follows the date of inspection on site – change it only if it differs") }),
      F("engineer", "Engineer (MRT Level II)", "text", { req: true, hint: "filled in: last used on this phone" }),
      F("location", "Location", "text"),
      F("length", "Installed rope length (when known)", "num", { unit: "m", hint: "from the client – Kuzo checks the odometer length against it (C6); blank if not known" }),
    ],
    // 1.11.0 A2: read the job order (photo / PDF) - each value with its source line and Accept, as Read from photo
    top: () => (isRef(rec) ? "" : `<div class="ocrcard"><button type="button" class="p wide" data-jobread="1">📄 Read the job order (photo / PDF)</button><small>Reads the job order No., client, location, crane / rope position, date and engineer on the phone, offline; you accept or change each value.</small></div>`) },
  { id: "rope", group: "Rope", title: "Rope data", accept: () => "Nominal and measured diameter from the certificate; two caliper readings at 90° to each other at the widest point; A and δmax with their source, or the RCN.|Owner's ruling D2 (24-Nov-2026); PRO-AIC-0608 B2, A3",
    fields: [
      F("dnom", "Nominal diameter d (certificate)", "num", { unit: "mm", req: true }),
      F("d_cert", "Measured diameter on the certificate", "num", { unit: "mm", hint: "the as-made diameter; blank if the certificate gives none" }),
      F("d_ref", K.DREF_LABEL, "num", { unit: "mm", hint: "optional – blank if not known; the change is then worked from the certificate's measured diameter (as-made, not d_ref)" }),
      F("da", "Reading 1 at the widest point", "num", { unit: "mm", req: true, group: "Caliper readings" }),
      F("db", "Reading 2 at 90° to reading 1", "num", { unit: "mm", req: true, group: "Caliper readings" }),
      F("ckey", "Construction (list)", "select", { opts: () => [...K.CONSTRUCTIONS.map((e) => ({ value: e.key, label: `${e.key} – class ${e.cls}` })), K.CONSTR_OTHER], hint: "pick it, or \"Other\" and type the certificate's words" }),
      F("construction", "Construction (as on the certificate)", "text", { req: true, hint: () => { const pc = K.parseConstruction(rec.construction); return pc && pc.note ? pc.note : "e.g. 6x36 IWRC, 35(W)x7"; } }),
      F("csrc", "Construction from", "radio", { opts: K.CONSTR_SOURCES, req: true }),
      F("annexh", "ISO 4309 Annex H construction (for the RCN)", "select", { opts: [...K.ANNEX_H_CHOICES, K.ANNEX_OTHER], req: true }),
      F("ropetype", "Rope type", "select", { opts: K.ROPE_TYPES, req: true, show: () => rec.annexh === K.ANNEX_OTHER }),
      F("seale", "Seale outer strands, 19 wires or fewer?", "radio", { ...YN, show: () => rec.annexh === K.ANNEX_OTHER && !!rec.ropetype }),
      F("outer", "Number of outer strands", "int", { req: () => rec.annexh === K.ANNEX_OTHER }),
      F("wires", "Load-bearing wires per outer strand", "int", { hint: "fillers left out", req: () => rec.annexh === K.ANNEX_OTHER }),
      F("core", "Core", "select", { opts: K.CORES, req: true }),
      F("lay", "Lay", "radio", { opts: K.LAYS, req: true }),
      F("runs", "How the rope runs", "radio", { opts: K.RUNS, req: true }),
      F("spool_from", "Spooling length from", "num", { unit: "m", show: () => rec.runs === K.RUNS[1] }),
      F("spool_to", "Spooling length to", "num", { unit: "m", show: () => rec.runs === K.RUNS[1] }),
      F("madeto", "Rope made to (from the certificate)", "select", { opts: K.MADE_TO, hint: "the rope's own standard – decides whether an ISO 2408 factor may be used for A" }),
      F("asrc", "Source of A", "select", { opts: () => { const d = K.num(rec.dnom); return (d != null && (d < 2 || d > 60)) || !K.isoAllowed(rec.madeto) ? K.A_SOURCES.filter((x) => x !== K.A_ISO) : K.A_SOURCES; },
        hint: () => `In this order: rope certificate, maker's data, written confirmation; leave blank when A is not known.${!K.isoAllowed(rec.madeto) ? ` Made to ${rec.madeto}: no ISO 2408 factor – with none of these, A is not known and broken wires are judged on (b) (${K.RULING_D1}).` : ""}${K.num(rec.dnom) > 60 ? " Over 60 mm: no ISO 2408 factor (2–60 mm only); Intron k gives an estimate for the air value only (A3)." : ""}` }),
      F("a", "Metallic area A", "num", { unit: "mm²", req: () => K.A_TYPED.includes(rec.asrc), show: () => K.A_TYPED.includes(rec.asrc),
        hint: () => rec.asrc === K.A_MAKER ? `${K.ESTIMATED} – maker's data, not the rope certificate${rec.a_ref ? ": " + rec.a_ref : ""}` : "" }),
      F("isoclass", "ISO 2408 class (for the C and K factors)", "select", { opts: [...K.ISO_CLASS_OPTS, K.ISO_NONE], req: () => rec.asrc === K.A_ISO,
        hint: "needed when A is calculated, and for the ISO 2408 breaking force" }),
      F("maker", "Rope maker", "text", { hint: "optional – site sheet \"Rope maker\"" }),
      // 1.11.0 (review fix 7): the certificate's number and the rope length it states
      F("cert_no", "Certificate No.", "text", { hint: "optional – the rope certificate's number" }),
      F("cert_len", "Rope length on the certificate", "num", { unit: "m", hint: "optional – the length the certificate states (not the installed length on the Job screen)" }),
      F("part_no", "Part No. (certificate / tag)", "text", { hint: "optional" }),
      F("reel_no", "Reel No.", "text", { hint: "optional" }),
      F("bf", "Breaking force – rope certificate", "num", { unit: "kN", hint: "optional – every figure is labelled by its source", group: "Breaking force (optional)", tag: () => (K.num(rec.bf) ? K.bfNoIsoNote(rec) : "") }),
      F("bf_maker", "Breaking force – maker's data / manual", "num", { unit: "kN", hint: () => rec.bf_maker_ref ? `from ${rec.bf_maker_ref}` : "", group: "Breaking force (optional)", tag: () => (K.num(rec.bf_maker) ? K.bfNoIsoNote(rec) : "") }),
      F("grade", "Rope grade", "num", { unit: "N/mm²", hint: "for the ISO 2408 figure, e.g. 1960, 2160", group: "Breaking force (optional)" }),
      F("bf_used", "Figure used (engineer confirms)", "radio", { opts: () => K.bfFigures(rec).figs.map((f) => f.source), labels: () => K.bfFigures(rec).figs.map((f) => `${f.estimated ? K.ESTIMATED + " – " : ""}${f.source} – ${K.r1(f.kN, 1)} kN`),
        show: () => K.bfFigures(rec).figs.length > 0, group: "Breaking force (optional)" }),
      F("dmaxsrc", "Largest wire δmax – source", "select", { opts: K.DMAX_SOURCES, req: true }),
      F("dmax", "Largest wire δmax", "num", { unit: "mm", req: () => rec.dmaxsrc && rec.dmaxsrc !== K.DMAX_SOURCES[2], show: () => rec.dmaxsrc && rec.dmaxsrc !== K.DMAX_SOURCES[2] }),
      F("dmax_est", `Show ${K.DMAX_EST_LABEL}?`, "radio", { opts: ["yes", ""], labels: ["Yes – information only", "No"], hint: "optional; never sets the LF limit" }),
    ],
    top: () => `<div class="ocrcard"><button type="button" class="p wide" data-ocr="1">📷 Read from photo – certificate or tag</button><small>Reads diameter, construction, grade, certificate number, maker, length, breaking force, part / reel No. – from a photo or the PDF, on the phone, offline; you accept or change each value.</small></div>`,
    bottom: () => { const c = K.compute(rec), b = c.bf, dd = c.dia;
      return (c.D ? `<div class="calc"><b>Measured diameter ${K.r1(c.D, 2)} mm</b><small>mean of ${c.da} and ${c.db} mm at the widest point – selects the head and liners</small><i class="src">PRO-AIC-0608 C2; owner's ruling D2</i></div>` : "")
        + (dd ? `<div class="calc${dd.amber ? " amberbox" : ""}"><b>Diameter change: ${dd.base && dd.pct != null ? `${dd.kind === "increase" ? "+" : dd.kind === "decrease" ? "−" : ""}${K.r1(dd.pct, dd.kind === "decrease" ? 2 : 1)} % on the ${esc(dd.base.label)} ${dd.base.v} mm${dd.amber ? " – check (advice only)" : ""}` : "no d_ref or as-made diameter"}</b><small>${esc([dd.text, dd.nomText].filter(Boolean).join(" · "))}</small><i class="src">${esc(dd.src)}</i></div>` : "")
        + pairHTML(c)
        + (b ? `<div class="calc"><b>Breaking-force check: ${b.ok ? `certificate ${K.r1(b.bf, 1)} kN vs Fmin ${K.r1(b.Fmin, 1)} kN` : "no check"}</b><small>${esc(b.ok ? `${b.amber ? "⚠ " + b.amber.text + " " : ""}${b.full} Advice only – nothing is changed.` : b.why)}</small><i class="src">${esc(K.BF_SRC)}</i></div>` : "")
        + (c.dEst ? `<div class="calc est"><b>${esc(K.DMAX_EST_LABEL)}: ${c.dEst.value != null ? `${c.dEst.value.toFixed(2)} mm – estimated` : "not given"}</b><small>${esc(c.dEst.value != null ? c.dEst.text : c.dEst.why)}</small>${c.dEst.src ? `<i class="src">${esc(c.dEst.src)}</i>` : ""}</div>` : ""); } },
  { id: "results", group: "Results", chip: "Filled in", title: "Filled in for this rope", accept: () => "Check the working. An automatic value can be changed only with a reason, saved with the time.|Rope Record", results: true, fields: [] },
  ...headScreens(1).filter((s) => !s.show || s.show()),
  ...(r.h2on === "yes" ? headScreens(2).filter((s) => !s.show || s.show()) : []),
  ...(isRef(r) ? [{ id: "sections", group: "Sections", title: "Reference rope sections", accept: () => "Every distance from the datum in one direction; no minus signs.|PRO-AIC-0608 §5.3, D1",
    fields: [F("datum", "Datum ('0') is at", "text", { req: true }),
      ...K.SECTIONS.flatMap((s) => [F(`${s}_from`, "From", "num", { unit: "m", req: s === "A", group: `Section ${s}` }), F(`${s}_to`, "To", "num", { unit: "m", req: s === "A", group: `Section ${s}` }),
        F(`${s}_w`, "Wires cut", "int", { req: s === "A", group: `Section ${s}` }), F(`${s}_gap`, "Gap", "num", { unit: "mm", group: `Section ${s}` })])] }] : []),
  ...Array.from({ length: K.secCount(r) }, (_, k) => sectionScreens(k + 1)).flat(),
  ...(K.secCount(r) ? [SCANFILES()] : []),
  FINISH(),
];

// ---------------- state ----------------
let rec = null, screens = [], cur = 0, records = [];
const popped = new Set();
const load = (k, d) => { try { const x = JSON.parse(localStorage.getItem(k) || "null"); return x ?? d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const saveDraft = () => { if (rec) keep(DRAFT, { rec, cur }); };
const shown = (f) => !f.show || f.show();
const required = (f) => shown(f) && (typeof f.req === "function" ? f.req() : !!f.req);
const missingF = (s) => s.fields.filter((f) => required(f) && String(rec[f.id] ?? "").trim() === "");
const missing = (s) => missingF(s).map((f) => (typeof f.label === "function" ? f.label() : f.label));
// RR-a: "Still needed" - each box on its own line, a link that scrolls to it and puts the cursor in it
function goField(id) {
  const el = document.getElementById(id) || document.querySelector(`#fields [name="${id}"]`), box = document.querySelector(`#fields [data-f="${id}"]`);
  if (box) box.scrollIntoView({ block: "center" }); if (el) { try { el.focus({ preventScroll: true }); } catch { el.focus(); } }
}
const probs = () => K.checks(rec);
const openRed = (s, list = probs()) => K.unresolved(list, rec).filter((x) => x.screen === s.id);
const stepDone = (i) => missing(screens[i]).length === 0 && openRed(screens[i]).length === 0;

// ---------------- drawing ----------------
function input(f) {
  const v = rec[f.id] ?? "";
  const unit = f.unit ? `<span class="unit">${esc(f.unit)}</span>` : "";
  const ht = typeof f.hint === "function" ? f.hint() : f.hint;
  const tg = typeof f.tag === "function" ? f.tag() : f.tag;   // 1.8.1: an information tag shown beside the box (never red)
  const hint = (ht ? `<small>${esc(ht)}</small>` : "") + (tg ? `<p class="infotag">ℹ ${esc(tg)}</p>` : "");
  const star = required(f) ? ' <i class="req">required</i>' : "";
  // 1.10.0 (UI check): every filled value says where it came from
  const fsrc = rec.autoSrc && rec.autoSrc[f.id];
  const filled = rec.auto && rec.auto[f.id] != null && String(rec[f.id] ?? "") === rec.auto[f.id] ? ` <i class="filled">filled in${fsrc ? " – from " + esc(fsrc) : ""}</i>`
    : rec.fromPhoto && rec.fromPhoto[f.id] && String(rec[f.id] ?? "") === String(rec.fromPhoto[f.id].value) ? ` <i class="filled">${esc(K.fromDocText(rec.fromPhoto[f.id]))}</i>`
    : f.id === "insp_at" && rec.inspDefault != null && String(v) === rec.inspDefault ? ' <i class="filled">filled in – from the time this record was started; change it if the inspection was at another time</i>'
    : rec.carried && rec.carried[f.id] != null && String(rec[f.id] ?? "") === rec.carried[f.id] ? ' <i class="filled">from the set-up calculator</i>'
    : rec.changes && rec.changes[f.id] ? ' <i class="filled chg">changed – recorded</i>' : "";
  const opts = typeof f.opts === "function" ? f.opts() : f.opts, labels = typeof f.labels === "function" ? f.labels() : f.labels;
  if (f.kind === "radio") return `<fieldset class="radio fw" data-f="${f.id}"><legend>${esc(typeof f.label === "function" ? f.label() : f.label)}${star}${filled}</legend>${hint}${opts.map((o, k) =>
    `<label class="opt"><input type="radio" name="${f.id}" value="${esc(o)}" ${v === o ? "checked" : ""}><span>${esc(labels ? labels[k] : o)}</span></label>`).join("")}</fieldset>`;
  const lab = `<span class="lab">${esc(typeof f.label === "function" ? f.label() : f.label)}${star}${filled}</span>${hint}`;
  const ov = (o) => (typeof o === "object" ? o.value : o), ol = (o) => (typeof o === "object" ? o.label : o);
  if (f.kind === "select") return `<label class="f fw" data-f="${f.id}">${lab}<select id="${f.id}"><option value="">– choose –</option>${opts.map((o) => `<option value="${esc(ov(o))}" ${v === ov(o) ? "selected" : ""}>${esc(ol(o))}</option>`).join("")}</select></label>`;
  if (f.kind === "act") return `<div class="fw act" data-f="${f.id}">${f.html()}</div>`;     // 1.10.0: buttons in the list (Add pass)
  if (f.kind === "textarea") return `<label class="f fw" data-f="${f.id}">${lab}<textarea id="${f.id}" rows="4">${esc(v)}</textarea></label>`;
  const attrs = { num: 'type="text" inputmode="decimal" autocomplete="off"', snum: 'type="text" inputmode="decimal" autocomplete="off"', int: 'type="text" inputmode="numeric" autocomplete="off"', date: 'type="date"', time: 'type="time"', datetime: 'type="datetime-local"', text: 'type="text" autocomplete="off"' }[f.kind];
  const dl = f.list ? (typeof f.list === "function" ? f.list() : f.list) : null;     // 1.9.0: offered values (typed before on this phone)
  // 1.10.0: register choices as big buttons (gloves) - tap the one on the plate
  const pk = f.picks ? f.picks() : [];
  const picks = pk.length ? `<span class="picks"><small>Tap the one on the plate:</small>${pk.map((o) => `<button type="button" class="pick${String(v) === o ? " on" : ""}" data-pick="${f.id}" data-v="${esc(o)}">${esc(o)}</button>`).join("")}</span>` : "";
  return `<label class="f fw" data-f="${f.id}">${lab}${picks}<span class="in">${f.kind === "snum" ? `<button type="button" class="neg" data-neg="${f.id}" aria-label="plus or minus">±</button>` : ""}<input id="${f.id}" ${attrs} value="${esc(v)}"${dl ? ` list="dl-${f.id}"` : ""}>${unit}</span>${dl ? `<datalist id="dl-${f.id}">${dl.map((o) => `<option value="${esc(o)}"></option>`).join("")}</datalist>` : ""}</label>`;
}
// RR-a (1.10.0): the owner's rulings and dates stay in About and the CSV, not on the engineer's cards
const topSplit = (t) => { const out = []; let d = 0, cur = ""; for (const ch of t) { if (ch === "(") d++; if (ch === ")") d = Math.max(0, d - 1); if (ch === ";" && !d) { out.push(cur); cur = ""; } else cur += ch; } out.push(cur); return out.map((x) => x.trim()).filter(Boolean); };
const cardSrc = (t) => topSplit(String(t || "")).filter((x) => !/^(owner's|owner)\b/i.test(x)).map((x) => x.replace(/\s*\((?:owner's|owner)\b[^)]*\)/gi, "")).join("; ").trim();
const cardText = (t) => String(t || "").replace(/\s*\((?:owner's|owner)\b[^)]*\)/gi, "");
const srcLine = (t) => { const [a, b] = t.split("|"), src = cardSrc(b); return `<p class="accept">${cardText(a)}</p>${src ? `<i class="src">${esc(src)}</i>` : ""}`; };

// 1.8.0 item 2: (a) MRT Table C.1 and (b) visible broken wires Table 3 / 4, side by side, never merged.
function pairHTML(c) {
  const m = c.mrt, v = c.vis;
  const a = `<div class="calc pbox${m.ok ? "" : " none"}"><b>${esc(K.MRT_LABEL)}</b><b class="big2">${m.ok ? `${m.l6} / ${m.l30}` : "not given"}</b>${m.ok ? `<small class="clab">over 6d / over 30d${m.estimated ? ` – ${K.ESTIMATED}` : ""}</small>` : ""}<small>${esc(m.ok ? m.working : m.why)}</small><i class="src">${esc(m.src)}</i></div>`;
  const b = `<div class="calc pbox${v.ok ? "" : " none"}"><b>${esc(K.VIS_LABEL)}</b>${v.ok ? `<small class="clab">${esc(K.VIS_SHEAVE)}</small>${v.sheave.map((x) => `<b class="big2">${x.lay ? esc(x.lay) + ": " : ""}${x.l6} / ${x.l30}</b>`).join("")}<small class="clab">${esc(K.VIS_DRUM)}</small><b class="big2">${v.drum.l6} / ${v.drum.l30}</b><small>over 6d / over 30d. RCN ${esc(v.rcnText)} (Table ${v.table}).${v.layNote ? " " + esc(v.layNote) + "." : ""}</small>` : `<b class="big2">not given</b><small>${esc(v.why)}</small>`}<p class="cnote">${esc(K.VIS_NOTE)}</p><i class="src">${esc(v.src)}</i></div>`;
  return `<div class="pair">${a}${b}</div>`;
}

function resultsHTML(c) {
  const ovBtn = { "LF limit 6d / 30d": "lf" };
  return pairHTML(c) + (c.bfNote ? `<p class="infotag">ℹ ${esc(c.bfNote)}</p>` : "") + `<table class="work">${c.working.map(([a, b, w, src]) => `<tr><th>${esc(a)}</th><td><b>${esc(b)}</b>${w ? `<small>${esc(w)}</small>` : ""}<i class="src">${esc(src)}</i>
    ${ovBtn[a] === "lf" && c.lf.ok ? `<button type="button" class="ovr" data-ovr="lf6">Change 6d</button> <button type="button" class="ovr" data-ovr="lf30">Change 30d</button>` : ""}</td></tr>`).join("")}</table>`;
}

function problemList(list, withButtons) {
  if (!list.length) return "";
  return `<ul class="checks">${list.map((x) => { const rs = K.reasonOf(rec, x.id);
    return `<li class="${x.level}${rs ? " reasoned" : ""}"><b>${x.level === "red" ? (rs ? "Red – reason given" : "Red – must fix") : "Amber"}:</b> ${esc(x.text)}<span class="want">${esc(x.want)}</span><i class="src">${esc(x.src)}</i>
      ${rs ? `<span class="rsn">Reason (${esc(rs.time)}): ${esc(rs.text)}</span>` : ""}
      ${withButtons ? `<span class="row">${screens[cur] && x.screen !== screens[cur].id ? `<button type="button" data-go-s="${esc(x.screen)}">Go to it</button>` : ""}${x.level === "red" ? `<button type="button" data-reason="${esc(x.id)}">${rs ? "Change reason" : "Give reason"}</button>` : ""}</span>` : ""}</li>`; }).join("")}</ul>`;
}

function drawProbs(list) {
  const open = list.filter((x) => !(x.level === "red" && K.reasonOf(rec, x.id)));
  const red = open.filter((x) => x.level === "red").length, amb = open.filter((x) => x.level === "amber").length;
  $("#probs").hidden = !open.length;
  $("#probs").className = red ? "probs red" : "probs amber";
  $("#probs").innerHTML = open.length ? `<details><summary>${red ? `${red} red` : ""}${red && amb ? " · " : ""}${amb ? `${amb} amber` : ""} open problem${open.length > 1 ? "s" : ""} – tap to see</summary>${open.map((x) =>
    `<button type="button" class="pi ${x.level}" data-go-s="${esc(x.screen)}">${esc(x.text)}</button>`).join("")}</details>` : "";
}

function highlight(list) {
  document.querySelectorAll("#fields .fw").forEach((el) => el.classList.remove("p-red", "p-amber", "p-ok"));
  for (const x of list) {
    if (!x.field) continue;
    const el = document.querySelector(`#fields [data-f="${x.field}"]`); if (!el) continue;
    el.classList.add(x.level === "red" && !K.reasonOf(rec, x.id) ? "p-red" : x.level === "red" ? "p-ok" : "p-amber");
  }
}

function drawLive() {
  const s = screens[cur], c = K.compute(rec), all = K.checks(rec, c);
  $("#top").innerHTML = s.top ? s.top() : "";
  $("#bottom").innerHTML = s.bottom ? s.bottom() : "";
  $("#accept").innerHTML = s.accept ? srcLine(s.accept()) : "";
  let html = "";
  if (s.results) html += resultsHTML(c);
  if (s.finish) {
    const open = K.unresolved(all, rec);
    html += all.length ? `<h3>${all.filter((x) => x.level === "red").length} red, ${all.filter((x) => x.level === "amber").length} amber</h3>${problemList(all, true)}` : `<p class="okbox">No problems found.</p>`;
    if (open.length) html += `<p class="stop">${open.length} red problem(s) still need fixing or a reason before saving.</p>`;
  } else html += problemList(all.filter((x) => x.screen === s.id), true);
  const miss = s.finish ? [] : missingF(s);
  if (miss.length) html += `<div class="needbox"><h3>Still needed on this screen</h3>${miss.map((f) => `<button type="button" class="needi" data-need="${esc(f.id)}">${esc(typeof f.label === "function" ? f.label() : f.label)} ›</button>`).join("")}</div>`;
  $("#live").innerHTML = html;
  drawProbs(all); highlight(all.filter((x) => x.screen === s.id)); drawBar(all);
}

function drawBar(all = probs()) {
  const s = screens[cur], miss = missing(s), red = openRed(s, all);
  $("#back").disabled = cur === 0;
  if (s.finish) {
    $("#next").hidden = true; $("#save").hidden = false; $("#share").hidden = false;
    const notDone = screens.findIndex((_, i) => i !== cur && !stepDone(i));
    $("#need").textContent = notDone >= 0 ? `Not finished: ${cardText(screens[notDone].title)}` : K.unresolved(all, rec).length ? `${K.unresolved(all, rec).length} red problem(s) need a fix or a reason` : "";
  } else {
    $("#next").hidden = false; $("#save").hidden = true; $("#share").hidden = true;
    $("#next").disabled = miss.length > 0 || red.length > 0;
    $("#need").innerHTML = miss.length ? `<button type="button" class="needgo" data-need="${esc(missingF(s)[0].id)}">Still needed: ${miss.length === 1 ? esc(miss[0]) : `${miss.length} boxes – first: ${esc(miss[0])}`} ›</button>` : red.length ? "Fix the red problem or give a reason to continue" : "";
  }
}

function drawSteps() {
  const reach = rec.reach ?? 0;
  $("#steps").innerHTML = screens.map((s, i) => `<button type="button" class="chip ${i === cur ? "on" : ""} ${i < reach ? "done" : ""}" data-go="${i}" ${i > reach && i !== cur ? "disabled" : ""}${i === cur ? ' aria-current="step"' : ""}>${esc(s.chip || (s.step ? s.step + " " : "") + (s.short || s.title.replace(/^Head \d · /, "")))}</button>`).join("");
  const on = $("#steps .on"); if (on) on.scrollIntoView({ block: "nearest", inline: "center" });
}

// Filled in from an earlier answer (1.7.0 rule 1): set when the box is empty or still holds the earlier filled-in value;
// a value the engineer typed is never overwritten. rec.auto keeps the filled-in values, rec.changes the engineer's changes.
function applyAuto() {
  rec.auto = rec.auto || {}; rec.changes = rec.changes || {}; rec.autoSrc = rec.autoSrc || {};
  const av = K.autoValues(rec);
  // 1.10.0: a value filled from an earlier answer that no longer gives it (e.g. the head model changed) is taken away
  // again - only when it is still exactly the filled-in value (never a value the engineer typed)
  for (const f of Object.keys(rec.autoSrc)) if (!(f in av)) { if (rec.auto[f] != null && String(rec[f] ?? "") === rec.auto[f]) rec[f] = ""; delete rec.auto[f]; delete rec.autoSrc[f]; delete rec.changes[f]; }
  for (const [f, { value, src }] of Object.entries(av)) {
    rec.autoSrc[f] = src;
    const cur = String(rec[f] ?? "").trim(), prev = rec.auto[f];
    if (cur === "" || (prev != null && cur === prev)) { rec[f] = value; rec.auto[f] = value; }
    else if (prev != null) rec.auto[f] = value;            // typed by the engineer earlier: kept; a value typed before 1.7.0 is not marked
    if (rec.changes[f] && String(rec[f]) === value) delete rec.changes[f];
  }
}
// an edit to a filled-in box: recorded with the time (amber line in the record, the CSV and the Kuzo log)
function noteChange(f) {
  if (!rec.auto || rec.auto[f] == null) return;
  const v = String(rec[f] ?? "").trim();
  rec.changes = rec.changes || {};
  if (v === rec.auto[f]) delete rec.changes[f];
  else rec.changes[f] = { from: rec.auto[f], to: v, time: stamp() };
}
function draw() {
  applyAuto();
  screens = SCREENS(rec);
  if (cur >= screens.length) cur = screens.length - 1;
  const s = screens[cur];
  $("#calc").hidden = true; $("#home").hidden = true; $("#about").hidden = true; $("#form").hidden = false; $("#bar").hidden = false;
  $("#where").textContent = `${s.group}${s.step ? " · " + s.step : ""}`;     // 1.11.0 F10: no step total (it changed as screens appeared)
  $("#title").textContent = s.title;
  if (s.id.endsWith("-c4") && !rec[s.id.replace(/-c4$/, "") + "_cal_time"]) { const d = new Date(); rec[s.id.replace(/-c4$/, "") + "_cal_time"] = `${p2(d.getHours())}:${p2(d.getMinutes())}`; }
  let html = "", g = null;
  for (const f of s.fields.filter(shown)) {
    if (f.group && f.group !== g) { if (g) html += "</div>"; html += `<div class="sec"><h3>${esc(f.group)}</h3>`; g = f.group; }
    if (!f.group && g) { html += "</div>"; g = null; }
    html += input(f);
  }
  if (g) html += "</div>";
  if (s.custom) html += s.custom();
  $("#fields").innerHTML = html;
  if (!$("#msg").hidden && msgOn && msgOn !== s.id) { $("#msg").hidden = true; msgOn = null; }     // 1.11.0 F4
  document.querySelectorAll(".nextrow").forEach((x) => x.remove()); if ($("#msg").hidden) $("#save").textContent = "Save record";
  drawSteps(); drawLive(); saveDraft();
}

// ---------------- pop-ups ----------------
function modal(html, onReady) {
  $("#modal").innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
  $("#modal").hidden = false; document.body.classList.add("noscroll");
  if (onReady) onReady($("#modal .sheet"));
}
function closeModal() { $("#modal").hidden = true; $("#modal").innerHTML = ""; document.body.classList.remove("noscroll"); }

function popProblems(list) {
  const x = list[0], more = list.length - 1, red = x.level === "red";
  modal(`<h2 class="${red ? "t-red" : "t-amber"}">${red ? "Must fix" : "Warning"}</h2><p class="what">${esc(x.text)}</p><p class="want"><b>Correct:</b> ${esc(x.want)}</p><p class="src">${esc(x.src)}</p>
    ${red ? `<label class="f">Or the reason it stands (saved with the time)<textarea id="m-reason" rows="3"></textarea></label>` : ""}
    <div class="row">${red ? `<button type="button" class="p" id="m-fix">Fix it</button><button type="button" id="m-save" disabled>Save reason</button>` : `<button type="button" class="p" id="m-ok">OK, continue</button>`}</div>${more ? `<p class="note">${more} more problem(s) follow.</p>` : ""}`,
    (el) => {
      const next = () => { closeModal(); if (more) popProblems(list.slice(1)); };
      if (red) {
        el.querySelector("#m-reason").addEventListener("input", (e) => { el.querySelector("#m-save").disabled = !e.target.value.trim(); });
        el.querySelector("#m-fix").addEventListener("click", () => { closeModal(); const f = document.getElementById(x.field) || document.querySelector(`[name="${x.field}"]`); if (f) f.focus(); });
        el.querySelector("#m-save").addEventListener("click", () => { setReason(x.id, el.querySelector("#m-reason").value); next(); });
      } else el.querySelector("#m-ok").addEventListener("click", next);
    });
}
function setReason(id, text) { rec.reasons = rec.reasons || {}; if (text.trim()) rec.reasons[id] = { text: text.trim(), time: stamp() }; else delete rec.reasons[id]; saveDraft(); drawLive(); drawSteps(); }
function liveCheck(fieldId) {
  if (!$("#modal").hidden) return;
  const mine = probs().filter((x) => x.field === fieldId && !(x.level === "red" && K.reasonOf(rec, x.id)));
  const fresh = mine.filter((x) => !popped.has(x.id + "|" + x.text));
  fresh.forEach((x) => popped.add(x.id + "|" + x.text));
  if (fresh.length) popProblems(fresh.sort((a, b) => (a.level === "red" ? 0 : 1) - (b.level === "red" ? 0 : 1)));
}
function reasonDialog(id) {
  const x = probs().find((y) => y.id === id); if (!x) return;
  const rs = K.reasonOf(rec, id);
  modal(`<h2 class="t-red">Reason it stands</h2><p class="what">${esc(x.text)}</p><p class="want"><b>Correct:</b> ${esc(x.want)}</p><p class="src">${esc(x.src)}</p>
    <label class="f">Reason (saved with the time)<textarea id="m-reason" rows="3">${esc(rs ? rs.text : "")}</textarea></label>
    <div class="row"><button type="button" id="m-cancel">Cancel</button><button type="button" class="p" id="m-save">Save reason</button></div>`, (el) => {
    el.querySelector("#m-cancel").addEventListener("click", closeModal);
    el.querySelector("#m-save").addEventListener("click", () => { setReason(id, el.querySelector("#m-reason").value); closeModal(); });
  });
}
function overrideDialog(key) {
  const c = K.compute(rec), base = key.replace(/\d$/, "");
  const auto = key === "A" ? c.Aauto : key === "lf6" ? c.lf.auto6 : key === "lf30" ? c.lf.auto30 : (c.heads.find((h) => `air${h.i}` === key) || {}).airAuto;
  const o = (rec.ovr || {})[key] || {};
  modal(`<h2>${esc(K.ovrLabel(key))}</h2><p>Automatic value: <b>${esc(auto ?? "–")}</b>. Change it only with a reason; the reason and the time are saved in the CSV.</p>
    <label class="f">New value<span class="in"><input id="m-val" type="text" inputmode="decimal" value="${esc(o.value ?? "")}"></span></label>
    <label class="f">Reason<textarea id="m-reason" rows="3">${esc(o.reason ?? "")}</textarea></label>
    <div class="row"><button type="button" id="m-cancel">Cancel</button>${o.value ? `<button type="button" id="m-clear">Use automatic</button>` : ""}<button type="button" class="p" id="m-save" disabled>Save</button></div>`, (el) => {
    const v = el.querySelector("#m-val"), r = el.querySelector("#m-reason"), sv = el.querySelector("#m-save");
    const upd = () => { sv.disabled = !(K.num(v.value) != null && r.value.trim()); };
    v.addEventListener("input", upd); r.addEventListener("input", upd); upd();
    el.querySelector("#m-cancel").addEventListener("click", closeModal);
    const cl = el.querySelector("#m-clear"); if (cl) cl.addEventListener("click", () => { delete rec.ovr[key]; closeModal(); saveDraft(); draw(); });
    sv.addEventListener("click", () => { rec.ovr = rec.ovr || {}; rec.ovr[key] = { value: v.value.trim(), reason: r.value.trim(), time: stamp() }; closeModal(); saveDraft(); draw(); });
  });
}

// ---------------- events ----------------
$("#fields").addEventListener("input", (e) => { const t = e.target; if (t.matches("input[type=radio]") || !t.id) return;
  // the test date follows the date of inspection on site, unless the engineer set it to another day
  if (t.id === "insp_at" && /^\d{4}-\d{2}-\d{2}/.test(t.value) && (!rec.date || rec.date === String(rec.insp_at || "").slice(0, 10))) { rec.date = t.value.slice(0, 10); const d = $("#date"); if (d) d.value = rec.date; }
  rec[t.id] = t.value;
  // 1.10.0: what sits beside the box follows the typing - the on-site time's "filled in" tag, the "Remove pass (empty)" button
  if (t.id === "insp_at") { const tg = document.querySelector('#fields [data-f="insp_at"] .filled'); if (tg && t.value !== rec.inspDefault) tg.remove(); }
  const act = t.closest(".sec") && t.closest(".sec").querySelector(".fw.act"), af = act && screens[cur] && screens[cur].fields.find((x) => x.id === act.dataset.f);
  if (af && af.html) act.innerHTML = af.html(); noteChange(t.id); saveDraft(); drawLive(); });
$("#fields").addEventListener("focusout", (e) => { const t = e.target; if (t.matches("input:not([type=radio]), textarea") && t.id) { if (t.id === "dnom") { const f = screens[cur].fields.find((x) => x.id === "asrc"), el = document.querySelector('[data-f="asrc"]'); if (f && el) el.outerHTML = input(f); } liveCheck(t.id); } });
// a typed box changes what is filled in (construction text -> class / core; caliper readings -> liner): redraw when the
// engineer leaves the box for something outside the form, keeping the other boxes as typed
$("#fields").addEventListener("change", (e) => { const t = e.target; if (t.matches("input[type=text]") && ["construction", "da", "db", "dmax", "dnom", "bf", "bf_maker"].includes(t.id))
  setTimeout(() => { const y = scrollY, a = document.activeElement, id = a && a.id; draw(); scrollTo(0, y); const f = id && document.getElementById(id); if (f) f.focus(); }, 0); });
$("#fields").addEventListener("change", (e) => {
  const t = e.target;
  if (t.matches("input[type=radio]")) rec[t.name] = t.value; else if (t.id) rec[t.id] = t.value;
  noteChange(t.name || t.id);
  // 1.9.0 answer 2: "before the tape mark" proposes the advised 2.0 m (the engineer types the distance measured)
  const sm = (t.name || "").match(/^rs(\d+)_start$/); if (sm && t.value === K.SEC_START[1] && String(rec[`rs${sm[1]}_overlap`] ?? "").trim() === "") rec[`rs${sm[1]}_overlap`] = String(K.minOverlap(rec).toFixed(1));
  // answer 4: the direction words follow how the section was recorded - a choice that no longer fits is cleared
  const hm = (t.name || "").match(/^rs(\d+)_how$/); if (hm && rec[`rs${hm[1]}_dir`] && !K.dirChoices(rec[`rs${hm[1]}_how`])[0].includes(rec[`rs${hm[1]}_dir`])) delete rec[`rs${hm[1]}_dir`];
  if (t.id === "ckey" && rec.ckey === K.CONSTR_OTHER && rec.auto && rec.construction === rec.auto.construction) { rec.construction = ""; delete rec.auto.construction; }
  if (t.matches("select, input[type=radio]")) { draw(); liveCheck(t.name || t.id); } else { saveDraft(); drawLive(); }
});
$("#fields").addEventListener("click", (e) => {
  const pb = e.target.closest("[data-pick]"); if (pb) { e.preventDefault(); rec[pb.dataset.pick] = pb.dataset.v; noteChange(pb.dataset.pick); saveDraft(); draw(); liveCheck(pb.dataset.pick); return; }
  const b = e.target.closest("[data-neg]"); if (!b) return;
  const inp = document.getElementById(b.dataset.neg), v = inp.value.trim();
  inp.value = v.startsWith("-") ? v.slice(1) : "-" + v; rec[inp.id] = inp.value; saveDraft(); drawLive(); inp.focus();
});
document.addEventListener("click", (e) => {
  const nd = e.target.closest("[data-need]"); if (nd) { goField(nd.dataset.need); return; }
  const g = e.target.closest("[data-go-s]"); if (g) { if (!$("#modal").hidden) closeModal(); const i = screens.findIndex((s) => s.id === g.dataset.goS); if (i >= 0) { cur = i; draw(); scrollTo(0, 0); } return; }
  const r = e.target.closest("[data-reason]"); if (r) { reasonDialog(r.dataset.reason); return; }
  const o = e.target.closest("[data-ovr]"); if (o) overrideDialog(o.dataset.ovr);
});
$("#steps").addEventListener("click", (e) => { const b = e.target.closest("[data-go]"); if (!b || b.disabled) return; cur = +b.dataset.go; draw(); scrollTo(0, 0); });
$("#back").addEventListener("click", () => { if (cur > 0) { cur--; draw(); scrollTo(0, 0); } });
$("#next").addEventListener("click", () => { if ($("#next").disabled) return; const from = screens[cur] && screens[cur].id; cur++; rec.reach = Math.max(rec.reach ?? 0, cur); draw(); scrollTo(0, 0); scanAskOnLeave(from); });
$("#menu").addEventListener("click", () => { saveDraft(); home(); });

// ---------------- 1.11.0 A3 scan files ----------------
// Each SLB file is kept on the phone (IndexedDB, its own store) under an id; the record keeps section, pass, name, size,
// SHA-256 and the time. Attaching a file to a row that has one replaces it.
const SDB = "rope-record-scans", SST = "scans", scanMem = new Map();
const sdb = () => new Promise((res, rej) => { const q = indexedDB.open(SDB, 1); q.onupgradeneeded = () => q.result.createObjectStore(SST); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
async function scanPut(id, bytes) { scanMem.set(id, bytes); try { const db = await sdb(); await new Promise((res, rej) => { const t = db.transaction(SST, "readwrite"); t.objectStore(SST).put(bytes, id); t.oncomplete = res; t.onerror = () => rej(t.error); }); return true; } catch { return false; } }
async function scanGet(id) { if (scanMem.has(id)) return scanMem.get(id); try { const db = await sdb(); return await new Promise((res, rej) => { const q = db.transaction(SST).objectStore(SST).get(id); q.onsuccess = () => res(q.result ?? null); q.onerror = () => rej(q.error); }); } catch { return null; } }
async function scanDel(id) { scanMem.delete(id); try { const db = await sdb(); db.transaction(SST, "readwrite").objectStore(SST).delete(id); } catch {} }
const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
async function sha256Of(bytes) { try { if (crypto.subtle) return hex(await crypto.subtle.digest("SHA-256", bytes)); } catch {} return K.sha256Hex(bytes); }
function scanFilesHTML() {
  const rows = K.scanFileRows(rec), dup = new Set(K.scanFileChecks(rec).flatMap((x) => K.scanFilesOf(rec).filter((f) => x.text.includes(`section ${f.sec} pass ${f.pass}`)).map((f) => `${f.sec}|${f.pass}`)));
  let html = "", sec = 0;
  for (const r of rows) {
    if (r.sec !== sec) { if (sec) html += `<button type="button" class="wide" data-scanadd="${sec}">+ Add pass ${K.SCAN_PASSES[K.scanCount(rec, sec)] || ""}</button></div>`; sec = r.sec; html += `<div class="sec"><h3>${esc(K.secTitle(rec, sec))}</h3>`; }
    const f = K.scanFileAt(rec, r.sec, r.pass), sn = String(rec[K.scanKey(r.sec, r.pass)] ?? "").trim(), key = `${r.sec}|${r.pass}`;
    html += `<div class="sfrow${f ? " has" : ""}${dup.has(key) ? " p-amber" : ""}" data-sf="${key}"><b>Pass ${r.pass}${sn ? ` · scan No. ${esc(sn)}` : ""}</b>
      ${f ? `<small>📎 ${esc(f.name)} · ${esc(K.fileSize(f.bytes))} · SHA-256 ${esc(String(f.sha256 || "").slice(0, 12))}…</small>` : `<small>No file attached.</small>`}
      <span class="row"><label class="photo-in alt"><input type="file" data-sfadd="${key}"><span>${f ? "Replace the file" : "📎 Attach the SLB file"}</span></label>${f ? `<button type="button" data-sfrm="${key}">Remove</button>` : ""}</span></div>`;
  }
  if (sec) html += `<button type="button" class="wide" data-scanadd="${sec}">+ Add pass ${K.SCAN_PASSES[K.scanCount(rec, sec)] || ""}</button></div>`;
  const n = K.scanFilesOf(rec).length;
  return html + `<p class="note">${n ? `${n} file${n > 1 ? "s" : ""} attached` : "No file attached yet"} – optional. Files stay on this phone until the record is saved and shared.</p><p id="sf_msg" class="note" role="status"></p>`;
}
// attach one SLB file to section sec, pass (replaces the file on that row)
async function attachScan(sec, pass, file) {
  const msg = $("#sf_msg"); if (msg) msg.textContent = `Reading ${file.name}…`;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer()), sha = await sha256Of(bytes), id = uid("f"), ok = await scanPut(id, bytes);
    const old = K.scanFileAt(rec, sec, pass); if (old) scanDel(old.id);
    rec.scanFiles = [...K.scanFilesOf(rec).filter((f) => !(f.sec === sec && f.pass === pass)), { id, sec, pass, name: file.name, bytes: bytes.length, sha256: sha, time: stamp() }];
    saveDraft(); draw();
    finishMsg(`${file.name} attached to ${K.secTitle(rec, sec)}, pass ${pass} (${K.fileSize(bytes.length)}).${ok ? "" : " WARNING: the phone would not keep the file – save and share this record before closing the app."}`);
    const dupNow = K.scanFileChecks(rec); if (dupNow.length) popProblems(dupNow);
  } catch { if (msg) msg.textContent = "That file could not be read – attach it again."; }
}
$("#fields").addEventListener("change", async (e) => {
  const inp = e.target.closest("[data-sfadd]"); if (!inp || !inp.files || !inp.files[0]) return;
  e.stopImmediatePropagation();
  const [sec, pass] = inp.dataset.sfadd.split("|"), file = inp.files[0]; inp.value = "";
  await attachScan(+sec, pass, file);
}, true);
// owner's answer Q7 (30-Nov-2026): SLB files are NOT mandatory. After each pass (its scan number typed, or leaving the
// section's recording screen) the app asks once "Add the SLB file for this pass?" – Add / Skip. No warning, never a stop.
const askQueue = [];
function askScan(list) {
  for (const x of list) if (!askQueue.some((q) => q.sec === x.sec && q.pass === x.pass)) askQueue.push(x);
  if (!$("#modal").hidden) return; const x = askQueue.shift(); if (!x || !rec) return;
  const key = `${x.sec}|${x.pass}`; rec.sfAsked = rec.sfAsked || {};
  if (rec.sfAsked[key] || K.scanFileAt(rec, x.sec, x.pass)) { askScan([]); return; }
  rec.sfAsked[key] = stamp(); saveDraft();
  const sn = String(rec[K.scanKey(x.sec, x.pass)] ?? "").trim();
  modal(`<h2>Add the SLB file for this pass?</h2><p>${esc(K.secTitle(rec, x.sec))}, pass ${x.pass}${sn ? ` (scan No. ${esc(sn)})` : ""}. From Files – e.g. straight off the basic unit. Not needed to save the record; it can also be added later on the Scan files screen.</p>
    <div class="row"><button type="button" data-sfskip="1">Skip</button><label class="photo-in alt"><input type="file" id="sf_now"><span>📎 Add the SLB file</span></label></div>`, (el) => {
    el.querySelector("[data-sfskip]").addEventListener("click", () => { closeModal(); askScan([]); });
    el.querySelector("#sf_now").addEventListener("change", async (ev) => { const f = ev.target.files && ev.target.files[0]; if (!f) return; closeModal(); await attachScan(x.sec, x.pass, f); askScan([]); });
  });
}
$("#fields").addEventListener("focusout", (e) => { const m = (e.target.id || "").match(/^rs(\d+)_scan_([a-z])$/); if (m && String(e.target.value || "").trim()) setTimeout(() => askScan([{ sec: +m[1], pass: m[2].toUpperCase() }]), 0); });
const scanAskOnLeave = (from) => { const m = (from || "").match(/^rsec(\d+)$/); if (!m) return; const n = +m[1];
  askScan(K.SCAN_PASSES.slice(0, K.scanCount(rec, n)).split("").map((pass) => ({ sec: n, pass }))); };
$("#fields").addEventListener("click", (e) => {
  const r = e.target.closest("[data-sfrm]"); if (!r) return;
  const [sec, pass] = r.dataset.sfrm.split("|"), f = K.scanFileAt(rec, +sec, pass); if (!f) return;
  rec.scanFiles = K.scanFilesOf(rec).filter((x) => x !== f); scanDel(f.id); saveDraft(); draw();
});

// ---------------- 1.9.0 condition at a position: entries, photos ----------------
// Photo pictures are kept in the phone's IndexedDB (not in the records' localStorage, which is small); the record keeps
// each photo's id, caption and size. The Kuzo file carries the pictures; the QR codes do not (too large).
const PDB = "rope-record-photos", PST = "photos", photoMem = new Map();
const idb = () => new Promise((res, rej) => { const q = indexedDB.open(PDB, 1); q.onupgradeneeded = () => q.result.createObjectStore(PST); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
async function photoPut(id, data) {
  photoMem.set(id, data);
  try { const db = await idb(); await new Promise((res, rej) => { const t = db.transaction(PST, "readwrite"); t.objectStore(PST).put(data, id); t.oncomplete = res; t.onerror = () => rej(t.error); }); return true; } catch { return false; }
}
async function photoGet(id) {
  if (photoMem.has(id)) return photoMem.get(id);
  try { const db = await idb(); return await new Promise((res, rej) => { const q = db.transaction(PST).objectStore(PST).get(id); q.onsuccess = () => res(q.result ?? null); q.onerror = () => rej(q.error); }); } catch { return null; }
}
async function photoDel(id) { photoMem.delete(id); try { const db = await idb(); db.transaction(PST, "readwrite").objectStore(PST).delete(id); } catch {} }
async function photosFor(r) {
  const out = {};
  for (const e of r.cond || []) for (const p of e.photos || []) out[p.id] = await photoGet(p.id);
  for (const p of r.photos || []) out[p.id] = await photoGet(p.id);     // 1.10.0 site photos
  return out;
}
const hasPhotos = (r) => (r.cond || []).some((e) => (e.photos || []).length) || (r.photos || []).length > 0;
const uid = (p) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const corrText = (e) => (e.corr === K.OTHER ? `other: ${e.corr_o || ""}` : e.corr || "–");
function condListHTML(n) {
  const list = K.condOf(rec, n).slice().sort((a, b) => (K.num(a.from) ?? 0) - (K.num(b.from) ?? 0));
  return `<div class="sec cond"><h3>Condition entries – ${esc(K.secTitle(rec, n))}</h3>${list.length ? `<ul class="conds">${list.map((e) => { const d = K.condDiameter(rec, e);
    return `<li><b>${esc(e.from)}${String(e.to ?? "").trim() ? `–${esc(e.to)}` : ""} m from the datum</b>
      <small>Corrosion: ${esc(corrText(e))} · visible broken wires: ${esc(e.bw)} · diameter: ${d ? `${esc(e.da)} / ${esc(e.db)} mm, mean ${d.mean} mm${d.change ? ` (${esc(d.change)})` : ""}` : "not measured"} · photos: ${(e.photos || []).length}</small>
      ${(e.photos || []).map((p) => `<small class="cap">📷 ${esc(p.caption)}</small>`).join("")}
      <span class="row"><button type="button" data-cedit="${esc(e.id)}">Edit</button><button type="button" data-cdel="${esc(e.id)}">Delete</button></span></li>`; }).join("")}</ul>` : `<p class="note">No condition entries in this section yet.</p>`}
    <button type="button" class="p wide" data-cadd="${n}">+ Add a condition entry</button></div>`;
}
function condDialog(n, id) {
  const old = id ? (rec.cond || []).find((e) => e.id === id) : null;
  const e = old ? structuredClone(old) : { id: uid("c"), sec: n, from: "", to: "", corr: "", corr_o: "", bw: "", da: "", db: "", photos: [] };
  const added = [];     // photos added in this sheet (removed again if the sheet is cancelled)
  let photoErr = "";
  const sel = (id2, opts, labels, val) => `<select id="${id2}"><option value="">– choose –</option>${opts.map((o, i) => `<option value="${esc(o)}" ${val === o ? "selected" : ""}>${esc(labels[i])}</option>`).join("")}</select>`;
  const box = (id2, lab, val, unit, hint, mode = "decimal") => `<label class="f" data-c="${id2}"><span class="lab">${esc(lab)}</span>${hint ? `<small>${esc(hint)}</small>` : ""}<span class="in"><input id="ce_${id2}" type="text" inputmode="${mode}" autocomplete="off" value="${esc(val)}">${unit ? `<span class="unit">${unit}</span>` : ""}</span></label>`;
  modal(`<h2>Condition at a position</h2><p class="note">${esc(K.secTitle(rec, n))} · ${esc(ropeLine(rec))}</p>
    ${box("from", "Distance from the datum (from)", e.from, "m", "where the position is, or where the stretch starts")}
    ${box("to", "To (only if a stretch)", e.to, "m", "blank for one position")}
    <label class="f" data-c="corr"><span class="lab">Corrosion</span><small>${esc(K.CORR_SRC)}</small>${sel("ce_corr", K.CORR, K.CORR_LABELS, e.corr)}</label>
    <label class="f" data-c="corr_o" id="ce_corr_o_w" ${e.corr === K.OTHER ? "" : "hidden"}><span class="lab">Corrosion (other)</span><small>kept for review</small><span class="in"><input id="ce_corr_o" type="text" autocomplete="off" value="${esc(e.corr_o)}"></span></label>
    ${box("bw", "Visible broken wires (count)", e.bw, "", "outer breaks seen at this position; 0 if none seen", "numeric")}
    <div class="sec"><h3>Diameter (two readings at 90°)</h3>${box("da", "Reading 1", e.da, "mm", "blank if not measured")}${box("db", "Reading 2 at 90° to reading 1", e.db, "mm")}<ul id="ce_warn" class="checks"></ul><p id="ce_dia" class="calc"></p></div>
    <div class="sec"><h3>Photos</h3><div id="ce_photos"></div>
      ${fileBtns("ce_file", "📷 Take a photo", "📄 Choose a stored photo or PDF")}</div>
    <ul id="ce_probs" class="checks"></ul>
    <div class="row"><button type="button" id="m-cancel">Cancel</button><button type="button" class="p" id="m-save" disabled>Save entry</button></div>`, (el) => {
    const q = (x) => el.querySelector(x);
    const drawPhotos = async () => {
      const html = [];
      for (const p of e.photos) { const d = await photoGet(p.id);
        html.push(`<div class="ph" data-p="${esc(p.id)}">${d ? `<img src="${d}" alt="">` : `<span class="note">picture not on this phone</span>`}<label class="f"><span class="lab">Caption (required)</span><span class="in"><input type="text" data-cap="${esc(p.id)}" value="${esc(p.caption)}" autocomplete="off"></span></label><button type="button" data-prm="${esc(p.id)}">Remove photo</button></div>`); }
      q("#ce_photos").innerHTML = html.join(""); upd();
    };
    const upd = () => {
      for (const k of ["from", "to", "bw", "da", "db", "corr_o"]) e[k] = q("#ce_" + k).value.trim();
      e.corr = q("#ce_corr").value; q("#ce_corr_o_w").hidden = e.corr !== K.OTHER;
      const pr = K.condProblems(e), wn = K.condWarnings(rec, e), d = K.condDiameter(rec, e);
      el.querySelectorAll("[data-c]").forEach((x) => x.classList.toggle("p-red", pr.some(([f]) => f === x.dataset.c)));
      // RR-a (1.10.0): a likely slip is shown FIRST, under the readings; the mean and change only after it, small
      q("#ce_warn").innerHTML = wn.map(([, t]) => `<li class="amber"><b>Check:</b> ${esc(t)}</li>`).join("");
      q("#ce_dia").hidden = !d; q("#ce_dia").classList.toggle("muted", wn.length > 0);
      q("#ce_dia").innerHTML = !d ? "" : wn.length ? `<small>Mean ${d.mean} mm${d.change ? ` · ${esc(d.change)}` : ""} – check the readings first.</small>` : `<b>Mean ${d.mean} mm${d.change ? ` · ${esc(d.change)}` : ""}</b><small>${esc(d.text || "")} Information only.</small>`;
      q("#ce_probs").innerHTML = [...(photoErr ? [`<li class="red"><b>Photo:</b> ${esc(photoErr)}</li>`] : []), ...pr.map(([, t]) => `<li class="red"><b>Needed:</b> ${esc(t)}</li>`), ...wn.map(([, t]) => `<li class="amber"><b>Check:</b> ${esc(t)}</li>`)].join("");
      q("#m-save").disabled = pr.length > 0;
    };
    el.addEventListener("input", (ev) => { const c = ev.target.dataset.cap; if (c) { const p = e.photos.find((x) => x.id === c); if (p) p.caption = ev.target.value; } upd(); });
    el.addEventListener("change", async (ev) => {
      if (ev.target.id === "ce_corr") upd();
      const cf = pickedFile(ev, "ce_file");
      if (cf) {
        photoErr = "";
        try { const ph = await readPhoto(cf), pid = uid("p"), ok = await photoPut(pid, ph.data);
          e.photos.push({ id: pid, caption: "", mime: "image/jpeg", width: ph.width, height: ph.height, bytes: ph.bytes }); added.push(pid);
          if (!ok) finishMsg("WARNING: the phone would not keep the photo – save and share this record before closing the app.");
        } catch { photoErr = "That file could not be read as a picture (or a PDF page) – take the photo again."; }
        ev.target.value = ""; drawPhotos();
      }
    });
    el.addEventListener("click", (ev) => { const r = ev.target.closest("[data-prm]"); if (r) { e.photos = e.photos.filter((x) => x.id !== r.dataset.prm); drawPhotos(); } });
    const start = JSON.stringify({ ...e, photos: e.photos.map((x) => x.id) });
    q("#m-cancel").addEventListener("click", () => { upd(); discardAsk(JSON.stringify({ ...e, photos: e.photos.map((x) => x.id) }) !== start, () => { added.forEach(photoDel); closeModal(); }, el); });
    q("#m-save").addEventListener("click", () => {
      upd(); if (K.condProblems(e).length) return;
      e.time = stamp(); rec.cond = (rec.cond || []).filter((x) => x.id !== e.id); rec.cond.push(e);
      if (old) for (const p of old.photos || []) if (!e.photos.some((x) => x.id === p.id)) photoDel(p.id);
      closeModal(); saveDraft(); draw();
    });
    drawPhotos();
  });
}
function discardAsk(changed, go, el) {
  if (!changed) { go(); return; }
  if (el.querySelector(".discard")) return;
  const d = document.createElement("div"); d.className = "discard stopbox";
  d.innerHTML = `<p><b>Throw away what you typed in this entry?</b></p><div class="row"><button type="button" class="p" data-keep="1">Keep editing</button><button type="button" data-drop="1">Throw it away</button></div>`;
  el.querySelector(".row:last-of-type").before(d); d.scrollIntoView({ block: "center" });
  d.querySelector("[data-keep]").addEventListener("click", () => d.remove()); d.querySelector("[data-drop]").addEventListener("click", go);
}

// ---------------- 1.10.0 site photos ----------------
const photoBtn = (n, kind, label) => `<button type="button" class="wide" data-padd="${n}" data-kind="${esc(kind)}">📷 ${esc(label)}</button>`;
function photoListHTML(n) {
  const list = K.photosOf(rec, n), kinds = K.photoKindsFor(n);
  const item = (p) => `<li><b>${esc(K.photoKindLabel(p.kind))}</b><small>${p.off ? "not a place on the rope" : `${esc(p.at)} m from the datum`}${String(p.note || "").trim() ? " · " + esc(p.note) : ""}</small>
      <span class="row"><button type="button" data-pedit="${esc(p.id)}">Edit</button><button type="button" data-pdel="${esc(p.id)}">Delete</button></span></li>`;
  return `<div class="sec"><h3>Standard photos – ${esc(K.secTitle(rec, n))}</h3>${kinds.map((k) => { const have = list.filter((p) => p.kind === k.key);
      return have.length ? `<ul class="conds">${have.map(item).join("")}</ul>` : `<p class="note">${esc(k.label)}: not taken yet (${esc(k.hint)}).</p>${photoBtn(n, k.key, k.label)}`; }).join("")}</div>
    <div class="sec"><h3>More photos</h3>${list.filter((p) => !kinds.some((k) => k.key === p.kind)).length ? `<ul class="conds">${list.filter((p) => !kinds.some((k) => k.key === p.kind)).map(item).join("")}</ul>` : `<p class="note">None yet. Add any photo with its place on the rope and a short note.</p>`}
    <button type="button" class="p wide" data-padd="${n}" data-kind="${K.PHOTO_OTHER}">+ Add another photo</button></div>`;
}
function photoDialog(n, kind, id) {
  const old = id ? (rec.photos || []).find((x) => x.id === id) : null;
  const k = K.PHOTO_KINDS.find((x) => x.key === (old ? old.kind : kind));
  const p = old ? structuredClone(old) : { id: uid("s"), sec: n, kind: k ? k.key : K.PHOTO_OTHER, at: "", off: k ? !k.onRope : false, note: "", has: false };
  let fresh = null, err = "";
  const start = JSON.stringify(p);
  modal(`<h2>${esc(K.photoKindLabel(p.kind))}</h2><p class="note">${esc(K.secTitle(rec, n))} · ${esc(ropeLine(rec))}</p>
    <div id="sp_pic"></div>${fileBtns("sp_file", "📷 Take a photo", "📄 Choose a stored photo or PDF")}
    <label class="f" data-c="at"><span class="lab">Position along the rope</span><small>metres from the datum (where the head, the mark or the damage is)</small><span class="in"><input id="sp_at" type="text" inputmode="decimal" autocomplete="off" value="${esc(p.at)}"><span class="unit">m</span></span></label>
    <label class="opt"><input id="sp_off" type="checkbox" ${p.off ? "checked" : ""}><span>Not a place on the rope (certificate, tag, display)</span></label>
    <label class="f" data-c="note"><span class="lab">Short note${p.kind === K.PHOTO_OTHER ? ' <i class="req">required</i>' : ""}</span><small>what it shows – at most ${K.PHOTO_NOTE_MAX} characters</small><textarea id="sp_note" rows="2" maxlength="${K.PHOTO_NOTE_MAX + 50}">${esc(p.note)}</textarea></label>
    <ul id="sp_probs" class="checks"></ul>
    <div class="row"><button type="button" id="m-cancel">Cancel</button><button type="button" class="p" id="m-save" disabled>Save photo</button></div>`, (el) => {
    const q = (x) => el.querySelector(x);
    const pic = async () => { const d = fresh ? fresh.data : p.has ? await photoGet(p.id) : null; q("#sp_pic").innerHTML = d ? `<img class="spimg" src="${d}" alt="">` : p.has ? `<p class="note">picture not on this phone</p>` : ""; const t = el.querySelector("#sp_file + span"); if (t) t.textContent = d || p.has ? "📷 Take it again" : "📷 Take a photo"; };
    const upd = () => {
      p.at = q("#sp_at").value.trim(); p.off = q("#sp_off").checked; p.note = q("#sp_note").value; q("[data-c=at]").hidden = p.off;
      const pr = K.sitePhotoProblems(p);
      el.querySelectorAll("[data-c]").forEach((x) => x.classList.toggle("p-red", pr.some(([f]) => f === x.dataset.c) && (x.dataset.c !== "note" || p.note.trim() !== "" || p.has)));
      q("#sp_probs").innerHTML = [...(err ? [`<li class="red"><b>Photo:</b> ${esc(err)}</li>`] : []), ...pr.map(([, t]) => `<li class="red"><b>Needed:</b> ${esc(t)}</li>`)].join("");
      q("#m-save").disabled = pr.length > 0;
    };
    el.addEventListener("input", upd); el.addEventListener("change", async (ev) => {
      const sf = pickedFile(ev, "sp_file");
      if (sf) {
        err = "";
        try { fresh = await readPhoto(sf); p.has = true; p.mime = "image/jpeg"; p.width = fresh.width; p.height = fresh.height; p.bytes = fresh.bytes; }
        catch { err = "That file could not be read as a picture – take the photo again."; }
        ev.target.value = ""; await pic();
      }
      upd();
    });
    q("#m-cancel").addEventListener("click", () => { upd(); discardAsk(!!fresh || JSON.stringify(p) !== start, closeModal, el); });
    q("#m-save").addEventListener("click", async () => {
      upd(); if (K.sitePhotoProblems(p).length) return;
      if (fresh) { const ok = await photoPut(p.id, fresh.data); if (!ok) finishMsg("WARNING: the phone would not keep the photo – save and share this record before closing the app."); }
      p.note = p.note.trim(); if (p.off) p.at = ""; p.time = stamp();
      rec.photos = (rec.photos || []).filter((x) => x.id !== p.id); rec.photos.push(p);
      closeModal(); saveDraft(); draw();
    });
    pic(); upd();
  });
}
function photoDelete(id) {
  const p = (rec.photos || []).find((x) => x.id === id); if (!p) return;
  modal(`<h2>Delete this photo?</h2><p>${esc(K.photoKindLabel(p.kind))}${p.off ? "" : `, ${esc(p.at)} m`}. It is removed from this record when the record is saved again.</p>
    <div class="row"><button type="button" id="m-cancel">Keep it</button><button type="button" class="p" id="m-go">Delete</button></div>`, (el) => {
    el.querySelector("#m-cancel").addEventListener("click", closeModal);
    el.querySelector("#m-go").addEventListener("click", () => { rec.photos = rec.photos.filter((x) => x.id !== id); photoDel(id); closeModal(); saveDraft(); draw(); });
  });
}
$("#fields").addEventListener("click", (e) => {
  const a = e.target.closest("[data-padd]"), ed = e.target.closest("[data-pedit]"), de = e.target.closest("[data-pdel]");
  if (a) photoDialog(+a.dataset.padd, a.dataset.kind); else if (ed) photoDialog(+screens[cur].id.replace("photos", ""), null, ed.dataset.pedit); else if (de) photoDelete(de.dataset.pdel);
});

// ---------------- read a document: certificate or tag (1.10.0), job order (1.11.0 A2) - photo or PDF ----------------
// The text reader (vendor/ocr: Tesseract.js, offline, about 7 MB in its own cache) and the PDF reader (vendor/pdf: pdf.js,
// offline, in its own cache) are loaded only when asked. Local paths only - nothing leaves the phone. A PDF's own text is
// used where the page has it; a scanned page is drawn and read like a photo, page by page.
const SIMD_OK = (() => { try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch { return false; } })();
let ocrLib = null, pdfLib = null;
const loadScript = (src) => new Promise((res, rej) => { const t = document.createElement("script"); t.src = src; t.onload = res; t.onerror = () => rej(new Error("the reader could not start")); document.head.append(t); });
// text, and (for a job order) each word with its box, from the photo reader's TSV output
async function ocrRun(dataUrl, words = false) {
  if (!ocrLib) { await loadScript("./vendor/ocr/tesseract.min.js"); ocrLib = self.Tesseract; }
  const w = await ocrLib.createWorker("eng", 1, { workerPath: "./vendor/ocr/worker.min.js", corePath: "./vendor/ocr/tesseract-core-simd-lstm.wasm.js", langPath: "./vendor/ocr", gzip: true, cacheMethod: "none", workerBlobURL: false, logger: () => {} });
  try { const r = await w.recognize(dataUrl, {}, { text: true, tsv: !!words }); return { text: r.data.text || "", tsv: r.data.tsv || "" }; } finally { await w.terminate(); }
}
const tsvWords = (tsv) => String(tsv || "").split("\n").map((l) => l.split("\t")).filter((c) => c[0] === "5" && c[11] && c[11].trim())
  .map((c) => ({ t: c[11].trim(), x0: +c[6], y0: +c[7], x1: +c[6] + +c[8], y1: +c[7] + +c[9] }));
const isPdfFile = (f) => !!f && (f.type === "application/pdf" || /\.pdf$/i.test(f.name || ""));
async function imageOf(file) {
  const url = URL.createObjectURL(file), img = new Image();
  try { await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error("not a picture")); img.src = url; }); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  return img;
}
const canvasOf = (src, w0, h0, long) => { const sc = Math.min(1, long / Math.max(w0, h0)), cv = document.createElement("canvas"); cv.width = Math.round(w0 * sc); cv.height = Math.round(h0 * sc); cv.getContext("2d").drawImage(src, 0, 0, cv.width, cv.height); return cv; };
const jpegOf = (cv) => { const data = cv.toDataURL("image/jpeg", 0.8); return { data, width: cv.width, height: cv.height, bytes: Math.round((data.length - data.indexOf(",") - 1) * 3 / 4) }; };
// grey, contrast stretched, table lines taken out, long side 2000 px: a cleaner page for the reader (calc.js ocrClean)
function ocrPrep(src, w0, h0) {
  const cv = canvasOf(src, w0, h0, 2000), g = cv.getContext("2d"), d = g.getImageData(0, 0, cv.width, cv.height);
  K.ocrClean(d.data, cv.width, cv.height); g.putImageData(d, 0, 0); return { url: cv.toDataURL("image/png"), w: cv.width };
}
async function loadPdf() {
  if (!pdfLib) { pdfLib = await import("./vendor/pdf/pdf.min.mjs"); pdfLib.GlobalWorkerOptions.workerSrc = "./vendor/pdf/pdf.worker.min.mjs"; }
  return pdfLib;
}
// the pages of a PDF (at most `max`): each page's words with their boxes (its own text) and the page drawn (long side 2000 px)
async function pdfPages(file, max = 6) {
  const L = await loadPdf(), doc = await L.getDocument({ data: new Uint8Array(await file.arrayBuffer()), wasmUrl: "./vendor/pdf/wasm/", isEvalSupported: false, enableXfa: false }).promise, out = [];
  for (let p = 1; p <= Math.min(max, doc.numPages); p++) {
    const pg = await doc.getPage(p), vp1 = pg.getViewport({ scale: 1 }), tc = await pg.getTextContent();
    const words = tc.items.filter((it) => it.str && it.str.trim()).map((it) => { const h = Math.abs(it.transform[3]) || 8, x = it.transform[4], y = vp1.height - it.transform[5]; return { t: it.str, x0: x, x1: x + it.width, y0: y - h, y1: y }; });
    const vp = pg.getViewport({ scale: 2000 / Math.max(vp1.width, vp1.height) }), cv = document.createElement("canvas"); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
    const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height); await pg.render({ canvasContext: g, viewport: vp }).promise;
    out.push({ page: p, of: doc.numPages, words, W: vp1.width, canvas: cv });
  }
  return out;
}
// a picture taken or chosen on the phone (or the first page of a PDF) -> JPEG, long side at most 1600 px
async function readPhoto(file) {
  if (isPdfFile(file)) { const [pg] = await pdfPages(file, 1); return { ...jpegOf(canvasOf(pg.canvas, pg.canvas.width, pg.canvas.height, 1600)), pdf: true }; }
  const img = await imageOf(file); return jpegOf(canvasOf(img, img.naturalWidth, img.naturalHeight, 1600));
}
// 1.11.0 F6: wherever a file is taken - "Take a photo" (camera) and "Choose a stored photo or PDF" (no camera)
const fileBtns = (id, take = "📷 Take a photo", pick = "📄 Choose a stored photo or PDF", disabled = false) =>
  `<span class="filebtns"><label class="photo-in"><input id="${id}" type="file" accept="image/*" capture="environment" ${disabled ? "disabled" : ""}><span>${take}</span></label><label class="photo-in alt"><input id="${id}_pick" type="file" accept="image/*,application/pdf,.pdf" ${disabled ? "disabled" : ""}><span>${pick}</span></label></span>`;
const pickedFile = (ev, id) => (ev.target && (ev.target.id === id || ev.target.id === id + "_pick") && ev.target.files && ev.target.files[0]) || null;
// what one document gives: [{ field, label, value, line, text, warn, replaces, page }] and a picture of it
async function readDocument(file, kind, rec, say) {
  const job = kind === "job", found = [], have = new Set(), add = (xs, page) => { for (const x of xs) if (!have.has(x.field)) { have.add(x.field); found.push({ ...x, page }); } };
  const pick = (rows, text) => (job ? K.readJobRows(rows && rows.length ? rows : K.rowsFromText(text), rec) : K.readCertText(text, rec));
  const needReader = async () => { if (!SIMD_OK) throw new Error("This phone's browser cannot run the photo reader (it needs WebAssembly SIMD – iPhone iOS 16.4 or later, a current Chrome). Type the values instead.");
    if (!(await caches.match("./vendor/ocr/eng.traineddata.gz")) && !navigator.onLine) throw new Error("The reader is not on this phone yet – open the app once with signal, then try again."); };
  let photo = null, all = "", byPage = [];
  if (isPdfFile(file)) {
    say("Opening the PDF…");
    const pages = await pdfPages(file);
    photo = { ...jpegOf(canvasOf(pages[0].canvas, pages[0].canvas.width, pages[0].canvas.height, 1600)), pdf: true, pages: pages[0].of, read: pages.length };
    for (const pg of pages) {
      let rows = K.rowsFromBoxes(pg.words, pg.W), text = rows.map((r) => r.cells.map((c) => c.t).join("  ")).join("\n");
      let got = text.replace(/\s/g, "").length < 20 ? [] : pick(rows, text);
      // a scanned page (no text of its own), or a page whose own text gives nothing (a stamp, a font with no letters): read as a picture
      if (!got.length && (SIMD_OK || text.replace(/\s/g, "").length < 20)) { await needReader(); say(`Reading page ${pg.page} of ${pg.of} as a picture… a few seconds.`); const pr = ocrPrep(pg.canvas, pg.canvas.width, pg.canvas.height), o = await ocrRun(pr.url, job); text = o.text; rows = job ? K.rowsFromBoxes(tsvWords(o.tsv), pr.w) : null; got = pick(rows, text); }
      all += (all ? "\n" : "") + `— page ${pg.page} —\n` + text;
      if (job) add(got, pages.length > 1 || pg.of > 1 ? pg.page : null);
      else if (got.length) byPage.push({ page: pg.page, found: got.map((x) => ({ ...x, page: pages.length > 1 || pg.of > 1 ? pg.page : null })) });
    }
    // owner's answer Q10 (held certificates): one PDF can hold several certificates (different ropes) - the values come from ONE
    // page, the one with the most rope values; the other pages with values are offered as "Use page n" (never mixed)
    if (!job && byPage.length) { byPage.sort((a, b) => b.found.length - a.found.length || a.page - b.page); found.push(...byPage[0].found); }
  if (!job && byPage.length) return { found, photo, text: all, byPage, chosen: byPage[0].page };
  } else {
    await needReader(); say("Reading the photo… a few seconds.");
    photo = await readPhoto(file); const img = await imageOf(file), pr = ocrPrep(img, img.naturalWidth, img.naturalHeight), o = await ocrRun(pr.url, job);
    all = o.text; add(pick(job ? K.rowsFromBoxes(tsvWords(o.tsv), pr.w) : null, o.text), null);
  }
  return { found, photo, text: all, byPage };
}
function docDialog(kind) {
  const job = kind === "job";
  const T = job ? { h: "Read the job order", note: "A photo of the job order (flat, filling the screen, no glare) or its PDF. The phone reads it – nothing is sent anywhere.", what: "job order" }
    : { h: "Read from photo", note: "Certificate, reel label or rope tag: flat, filling the screen, no glare – or the certificate's PDF. The phone reads it – nothing is sent anywhere.", what: "photo" };
  let busy = false;
  const body = (inner) => `<h2>${T.h}</h2><p class="note">${T.note}</p>${inner}`;
  const ask = () => modal(body(`${SIMD_OK ? "" : `<p class="stop">This phone's browser cannot run the photo reader (it needs WebAssembly SIMD – iPhone iOS 16.4 or later, a current Chrome). A PDF with its own text can still be read; otherwise type the values.</p>`}
    ${fileBtns("oc_file")}<p id="oc_msg" class="note" role="status"></p>
    <div class="row"><button type="button" id="m-cancel">Cancel</button></div>`), (el) => {
    el.querySelector("#m-cancel").addEventListener("click", closeModal);
    el.addEventListener("change", async (ev) => {
      const f = pickedFile(ev, "oc_file"); if (!f || busy) return; busy = true;
      const msg = el.querySelector("#oc_msg"), say = (t) => { msg.textContent = t; };
      try { const t0 = Date.now(), r = await readDocument(f, kind, rec, say); show(r, Math.round((Date.now() - t0) / 100) / 10, isPdfFile(f)); }
      catch (e) { say(e && /not on this phone|cannot run/.test(e.message) ? e.message : `The ${isPdfFile(f) ? "PDF" : "photo"} could not be read – ${isPdfFile(f) ? "try a photo of the page" : "take it again, flat and without glare"}, or type the values.`); busy = false; ev.target.value = ""; }
    });
  });
  // Q-R7 (owner 30-Nov-2026): each value read is shown in its own box with its source line; the engineer taps Accept, or
  // changes the value first. Nothing is accepted until tapped. The typed boxes on the screen stay for when there is no document.
  const show = (res, secs, pdf) => { const { found, photo, text, byPage = [] } = res, acc = found.map(() => false), onPage = res.chosen;
    const others = byPage.filter((b) => b.page !== onPage && b.found.length);
    modal(body(`<img class="spimg docimg" src="${photo.data}" alt="">${pdf ? `<p class="note">PDF${photo.pages > 1 ? `, ${photo.pages} pages – page 1 shown${photo.pages > photo.read ? `; the first ${photo.read} pages read` : ""}` : ""}.</p>` : ""}
    ${others.length ? `<div class="pagepick"><p class="amb">Values from page ${onPage} only – this PDF has rope values on other pages too (another certificate?). Use the page of THIS rope:</p>${others.map((b) => `<button type="button" data-usepage="${b.page}">Use page ${b.page} (${b.found.length} values)</button>`).join("")}</div>` : ""}
    ${found.length ? `<p>Found (read in ${secs} s). Check each against the ${pdf ? "document" : "photo"}: tap <b>Accept</b>, or change the value first.</p><div class="ocrlist">${found.map((x, i) => `<div class="ocrrow${x.warn ? " warn" : ""}" data-row="${i}">
      <label class="f"><span class="lab">${esc(x.label)}</span><small>${x.page ? `page ${x.page}, ` : ""}line ${x.line}: '${esc(x.text)}'</small>${x.replaces ? `<small class="amb">replaces ${esc(x.replaces)} – accept only if the document is right</small>` : ""}${x.warn ? `<small class="amb">${esc(x.warn)}</small>` : ""}${x.field === "d_cert" && !x.warn ? `<small class="amb">confirm it is this rope's</small>` : ""}
      <span class="in"><input type="text" data-ov="${i}" value="${esc(x.value)}" autocomplete="off" ${["dnom", "d_cert", "grade", "cert_len", "bf"].includes(x.field) ? 'inputmode="decimal"' : ""}></span></label>
      <button type="button" class="acc" data-acc="${i}" aria-pressed="false">Accept</button></div>`).join("")}</div>`
      : `<p class="stop">Nothing recognised in this ${pdf ? "PDF" : "photo"}.</p><p class="note">${pdf ? "Try a photo of the page" : "Take it again closer, flat, without glare"} – or type the values.</p>`}
    <details><summary>All the text read</summary><pre class="ocrtext">${esc(text)}</pre></details>
    <div class="row"><button type="button" id="m-again">Another ${pdf ? "file" : "photo"}</button>${found.length ? `<button type="button" class="p" id="m-use" disabled>Fill in the accepted values</button>` : ""}<button type="button" id="m-cancel">Cancel</button></div>`), (el) => {
    const val = (i) => el.querySelector(`[data-ov="${i}"]`).value.trim();
    const upd = () => { found.forEach((_, i) => { const b = el.querySelector(`[data-acc="${i}"]`); b.classList.toggle("on", acc[i]); b.setAttribute("aria-pressed", String(acc[i])); b.textContent = acc[i] ? "✓ Accepted" : "Accept"; });
      const n = acc.filter(Boolean).length, u = el.querySelector("#m-use"); if (u) { u.disabled = !n; u.textContent = n ? `Fill in the ${n} accepted value${n > 1 ? "s" : ""}` : "Fill in the accepted values"; } };
    el.addEventListener("click", (ev) => { const b = ev.target.closest("[data-acc]"); if (!b) return; const i = +b.dataset.acc; if (!acc[i] && !val(i)) return; acc[i] = !acc[i]; upd(); });
    el.addEventListener("input", (ev) => { const t = ev.target.closest("[data-ov]"); if (t && !t.value.trim()) { acc[+t.dataset.ov] = false; upd(); } });
    el.querySelector("#m-cancel").addEventListener("click", closeModal);
    el.querySelector("#m-again").addEventListener("click", () => { busy = false; ask(); });
    el.querySelectorAll("[data-usepage]").forEach((b) => b.addEventListener("click", () => { const pg = byPage.find((x) => x.page === +b.dataset.usepage); if (pg) show({ ...res, found: pg.found, chosen: pg.page }, secs, pdf); }));
    const u = el.querySelector("#m-use"); if (u) u.addEventListener("click", async () => {
      const use = found.map((x, i) => ({ ...x, used: val(i) })).filter((x, i) => acc[i] && x.used); if (!use.length) return;
      // a certificate / tag is kept as section 1's rope tag photo (not a place on the rope), so Kuzo has the source; a job order is not kept
      let pid = null;
      if (!job && K.secCount(rec)) { pid = uid("s"); if (await photoPut(pid, photo.data)) { rec.photos = rec.photos || [];
        rec.photos.push({ id: pid, sec: 1, kind: "rope_tag", at: "", off: true, note: `read from ${pdf ? "the certificate PDF" : "photo"}: ${use.map((x) => x.label).join(", ")}`.slice(0, K.PHOTO_NOTE_MAX), has: true, mime: "image/jpeg", width: photo.width, height: photo.height, bytes: photo.bytes, time: stamp() }); } else pid = null; }
      rec.fromPhoto = rec.fromPhoto || {};
      for (const x of use) { rec[x.field] = x.used; rec.fromPhoto[x.field] = { value: x.used, read: x.value, changed: x.used !== x.value, photo: pid, line: x.line, text: x.text, time: stamp(),
        ...(job ? { doc: "job_order" } : {}), ...(x.page ? { page: x.page } : {}), from: pdf ? "pdf" : "photo" }; }
      closeModal(); saveDraft(); draw(); finishMsg(`${use.length} value${use.length > 1 ? "s" : ""} filled from the ${job ? "job order" : pdf ? "certificate PDF" : "photo"} – each shows the line it came from.${pid ? " The picture is kept with the record (Photos)." : ""}`);
    });
    upd();
  }); };
  ask();
}
document.addEventListener("click", (e) => { if (e.target.closest("[data-ocr]")) docDialog("cert"); if (e.target.closest("[data-jobread]")) docDialog("job"); });

function condDelete(id) {
  const e = (rec.cond || []).find((x) => x.id === id); if (!e) return;
  modal(`<h2>Delete this condition entry?</h2><p>${esc(e.from)} m from the datum${(e.photos || []).length ? `, with ${(e.photos || []).length} photo(s)` : ""}. It is removed from this record when the record is saved again.</p>
    <div class="row"><button type="button" id="m-cancel">Keep it</button><button type="button" class="p" id="m-go">Delete</button></div>`, (el) => {
    el.querySelector("#m-cancel").addEventListener("click", closeModal);
    el.querySelector("#m-go").addEventListener("click", () => { rec.cond = rec.cond.filter((x) => x.id !== id); closeModal(); saveDraft(); draw(); });
  });
}
$("#fields").addEventListener("click", (e) => {
  const a = e.target.closest("[data-cadd]"), ed = e.target.closest("[data-cedit]"), de = e.target.closest("[data-cdel]");
  if (a) condDialog(+a.dataset.cadd); else if (ed) condDialog(+screens[cur].id.replace("cond", ""), ed.dataset.cedit); else if (de) condDelete(de.dataset.cdel);
});
// another section of the same rope: only the section's own screens; job and rope data carried over
function startSection(base) {
  if (!K.canAddSection(base)) return;
  rec = structuredClone(base); delete rec.mode;
  rec.nsec = K.secCount(rec) + 1; rec.mode = rec.nsec; rec.reach = 0; rec[`rs${rec.nsec}_headsame`] = "yes";     // R9 default: same head, carried
  cur = 0; popped.clear(); $("#msg").hidden = true; draw(); scrollTo(0, 0);
}
// answer 1: a section only when the engineer taps "Add a section" (site ropes; answer 7: reference ropes are one piece)
function addSection() {
  if (!K.canAddSection(rec)) return;
  rec.nsec = K.secCount(rec) + 1; if (rec.mode) rec.mode = rec.nsec; rec[`rs${rec.nsec}_headsame`] = "yes";     // R9 default: same head, carried
  screens = SCREENS(rec); const i = screens.findIndex((x) => x.id === `rsec${rec.nsec}`);
  cur = i; rec.reach = Math.max(rec.reach ?? 0, i); draw(); scrollTo(0, 0);
}
function removeSection(n) {
  if (n !== K.secCount(rec) || n < 2) return;
  modal(`<h2>Remove section ${n}?</h2><p>${esc(K.secTitle(rec, n))}: its answers${K.sectionHeads(rec).includes(`s${n}`) ? ", its head and calibration" : ""}, ${K.condOf(rec, n).length} condition entr${K.condOf(rec, n).length === 1 ? "y" : "ies"}, ${K.photosOf(rec, n).length} photo${K.photosOf(rec, n).length === 1 ? "" : "s"} and ${K.scanFilesOf(rec).filter((x) => x.sec === n).length} scan file(s)${n === 2 ? " (and section 1's name and direction, asked with it)" : ""} are removed from this record when it is saved again.</p>
    <div class="row"><button type="button" id="m-cancel">Keep it</button><button type="button" class="p" id="m-go">Remove</button></div>`, (el) => {
    el.querySelector("#m-cancel").addEventListener("click", closeModal);
    el.querySelector("#m-go").addEventListener("click", () => {
      for (const key of Object.keys(rec)) if (key.startsWith(`rs${n}_`) || key.startsWith(`hs${n}_`)) delete rec[key];
      if (n === 2) for (const key of ["rs1_name", "rs1_name_o", "rs1_dir"]) delete rec[key];     // R8: asked only because of section 2
      for (const o of [rec.auto || {}, rec.changes || {}]) for (const key of Object.keys(o)) if (key.startsWith(`rs${n}_`) || key.startsWith(`hs${n}_`)) delete o[key];
      if (rec.ovr) delete rec.ovr[`airs${n}`];
      for (const e of K.condOf(rec, n)) for (const ph of e.photos || []) photoDel(ph.id);
      for (const ph of K.photosOf(rec, n)) photoDel(ph.id); rec.photos = (rec.photos || []).filter((x) => x.sec !== n);
      for (const f of K.scanFilesOf(rec).filter((x) => x.sec === n)) scanDel(f.id); rec.scanFiles = K.scanFilesOf(rec).filter((x) => x.sec !== n);     // 1.11.0
      rec.cond = (rec.cond || []).filter((e) => e.sec !== n); rec.nsec = n - 1;
      closeModal(); screens = SCREENS(rec); cur = screens.findIndex((x) => x.id === `cond${n - 1}`); saveDraft(); draw(); scrollTo(0, 0);
    });
  });
}
$("#fields").addEventListener("click", (e) => { if (e.target.closest("[data-secadd]")) addSection(); const r = e.target.closest("[data-secrm]"); if (r) removeSection(+r.dataset.secrm); });

// ---------------- save, download, share ----------------
function download(name, text, type = "text/csv") {
  const blob = new Blob([text], { type: typeof text === "string" ? `${type};charset=utf-8` : type }), u = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = u; a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(u); a.remove(); }, 1500);
}
// files: [{ name, text, type }]. One share sheet with every file; where sharing files is not possible, each is downloaded.
async function shareFiles(files, title) {
  const fs = files.map((f) => new File([f.text], f.name, { type: f.type }));
  if (navigator.canShare && navigator.canShare({ files: fs })) {
    try { await navigator.share({ files: fs, title, text: title }); return "shared"; } catch (e) { if (e && e.name === "AbortError") return "cancelled"; }
  }
  files.forEach((f) => download(f.name, f.text, f.type)); return "downloaded";
}
const share = (name, text, title) => shareFiles([{ name, text, type: "text/csv" }], title);
// one Kuzo file per rope: every section, condition entry and photo of the rope (1.9.0). R10 (owner 30-Nov-2026): each
// photo also as its own .jpg, named as in the CSV and the Kuzo file (photos[].file_name).
const dataBytes = (d) => { const b = atob(String(d).slice(String(d).indexOf(",") + 1)), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
async function recFiles(r, when) {
  const ph = K.secCount(r) ? await photosFor(r) : null;
  const files = [{ name: K.fileName(r, when), text: K.csvOf([r]), type: "text/csv" },
    { name: K.kuzoFileName(r, when), text: JSON.stringify(K.kuzoRecord(r, `${V.version}`, ph), null, 1), type: "application/json" }];
  if (ph) for (const e of r.cond || []) for (const p of e.photos || []) if (ph[p.id]) files.push({ name: K.photoFileName(r, e, p), text: dataBytes(ph[p.id]), type: "image/jpeg" });
  if (ph) for (const p of r.photos || []) if (ph[p.id]) files.push({ name: K.sitePhotoFileName(r, p), text: dataBytes(ph[p.id]), type: "image/jpeg" });
  // 1.11.0 A3: each scan file, named as the Kuzo file lists it
  for (const f of K.scanFilesOf(r).filter((x) => x.sec <= K.secCount(r))) { const b = await scanGet(f.id); if (b) files.push({ name: K.scanFileName(r, f), text: b, type: "application/octet-stream" }); }
  return files;
}
// R4 (owner 30-Nov-2026): the Kuzo file just written joins the record's chain (file name, saved_at, SHA-256); the next
// file of this record lists it. Kept in the stored record too.
function chainAdd(r, files) {
  const kz = files.find((f) => f.type === "application/json"); if (!kz) return;
  const at = K.localIso(r.savedAt), entry = { file_name: kz.name, saved_at: at, sha256: K.sha256Hex(kz.text) };
  r.kzChain = [...(r.kzChain || []).filter((x) => x.saved_at !== at), entry];
  const i = records.findIndex((x) => x.id === r.id); if (i >= 0) { records[i].kzChain = structuredClone(r.kzChain); keep(STORE, records); }
}
function store(r) {
  const now = new Date();
  r.savedAt = now.toISOString(); r.appVersion = `${V.version} (${V.date})`;
  if (String(r.engineer || "").trim()) keep(ENGINEER, String(r.engineer).trim());   // "last used on this phone" (item 6)
  if (!r.id) r.id = K.fileName(r, now).replace(/\.csv$/, "") + "-" + now.getTime();
  const i = records.findIndex((x) => x.id === r.id);
  const kept = structuredClone(r); delete kept.mode;     // 1.9.0: "adding a section" is a way of working, not part of the record
  if (i >= 0) records[i] = kept; else records.unshift(kept);
  return { name: K.fileName(r, now), kname: K.kuzoFileName(r, now), when: now, replaced: i >= 0, ok: keep(STORE, records) };
}
let msgOn = null;     // the screen a message was given on (1.11.0 F4: it goes when the engineer moves to another screen)
function finishMsg(t) { document.querySelectorAll(".nextrow").forEach((x) => x.remove()); $("#msg").textContent = t; $("#msg").hidden = false; msgOn = screens[cur] && !$("#form").hidden ? screens[cur].id : null; $("#msg").scrollIntoView({ block: "center" }); }
// a short note at the bottom of the screen (e.g. the register opened from the first-open box)
function toast(t) { const d = document.createElement("div"); d.className = "toast"; d.setAttribute("role", "status"); d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 5000); }
function beforeSave(go) {
  const all = probs(), open = K.unresolved(all, rec), notDone = screens.findIndex((_, i) => i !== cur && !stepDone(i));
  if (notDone >= 0 && !open.length) { modal(`<h2 class="t-red">Not finished</h2><p>${esc(screens[notDone].title)} is not complete.</p><div class="row"><button type="button" class="p" data-go-s="${esc(screens[notDone].id)}">Go to it</button></div>`); return; }
  modal(`<h2 class="${open.length ? "t-red" : ""}">${open.length ? "Cannot save yet" : "Save this record?"}</h2>
    ${all.length ? `<p>${open.length ? "Fix these, or give a reason:" : "Problems in this record (saved with it):"}</p>${problemList(all, true)}` : `<p class="okbox">No problems found.</p>`}
    <div class="row"><button type="button" id="m-cancel">Back</button>${open.length ? "" : `<button type="button" class="p" id="m-go">Save</button>`}</div>`, (el) => {
    el.querySelector("#m-cancel").addEventListener("click", closeModal);
    const g = el.querySelector("#m-go"); if (g) g.addEventListener("click", () => { closeModal(); go(); });
  });
}
const photoCount = (r) => (r.cond || []).reduce((t, e) => t + (e.photos || []).length, 0) + (r.photos || []).length;     // 1.11.0 F7: one count everywhere
const secWords = (r) => { const pf = K.previousFiles(r).length, ph = photoCount(r), sf = K.scanFilesExport(r).length;
  return `${K.secCount(r) > 1 ? ` The Kuzo file holds all ${K.secCount(r)} sections of this rope.` : ""}${pf ? ` It names the ${pf} file${pf > 1 ? "s" : ""} saved before it (same record) – open the newest file in Kuzo.` : ""}${ph ? ` ${ph} photo${ph > 1 ? "s" : ""} given as .jpg too.` : ""}${sf ? ` ${sf} scan file${sf > 1 ? "s" : ""} given too, under the basic unit's own names (section and pass in the Kuzo file).` : ""}`; };
// after Save / Share: what to do next, as buttons (UI check 1.5)
function afterSave() {
  $("#save").textContent = "Save again";
  const d = document.createElement("div"); d.className = "row nextrow";
  d.innerHTML = `<button type="button" class="p" data-done="1">Done – back to the records</button>${K.canAddSection(rec) && !rec.mode ? `<button type="button" data-secadd-saved="1">+ Add a section of this rope</button>` : ""}`;
  $("#msg").after(d);
}
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-done]")) { document.querySelectorAll(".nextrow").forEach((x) => x.remove()); const d = load(DRAFT, null); if (d && d.rec && rec && d.rec.id === rec.id && records.some((x) => x.id === rec.id)) keep(DRAFT, null); home(); }     // 1.11.0 F3: Done after a save - nothing left to continue
  if (e.target.closest("[data-secadd-saved]")) { document.querySelectorAll(".nextrow").forEach((x) => x.remove()); const r = records.find((x) => x.id === rec.id); if (r) startSection(K.migrate(r)); }
});
$("#save").addEventListener("click", () => beforeSave(async () => {
  const s = store(rec), files = await recFiles(rec, s.when); chainAdd(rec, files); files.forEach((f) => download(f.name, f.text, f.type)); saveDraft();
  finishMsg(`Saved on this phone${s.replaced ? " (the earlier copy was replaced)" : ""}; ${s.name} and ${s.kname} downloaded.${secWords(rec)}${s.ok ? "" : " WARNING: the phone refused to keep a copy – keep the files."}`); afterSave();
}));
$("#share").addEventListener("click", () => beforeSave(async () => {
  const s = store(rec), files = await recFiles(rec, s.when); chainAdd(rec, files); saveDraft();
  const how = await shareFiles(files, `Rope record ${s.name}`);
  finishMsg(`Saved on this phone${s.replaced ? " (the earlier copy was replaced)" : ""}. ${how === "shared" ? "CSV, Kuzo file and the other files sent to the share sheet." : how === "cancelled" ? "Sharing cancelled." : "Sharing is not available here – the CSV and the Kuzo file were downloaded instead."}${secWords(rec)}`); afterSave();
}));

// ---------------- QR for Kuzo (schema "x-qr") ----------------
let qrState = null;
async function showQr(r) {
  const parts = await K.qrParts(K.kuzoText(r, V.version));
  qrState = { parts, i: 0, auto: true, timer: null, lock: null, photos: hasPhotos(r), title: r.type === "reference" ? r.ref : [r.jobno, r.position].filter(Boolean).join(" – ") };
  $("#calc").hidden = true; $("#home").hidden = true; $("#about").hidden = true; $("#form").hidden = true; $("#bar").hidden = true; $("#qr").hidden = false;
  $("#where").textContent = "QR for Kuzo";
  try { if (navigator.wakeLock) qrState.lock = await navigator.wakeLock.request("screen"); } catch {}
  drawQr(); qrTimer();
}
function qrSvg(text) {
  const q = qrcode(0, "M"); q.addData(text, "Alphanumeric"); q.make();
  const n = q.getModuleCount(), m = 4, W = n + 2 * m; let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
  return `<svg viewBox="0 0 ${W} ${W}" shape-rendering="crispEdges" role="img" aria-label="QR code"><rect width="${W}" height="${W}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
function drawQr() {
  const q = qrState; if (!q) return;
  $("#qrTitle").textContent = q.title || "Rope record";
  $("#qrPart").textContent = `Code ${q.i + 1} of ${q.parts.length}${q.photos ? " · photos are in the Kuzo file only, not in the QR codes" : ""}`;
  $("#qrCode").innerHTML = qrSvg(q.parts[q.i]);
  $("#qrAuto").textContent = q.auto ? "Stop auto (every 2 s)" : "Auto every 2 s";
}
function qrTimer() { const q = qrState; if (!q) return; clearInterval(q.timer); if (q.auto && q.parts.length > 1) q.timer = setInterval(() => { q.i = (q.i + 1) % q.parts.length; drawQr(); }, 2000); }
function closeQr() { if (qrState) { clearInterval(qrState.timer); try { qrState.lock && qrState.lock.release(); } catch {} } qrState = null; $("#qr").hidden = true; home(); }
$("#qrNext").addEventListener("click", () => { const q = qrState; if (!q) return; q.i = (q.i + 1) % q.parts.length; drawQr(); qrTimer(); });
$("#qrPrev").addEventListener("click", () => { const q = qrState; if (!q) return; q.i = (q.i - 1 + q.parts.length) % q.parts.length; drawQr(); qrTimer(); });
$("#qrAuto").addEventListener("click", () => { const q = qrState; if (!q) return; q.auto = !q.auto; drawQr(); qrTimer(); });
$("#qrClose").addEventListener("click", closeQr);
document.addEventListener("visibilitychange", async () => { if (qrState && document.visibilityState === "visible" && navigator.wakeLock) { try { qrState.lock = await navigator.wakeLock.request("screen"); } catch {} } });

// ---------------- home and About ----------------
function startRecord(r) {
  const now = `${today()}T${stamp().slice(-5)}`;
  rec = { ...r, date: today(), insp_at: now, inspDefault: now, reasons: {}, ovr: {}, reach: 0, auto: { ...(r.auto || {}) }, changes: {}, nsec: 1, cond: [], photos: [] };   // 1.9.0: section 1 of the rope
  // 1.10.0 (UI check): the answers carried from the set-up calculator say so beside their box
  rec.carried = Object.fromEntries(Object.entries(r).filter(([k, v]) => !["type", "reasons", "ovr", "reach", "auto", "changes"].includes(k) && typeof v === "string" && v.trim() !== ""));
  const eng = load(ENGINEER, "");
  if (eng && !rec.engineer) { rec.engineer = eng; rec.auto.engineer = eng; }
  cur = 0; popped.clear(); $("#msg").hidden = true; $("#calc").hidden = true; $(".banner").textContent = "Site checklist – not a report"; draw(); scrollTo(0, 0);
}
// 1.7.0 item 3: one flow - "New record" opens the set-up calculator; its "Start the record" buttons start the record.
function newRecord() { document.dispatchEvent(new CustomEvent("rr:calc")); }
document.addEventListener("rr:start", (e) => startRecord(e.detail));
function home() {
  $("#qr").hidden = true;
  $("#home").hidden = false; $("#about").hidden = true; $("#form").hidden = true; $("#bar").hidden = true; $("#msg").hidden = true; $("#probs").hidden = true;
  $("#where").textContent = "Acumen MRT – site checklist";
  let d = load(DRAFT, null);
  // 1.11.0 F3: compared with the keys in one order (a section save kept "mode" in another place, so "Continue" showed)
  const strip = (r) => { const x = { ...r }; for (const k of ["reach", "savedAt", "mode", "appVersion", "kzChain"]) delete x[k]; const o = (v) => (Array.isArray(v) ? v.map(o) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, o(v[k])])) : v); return JSON.stringify(o(x)); };
  if (d && d.rec && d.rec.id) { const s = records.find((x) => x.id === d.rec.id); if (s && strip(s) === strip(d.rec)) d = null; }
  $("#cont").hidden = !(d && d.rec);
  if (d && d.rec) $("#cont").textContent = `Continue: ${d.rec.type === "reference" ? d.rec.ref || "reference rope" : [d.rec.jobno, d.rec.position].filter(Boolean).join(" – ") || "site rope"}${d.rec.mode ? ` – section ${d.rec.mode}` : ""}`;
  $("#list").innerHTML = records.length ? records.map((r, i) => `<li><div><b>${esc(r.type === "reference" ? r.ref : [r.jobno, r.position].filter(Boolean).join(" – "))}</b>
    <small>${esc(r.type === "reference" ? "Reference rope" : "Site rope")} · ${esc(r.date)} · ${esc(r.engineer)} · ${esc(r.dnom)} mm${K.secCount(r) > 1 ? ` · ${K.secCount(r)} sections` : ""}${(r.cond || []).length ? ` · ${r.cond.length} condition entr${r.cond.length > 1 ? "ies" : "y"}` : ""}${photoCount(r) ? ` · ${photoCount(r)} photo${photoCount(r) > 1 ? "s" : ""}` : ""}${K.scanFilesOf(r).length ? ` · ${K.scanFilesOf(r).length} scan file${K.scanFilesOf(r).length > 1 ? "s" : ""}` : ""}</small></div>
    <span class="rb"><button type="button" data-edit="${i}">Edit</button>${K.canAddSection(r) ? `<button type="button" data-addsec="${i}">Add section</button>` : ""}<button type="button" data-csv="${i}">Files</button><button type="button" data-share="${i}">Share</button><button type="button" data-qr="${i}">QR for Kuzo</button></span></li>`).join("")
    : "<li class='none'>No records on this phone yet.</li>";
  $("#all").hidden = !records.length;
  scrollTo(0, 0);
}
function about() {
  $("#home").hidden = true; $("#about").hidden = false; $("#form").hidden = true; $("#bar").hidden = true; $("#probs").hidden = true;
  $("#where").textContent = "About";
  const P = K.PROCEDURE;
  $("#aboutBody").innerHTML = `<p><b>Rope Record Checklist ${esc(V.version)}</b> · ${esc(V.date)}</p>${TEST_BUILD ? `<p class="stop">${esc(TEST_BUILD)}</p>` : ""}
    <dl class="about"><dt>Procedure followed</dt><dd>${esc(P.doc)}<br><small>${esc(P.file)}<br>SHA-256 ${esc(P.sha256)}</small></dd>
    <dt>LF threshold</dt><dd>Recorded as entered, not checked by Rope Record; Kuzo checks it. Rule set: ${esc(K.LF_RULESETS[K.LF_RULESET].name)}</dd>
    <dt>Kuzo link</dt><dd>Save and Share give the CSV, a .kuzo.json file (rope-record-schema-v1), the photos and the scan files; "QR for Kuzo" shows the same record as QR codes (without photos or scan files).</dd>
    <dt>Equipment register on this phone</dt><dd>${reg.status === "open" ? `Open – ${esc(regDoc())}. Head model, serial and basic unit are filled in from it.<br><button type="button" class="wide" data-regforget="1">Forget the passcode on this phone</button>`
      : reg.status === "none" ? "Not in this version – head serial and basic unit are typed from the plates." : `${reg.status === "stale" ? "The company passcode has changed – type the new one." : "Locked – type the company passcode once."}${regBox()}`}</dd>
    ${K.SOURCES.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join("")}</dl>
    <p class="note">Records stay on this phone. This is a site checklist, not a report. Files for Kuzo keep the name "Rope Record" (rope-record-schema-v1).</p>
    <p class="note">© 2026 Acumen Safety – for Acumen MRT engineers. Open-source parts (QR code generator, Tesseract.js text reader, pdf.js PDF reader): their terms are in the app's vendor/ folder.</p>`;
  scrollTo(0, 0);
}
$("#newsite").addEventListener("click", newRecord);
$("#newref").addEventListener("click", newRecord);
$("#aboutBtn").addEventListener("click", about);
$("#aboutBack").addEventListener("click", home);
$("#cont").addEventListener("click", () => { const d = load(DRAFT, null); if (!d) return; rec = K.migrate(d.rec); rec.reasons = rec.reasons || {}; rec.ovr = rec.ovr || {}; cur = d.cur || 0; draw(); });
$("#list").addEventListener("click", async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  const r = K.migrate(records[+(b.dataset.edit ?? b.dataset.csv ?? b.dataset.share ?? b.dataset.qr ?? b.dataset.addsec)]);
  if (b.dataset.addsec != null) { startSection(r); return; }
  if (b.dataset.edit != null) { rec = structuredClone(r); delete rec.mode; screens = SCREENS(rec); rec.reach = screens.length - 1; cur = 0; popped.clear(); draw(); finishMsg(`Editing ${b.closest("li").querySelector("b").textContent}. Save again to replace the stored copy.`); }
  if (b.dataset.csv != null) (await recFiles(r, new Date(r.savedAt))).forEach((f) => download(f.name, f.text, f.type));
  if (b.dataset.share != null) await shareFiles(await recFiles(r, new Date(r.savedAt)), "Rope record");
  if (b.dataset.qr != null) showQr(r);
});
const allName = () => `rope-records_${today()}.csv`;
$("#allcsv").addEventListener("click", () => download(allName(), K.csvOf(records)));
$("#allshare").addEventListener("click", () => share(allName(), K.csvOf(records), "Rope records"));

let deferred = null;
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; $("#install").hidden = false; });
$("#install").addEventListener("click", async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $("#install").hidden = true; });
addEventListener("appinstalled", () => { $("#install").hidden = true; });

// 1.11.0 F5 (review Q3, not ruled yet): no working text on any screen - "owner's ruling D2", "Owner's answer 30-Nov-2026 (…)",
// "(owner 27-Nov-2026)" and the like are taken out of what is drawn (cards, sources, pop-ups, About, the calculator); they
// stay in the code, the CSV and the Kuzo file. Typed boxes and the text read from a document are never touched.
const WORK_RE = K.WORK_RE, scrubText = K.scrubWork;
function scrub(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement && n.parentElement.closest("textarea, input, .ocrtext, .typed") ? NodeFilter.FILTER_REJECT : WORK_RE.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP) });
  const ns = []; while (w.nextNode()) ns.push(w.currentNode); for (const n of ns) { const t = scrubText(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t; }
}
new MutationObserver((ms) => { for (const m of ms) { if (m.type === "characterData") { if (m.target.parentElement) scrub(m.target.parentElement); } else for (const n of m.addedNodes) if (n.nodeType === 1) scrub(n); else if (n.nodeType === 3 && n.parentElement) scrub(n.parentElement); } })
  .observe(document.body, { childList: true, subtree: true, characterData: true });
scrub(document.body);

$("#ver").textContent = `Rope Record Checklist version ${V.version} · ${V.date}`;   // 1.8.0 item 6: no "copy" / "held" wording on screen
records = load(STORE, []); if (!Array.isArray(records)) records = []; records = records.map(K.migrate);
home();
loadRegister().then(() => { if (rec && !$("#form").hidden) draw(); document.dispatchEvent(new CustomEvent("rr:reg")); regFirstAsk(); });
if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
