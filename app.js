// ==========================================================
// Legends School & Kindergarten — app.js (Final Complete Version)
// ==========================================================

const SUPABASE_URL = "https://ndjfaqwysaqsetpxjpjd.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_1XE0geNYGP_gX1TSxY4xhw_GC_L8hqb";
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

function getSavedLang() {
  try {
    const saved = localStorage.getItem("legends_lang");
    if (saved && UI_TEXT[saved]) return saved;
  } catch (_) {}
  return "ar";
}

const state = {
  lang: getSavedLang(),
  section: "dashboard",
  user: null,
  role: null,
  email: null,
  passHash: null,
  recoveryEmail: null
};
// ==========================================================
// Auto Logout on Inactivity (5 minutes)
// ==========================================================
let _inactivityTimer = null;
const INACTIVITY_LIMIT_MS = 5 * 60 * 1000; // 5 دقائق

function resetInactivityTimer() {
  if (_inactivityTimer) clearTimeout(_inactivityTimer);
  if (!state.user) return;

  _inactivityTimer = setTimeout(() => {
    if (state.user) {
      console.log("Auto logout: inactivity limit reached (5 min)");
      alert("انتهت مدة الخمول (5 دقائق). سيتم تسجيل الخروج تلقائياً.");
      logout();
    }
  }, INACTIVITY_LIMIT_MS);
}

function attachInactivityListeners() {
  ["mousemove", "mousedown", "keydown", "touchstart", "scroll", "click"].forEach((evt) => {
    document.addEventListener(evt, resetInactivityTimer, { passive: true });
  });
}

const SECTIONS = [
  "dashboard", "students", "teachers", "parents", "stages", "subjects",
  "schedule", "attendance", "exams", "finance", "expenses", "budget",
  "reports", "certificates", "users", "myAccount"
];

function T() {
  return UI_TEXT[state.lang] || UI_TEXT.ar;
}

function isAdmin() {
  return String(state.role || "").trim().toLowerCase() === "admin";
}

function syncAuthView(isAuthenticated) {
  const authenticated = Boolean(isAuthenticated);
  document.body.classList.toggle("is-authenticated", authenticated);
  const loginView = document.getElementById("loginView");
  const appView = document.getElementById("appView");
  if (authenticated) {
    loginView?.classList.add("hidden");
    appView?.classList.remove("hidden");
  } else {
    appView?.classList.add("hidden");
    loginView?.classList.remove("hidden");
  }
}

// ==========================================================
// Core Helpers
// ==========================================================
function populateAcademicYears() {
  const select = document.getElementById("yearSelect");
  if (!select) return;
  const now = new Date();
  const curYear = now.getFullYear();
  const curMonth = now.getMonth() + 1;
  const activeStartYear = curMonth >= 7 ? curYear : curYear - 1;
  const currentAcademicYear = `${activeStartYear}-${activeStartYear + 1}`;
  const startYear = 2025;
  const endYear = Math.max(2028, activeStartYear + 3);
  const previousVal = select.value;
  select.innerHTML = "";
  for (let y = startYear; y <= endYear; y++) {
    const label = `${y}-${y + 1}`;
    const opt = document.createElement("option");
    opt.value = label;
    opt.textContent = label;
    if (previousVal ? label === previousVal : label === currentAcademicYear) opt.selected = true;
    select.appendChild(opt);
  }
}

function getYear() {
  const el = document.getElementById("yearSelect");
  return el && el.value ? el.value : "2026-2027";
}

function formatDateTimeCustom(input = new Date(), lang = state.lang) {
  if (!input) return "";
  const dateObj = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(dateObj.getTime())) return String(input);
  const day = dateObj.getDate();
  const month = dateObj.getMonth() + 1;
  const year = dateObj.getFullYear();
  let hours = dateObj.getHours();
  const minutes = String(dateObj.getMinutes()).padStart(2, "0");
  const isPM = hours >= 12;
  const period = lang === "en" ? (isPM ? "PM" : "AM") : (isPM ? "م" : "ص");
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return `${day}/${month}/${year} -${hours}:${minutes} ${period}`;
}

function stageLabel(st) {
  const t = T();
  if (st === "kg") return t.stageKg;
  if (st === "primary") return t.stagePri;
  if (st === "high") return t.stageHigh;
  if (st === "all") return t.allStages;
  return st || "";
}

function cleanSubjectName(rawSubj) {
  const t = T();
  return String(rawSubj || "")
    .replace(` (${t.term1})`, "")
    .replace(` (${t.term2})`, "")
    .replace(" (الفصل الأول)", "")
    .replace(" (الفصل الثاني)", "")
    .replace(" (خولی یەکەم)", "")
    .replace(" (خولی دووەم)", "")
    .replace(" (First Term)", "")
    .replace(" (Second Term)", "")
    .trim();
}

function isSecondTermSubject(rawSubj) {
  const t = T();
  const s = String(rawSubj || "");
  return (
    s.includes(`(${t.term2})`) ||
    s.includes("(الفصل الثاني)") ||
    s.includes("(خولی دووەم)") ||
    s.includes("(Second Term)")
  );
}

async function sha256Hex(text) {
  const enc = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-256", enc);
  return Array.from(new Uint8Array(hashBuffer)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function logAction(action, details = "") {
  if (!state.user) return;
  await sb.from("audit_log").insert({
    timestamp: formatDateTimeCustom(new Date(), state.lang),
    username: state.user,
    action,
    details
  });
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildStudentLookupMap(students = []) {
  const map = new Map();
  (students || []).forEach((s) => map.set(Number(s.id), s));
  return map;
}

function localizeRow(row) {
  const t = T();
  const out = {};
  for (const [k, v] of Object.entries(row || {})) {
    const colKey = "col_" + k;
    let val = v === null || v === undefined ? "" : v;
    if (k === "stage") val = stageLabel(val);
    if (k === "created_at" && val !== "") val = formatDateTimeCustom(val, state.lang);
    out[t[colKey] || k] = val;
  }
  return out;
}

function renderTable(rows) {
  if (!rows || rows.length === 0) return `<p style="color:#64748b;margin:8px 0;">—</p>`;
  const localized = rows.map(localizeRow);
  const headers = Object.keys(localized[0]);
  const thead = headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");
  const tbody = localized.map((r) => "<tr>" + headers.map((h) => `<td>${escapeHtml(r[h])}</td>`).join("") + "</tr>").join("");
  return `<div class="table-wrap"><table><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table></div>`;
}

function getSearchCriteria(prefix) {
  const q = (document.getElementById(`${prefix}SearchQ`)?.value || "").trim().toLowerCase();
  const phone = (document.getElementById(`${prefix}SearchPhone`)?.value || "").trim().toLowerCase();
  const stage = document.getElementById(`${prefix}SearchStage`)?.value || "all";
  const grade = (document.getElementById(`${prefix}SearchGrade`)?.value || "").trim().toLowerCase();
  return { q, phone, stage, grade };
}

function matchesSearchCriteria(studentLike, criteria) {
  const { q, phone, stage, grade } = criteria;
  const st = studentLike || {};
  const nameVal = String(st.full_name || st.student_name || "").toLowerCase();
  const parentVal = String(st.parent_name || "").toLowerCase();
  const phoneVal = String(st.phone || "").toLowerCase();
  const stageVal = String(st.stage || "").toLowerCase();
  const stageTxt = String(stageLabel(st.stage || "")).toLowerCase();
  const gradeVal = String(st.grade || "").toLowerCase();
  const idVal = String(st.id || st.student_id || "").toLowerCase();
  if (stage !== "all" && stageVal !== stage.toLowerCase()) return false;
  if (grade && !gradeVal.includes(grade)) return false;
  if (phone && !phoneVal.includes(phone)) return false;
  if (
    q &&
    !nameVal.includes(q) &&
    !parentVal.includes(q) &&
    !phoneVal.includes(q) &&
    !stageVal.includes(q) &&
    !stageTxt.includes(q) &&
    !gradeVal.includes(q) &&
    !idVal.includes(q)
  ) {
    return false;
  }
  return true;
}

// ==========================================================
// UI & Language
// ==========================================================
function setLanguage(lang) {
  state.lang = UI_TEXT[lang] ? lang : "ar";
  try {
    localStorage.setItem("legends_lang", state.lang);
  } catch (_) {}
  applyLanguage(state.lang);
  if (state.user) {
    renderNav();
    refreshCurrentSection();
  }
}

function applyLanguage(lang = state.lang) {
  state.lang = UI_TEXT[lang] ? lang : "ar";
  const t = T();
  document.documentElement.lang = state.lang;
  document.documentElement.dir = t.dir;
  document.body.style.direction = t.dir;

  document.querySelectorAll(".lang-btn").forEach((btn) => {
    const txt = btn.textContent.trim();
    const isMatch =
      (state.lang === "ar" && (txt === "عربي" || txt === "عربی")) ||
      (state.lang === "ku" && (txt === "كردي" || txt === "کوردی")) ||
      (state.lang === "en" && txt.toLowerCase() === "english");
    btn.classList.toggle("active", isMatch);
  });

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setText("loginSchoolName", t.schoolName);
  setText("loginSchoolSub", t.schoolSub);
  setText("loginHeading", t.loginTitle);
  setText("lblUsername", t.username);
  setText("lblPassword", t.password);
  setText("loginSubmitBtn", t.loginBtn);
  setText("forgotPassLinkBtn", t.forgotPassLink);
  setText("forgotHeading", t.forgotHeading);
  setText("forgotDesc", t.forgotDesc);
  setText("lblForgotEmail", t.email);
  setText("sendResetLinkBtn", t.sendResetLinkBtn);
  setText("backToLoginBtn1", t.backToLogin);
  setText("backToLoginBtn2", t.backToLogin);
  setText("recoveryHeading", t.recoveryHeading);
  setText("lblRecNewPass", t.recNewPass);
  setText("lblRecConfirmPass", t.recConfirmPass);
  setText("saveRecPassBtn", t.saveRecPassBtn);
  setText("navTitleLabel", t.navTitle);
  setText("lblYear", t.year);
  setText("changeMyPassTopBtn", t.changeMyPassBtn);
  setText("logoutBtn", t.logout);
  setText("topSchoolName", t.schoolName);
  setText("topSchoolSub", t.schoolSub);

  if (state.user) {
    setText("currentUserBadge", `👤 ${state.user}`);
    setText("currentRoleBadge", isAdmin() ? t.roleAdmin : t.roleUser);
  }
}

function renderNav() {
  const t = T();
  const wrap = document.getElementById("navButtons");
  if (!wrap) return;
  wrap.innerHTML = "";
  SECTIONS.forEach((sec) => {
    if (sec === "users" && !isAdmin()) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "nav-btn" + (state.section === sec ? " active" : "");
    btn.textContent = (state.section === sec ? "▶ " : "") + (t[sec] || sec);
    btn.onclick = () => {
      state.section = sec;
      renderNav();
      refreshCurrentSection();
    };
    wrap.appendChild(btn);
  });
}

function openSelfPasswordSection() {
  state.section = "myAccount";
  renderNav();
  refreshCurrentSection();
}

// ==========================================================
// Auth & Recovery
// ==========================================================
function showLoginBox() {
  document.getElementById("loginBox")?.classList.remove("hidden");
  document.getElementById("forgotPassBox")?.classList.add("hidden");
  document.getElementById("recoveryResetBox")?.classList.add("hidden");
  const errEl = document.getElementById("loginError");
  if (errEl) errEl.textContent = "";
}

function showForgotPasswordBox() {
  document.getElementById("loginBox")?.classList.add("hidden");
  document.getElementById("forgotPassBox")?.classList.remove("hidden");
  document.getElementById("recoveryResetBox")?.classList.add("hidden");
  const msgEl = document.getElementById("forgotMsg");
  if (msgEl) msgEl.textContent = "";
}

function showRecoveryResetBox(email) {
  state.recoveryEmail = email || "";
  syncAuthView(false);
  document.getElementById("loginBox")?.classList.add("hidden");
  document.getElementById("forgotPassBox")?.classList.add("hidden");
  document.getElementById("recoveryResetBox")?.classList.remove("hidden");
  const infoEl = document.getElementById("recoveryUserInfo");
  if (infoEl) infoEl.textContent = email ? `📧 ${email}` : "";
}

function logout() {
  if (_inactivityTimer) clearTimeout(_inactivityTimer);
  state.user = null;
  state.user = null;
  state.role = null;
  state.email = null;
  state.passHash = null;
  syncAuthView(false);
  showLoginBox();
  const passEl = document.getElementById("loginPass");
  if (passEl) passEl.value = "";
}

document.getElementById("loginForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const t = T();
  const u = (document.getElementById("loginUser")?.value || "").trim();
  const p = document.getElementById("loginPass")?.value || "";
  const errEl = document.getElementById("loginError");
  if (errEl) errEl.textContent = "";

  const hashed = await sha256Hex(p);
  const { data, error } = await sb.rpc("verify_app_login", {
    p_username: u,
    p_password_hash: hashed
  });
  const row = Array.isArray(data) ? data[0] : data;
  if (error || !row) {
    if (errEl) errEl.textContent = t.wrongCreds;
    return;
  }

  const authEmail = (row.email && String(row.email).trim()) || `${u}@legends-gmail.com`;

  const { data: authData, error: authError } = await sb.auth.signInWithPassword({
    email: authEmail,
    password: p
  });
  if (authError || !authData?.session) {
    if (errEl) errEl.textContent = authError?.message || "تعذر إنشاء جلسة المصادقة الآمنة.";
    return;
  }

  state.user = row.username;
  state.role = row.role;
  state.email = row.email || authEmail;
  state.passHash = hashed;
  state.section = "dashboard";

  syncAuthView(true);

    attachInactivityListeners();
  resetInactivityTimer();

  populateAcademicYears();
  applyLanguage(state.lang);
  renderNav();
  await logAction("LOGIN", "Logged in");
  await refreshCurrentSection();
});

document.getElementById("forgotPassForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const t = T();
  const emailVal = (document.getElementById("forgotEmailInput")?.value || "").trim();
  const msgEl = document.getElementById("forgotMsg");
  if (!msgEl) return;
  msgEl.style.color = "#64748b";
  msgEl.textContent = "⏳ ...";

  const redirectUrl = window.location.origin + window.location.pathname;
  const { error } = await sb.auth.resetPasswordForEmail(emailVal, { redirectTo: redirectUrl });

  if (error) {
    msgEl.style.color = "#dc2626";
    msgEl.textContent = error.message;
    return;
  }

  msgEl.style.color = "#059669";
  msgEl.textContent = t.resetLinkSent;
});

document.getElementById("recoveryResetForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const t = T();
  const p1 = document.getElementById("recNewPass")?.value || "";
  const p2 = document.getElementById("recConfirmPass")?.value || "";
  const msgEl = document.getElementById("recoveryMsg");
  if (!msgEl) return;

  if (p1 !== p2) {
    msgEl.style.color = "#dc2626";
    msgEl.textContent = t.passMismatch;
    return;
  }

  const { data: sessionData } = await sb.auth.getSession();
  const targetEmail = state.recoveryEmail || sessionData?.session?.user?.email || "";
  if (!targetEmail) {
    msgEl.style.color = "#dc2626";
    msgEl.textContent = t.sessionExpiredText;
    return;
  }

  try {
  await sb.auth.updateUser({ password: p1 });
} catch (_) {}
  const newHash = await sha256Hex(p1);
  const { data: updatedUsername, error: rpcErr } = await sb.rpc("reset_password_by_email", {
    p_email: targetEmail,
    p_new_hash: newHash
  });

  if (rpcErr || !updatedUsername) {
    msgEl.style.color = "#dc2626";
    msgEl.textContent = rpcErr ? rpcErr.message : t.emailNotFound;
    return;
  }

  await sb.auth.signOut().catch(() => {});
  msgEl.style.color = "#059669";
  msgEl.textContent = `${t.passChangedSuccess} (👤 ${updatedUsername})`;
  const n1 = document.getElementById("recNewPass");
  const n2 = document.getElementById("recConfirmPass");
  if (n1) n1.value = "";
  if (n2) n2.value = "";
});

sb.auth.onAuthStateChange((event, session) => {
  if (event === "PASSWORD_RECOVERY" && session?.user?.email) {
    showRecoveryResetBox(session.user.email);
  }
});

// ==========================================================
// Main Router
// ==========================================================
async function refreshCurrentSection() {
  const area = document.getElementById("contentArea");
  if (!area) return;
  area.innerHTML = `<div class="card-box">⏳ ...</div>`;
  if (state.section === "dashboard") await renderDashboard(area);
  else if (state.section === "students") await renderStudents(area);
  else if (state.section === "teachers") await renderTeachers(area);
  else if (state.section === "parents") await renderParents(area);
  else if (state.section === "stages") await renderStages(area);
  else if (state.section === "subjects") await renderSubjects(area);
  else if (state.section === "schedule") await renderSchedule(area);
  else if (state.section === "attendance") await renderAcademicSection(area, "attendance");
  else if (state.section === "exams") await renderAcademicSection(area, "exams");
  else if (state.section === "finance") await renderFinance(area);
  else if (state.section === "expenses") await renderExpenses(area);
  else if (state.section === "budget") await renderBudget(area);
  else if (state.section === "reports") await renderReports(area);
  else if (state.section === "certificates") await renderCertificates(area);
  else if (state.section === "users") await renderUsers(area);
  else if (state.section === "myAccount") await renderMyAccount(area);
}

// ==========================================================
// Dashboard & Account
// ==========================================================
async function renderDashboard(area) {
  const t = T();
  const yr = getYear();
  const [{ data: stData }, { data: txData }, { data: tcData }, { data: acData }] = await Promise.all([
    sb.from("students").select("*").eq("academic_year", yr),
    sb.from("transactions").select("*").eq("academic_year", yr),
    sb.from("teachers").select("*").eq("academic_year", yr),
    sb.from("academic_records").select("*").eq("academic_year", yr)
  ]);
  const students = stData || [];
  const txs = txData || [];
  const teachers = tcData || [];
  const acads = acData || [];
  const income = txs.filter((x) => x.t_type === "income").reduce((s, x) => s + Number(x.amount || 0), 0);
  const totalFee = students.reduce((s, x) => s + Number(x.tuition_fee || 0), 0);
  const totalPaid = students.reduce((s, x) => s + Number(x.paid_amount || 0), 0);
  const rem = Math.max(0, totalFee - totalPaid);
  const todayStr = new Date().toISOString().slice(0, 10);
  const absentToday = acads.filter(
    (a) => String(a.rec_date) === todayStr && /غائب|نەبوو|absent/i.test(String(a.attendance || ""))
  ).length;
  const kgCnt = students.filter((s) => s.stage === "kg").length;
  const priCnt = students.filter((s) => s.stage === "primary").length;
  const highCnt = students.filter((s) => s.stage === "high").length;

  area.innerHTML = `
    <h2 style="margin-top:0;">${t.dashboard} — ${yr}</h2>
    <div class="kpi-grid">
      <div class="kpi-card" style="background:linear-gradient(135deg,#1d4ed8,#2563eb);"><div class="kpi-title">${t.kpiStudents}</div><div class="kpi-val">${students.length.toLocaleString()}</div><div class="kpi-sub">${t.stageKg}: ${kgCnt} | ${t.stagePri}: ${priCnt} | ${t.stageHigh}: ${highCnt}</div></div>
      <div class="kpi-card" style="background:linear-gradient(135deg,#047857,#10b981);"><div class="kpi-title">${t.kpiTeachers}</div><div class="kpi-val">${teachers.length.toLocaleString()}</div><div class="kpi-sub">${yr}</div></div>
      <div class="kpi-card" style="background:linear-gradient(135deg,#b45309,#f59e0b);"><div class="kpi-title">${t.kpiAbsent}</div><div class="kpi-val">${absentToday.toLocaleString()}</div><div class="kpi-sub">${todayStr}</div></div>
      <div class="kpi-card" style="background:linear-gradient(135deg,#15803d,#22c55e);"><div class="kpi-title">${t.kpiIncome}</div><div class="kpi-val">${income.toLocaleString()}</div><div class="kpi-sub">${t.currency}</div></div>
      <div class="kpi-card" style="background:linear-gradient(135deg,#be123c,#f43f5e);"><div class="kpi-title">${t.kpiRem}</div><div class="kpi-val">${rem.toLocaleString()}</div><div class="kpi-sub">${t.currency}</div></div>
    </div>
    <div class="card-box"><h3 style="margin-top:0;">${t.students}</h3>${renderTable(students.slice(0, 10))}</div>
  `;
}

async function renderMyAccount(area) {
  const t = T();
  area.innerHTML = `
    <h2 style="margin-top:0;">${t.myAccount} — (${escapeHtml(state.user)})</h2>
    <div class="grid-2">
      <div class="card-box">
        <h3 style="margin-top:0;">${t.changeMyPassBtn}</h3>
        <form id="selfChangePassForm">
          <div class="field"><label>${t.currentPassword}</label><input type="password" id="selfCurPass" required /></div>
          <div class="field"><label>${t.newPassword}</label><input type="password" id="selfNewPass" required minlength="4" /></div>
          <div class="field"><label>${t.recConfirmPass}</label><input type="password" id="selfConfPass" required minlength="4" /></div>
          <button type="submit" class="btn-primary">${t.saveBtn}</button>
        </form>
      </div>
    </div>
  `;
  document.getElementById("selfChangePassForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const curP = document.getElementById("selfCurPass").value;
    const newP = document.getElementById("selfNewPass").value;
    const confP = document.getElementById("selfConfPass").value;
    if (newP !== confP) return alert(t.passMismatch);
    const curHash = await sha256Hex(curP);
    const { data: checkRow, error: checkErr } = await sb.rpc("verify_app_login", {
      p_username: state.user,
      p_password_hash: curHash
    });
    if (checkErr || !checkRow || (Array.isArray(checkRow) && !checkRow.length)) return alert(t.wrongCurrentPass);
    const newHash = await sha256Hex(newP);
    await sb.rpc("upsert_app_user_v2", {
      p_admin_username: state.user,
      p_admin_password_hash: curHash,
      p_target_username: state.user,
      p_target_password_hash: newHash,
      p_target_role: state.role
    });

try {
  const { data: updateData, error: updateError } = await sb.auth.updateUser({ password: newP });
  if (updateError) {
    console.error("Auth update failed:", updateError.message);
    alert("تم تحديث كلمة المرور في النظام، ولكن فشل تحديث جلسة المصادقة: " + updateError.message);
  } else {
    console.log("Auth update success:", updateData);
  }
} catch (err) {
  console.log("Auth update note:", err?.message);
}

    state.passHash = newHash;
    alert(t.userPassChanged);
    e.target.reset();
  });
}

// ==========================================================
// Students Section (Edit/Delete Restricted to Admin)
// ==========================================================
function renderStudentsTableWithActions(rows) {
  const t = T();
  if (!rows || !rows.length) return `<p style="color:#64748b;margin:8px 0;">—</p>`;
  if (!isAdmin()) return renderTable(rows);

  const localized = rows.map(localizeRow);
  const headers = Object.keys(localized[0]);
  const thead = `<th>${escapeHtml(t.actionsCol)}</th>` + headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");
  const tbody = rows
    .map((rawRow, idx) => {
      const locRow = localized[idx];
      const cells = headers.map((h) => `<td>${escapeHtml(locRow[h])}</td>`).join("");
      return `<tr><td><button type="button" class="btn-secondary" style="padding:4px 10px;font-size:12px;" onclick="openEditStudent(${rawRow.id})">${escapeHtml(t.editBtn)}</button><button type="button" class="btn-danger" style="padding:4px 10px;font-size:12px;margin-inline-start:6px;" onclick="deleteStudent(${rawRow.id})">${escapeHtml(t.deleteBtn)}</button></td>${cells}</tr>`;
    })
    .join("");
  return `<div class="table-wrap"><table><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table></div>`;
}

async function renderStudents(area) {
  const t = T();
  const yr = getYear();
  const { data } = await sb.from("students").select("*").eq("academic_year", yr).order("id", { ascending: false });
  const students = (data || []).map((s) => ({
    ...s,
    remaining: Math.max(0, Number(s.tuition_fee || 0) - Number(s.paid_amount || 0))
  }));
  window._allStudents = students;
  window._studentsArea = area;
  const quickOptions = students
    .map((s) => `<option value="${s.id}">#${s.id} — ${escapeHtml(s.full_name)} (${escapeHtml(s.grade)}/${escapeHtml(s.section)})</option>`)
    .join("");

  const adminQuickActionsHtml = isAdmin()
    ? `
    <div class="card-box">
      <h3>${t.editBtn} / ${t.deleteBtn}</h3>
      <div class="grid-2">
        <div class="field"><label>${t.students}</label><select id="quickStudentSelect">${quickOptions}</select></div>
        <div style="display:flex;align-items:flex-end;gap:8px;margin-bottom:10px;">
          <button type="button" class="btn-primary" onclick="openEditStudent(document.getElementById('quickStudentSelect').value)">${t.editBtn}</button>
          <button type="button" class="btn-danger" onclick="deleteStudent(document.getElementById('quickStudentSelect').value)">${t.deleteBtn}</button>
        </div>
      </div>
    </div>
    <div id="editStudentBox" class="card-box hidden"></div>
    `
    : "";

  area.innerHTML = `
    <h2>${t.students} — ${yr}</h2>
    <div class="card-box">
      <h3>${t.addStudentBtn}</h3>
      <form id="addStudentForm">
        <div class="grid-3">
          <div class="field"><label>${t.fullName}</label><input id="stName" required /></div>
          <div class="field"><label>${t.parentName}</label><input id="stParent" /></div>
          <div class="field"><label>${t.phone}</label><input id="stPhone" /></div>
        </div>
        <div class="grid-4">
          <div class="field"><label>${t.kpiStages}</label><select id="stStage"><option value="kg">${t.stageKg}</option><option value="primary">${t.stagePri}</option><option value="high">${t.stageHigh}</option></select></div>
          <div class="field">
            <label>${t.grade}</label>
            <select id="stGrade">
              <optgroup label="${escapeHtml(t.stageKg)}">
                <option value="KG1">KG 1</option>
                <option value="KG2">KG 2</option>
              </optgroup>
              <optgroup label="${escapeHtml(t.stagePri)}">
                <option value="Grade 1">${escapeHtml(t.grade1)}</option>
                <option value="Grade 2">${escapeHtml(t.grade2)}</option>
                <option value="Grade 3">${escapeHtml(t.grade3)}</option>
                <option value="Grade 4">${escapeHtml(t.grade4)}</option>
                <option value="Grade 5">${escapeHtml(t.grade5)}</option>
                <option value="Grade 6">${escapeHtml(t.grade6)}</option>
                <option value="Grade 7">${escapeHtml(t.grade7)}</option>
                <option value="Grade 8">${escapeHtml(t.grade8)}</option>
                <option value="Grade 9">${escapeHtml(t.grade9)}</option>
              </optgroup>
              <optgroup label="${escapeHtml(t.stageHigh)}">
                <option value="Grade 10 - Scientific">${escapeHtml(t.grade10Sci)}</option>
                <option value="Grade 10 - Literary">${escapeHtml(t.grade10Lit)}</option>
                <option value="Grade 11 - Scientific">${escapeHtml(t.grade11Sci)}</option>
                <option value="Grade 11 - Literary">${escapeHtml(t.grade11Lit)}</option>
                <option value="Grade 12 - Scientific">${escapeHtml(t.grade12Sci)}</option>
                <option value="Grade 12 - Literary">${escapeHtml(t.grade12Lit)}</option>
              </optgroup>
            </select>
          </div>
          <div class="field"><label>${t.section}</label><input id="stSection" value="A" /></div>
          <div class="field"><label>${t.tuitionFee} (${t.currency})</label><input type="number" id="stFee" value="1500000" min="0" /></div>
        </div>
        <button type="submit" class="btn-primary">${t.addStudentBtn}</button>
      </form>
    </div>
    ${adminQuickActionsHtml}
    <div class="card-box">
      <h3>${t.searchPlaceholder}</h3>
      <div class="grid-4">
        <div class="field"><label>${t.searchPlaceholder}</label><input id="stSearch" oninput="filterStudentsTable()" placeholder="${t.searchPlaceholder}" /></div>
        <div class="field">
          <label>${t.kpiStages}</label>
          <select id="stFilterStage" onchange="updateStudentFilterDropdowns(); filterStudentsTable();">
            <option value="all">${t.allStages}</option>
            <option value="kg">${t.stageKg}</option>
            <option value="primary">${t.stagePri}</option>
            <option value="high">${t.stageHigh}</option>
          </select>
        </div>
        <div class="field">
          <label>${t.grade}</label>
          <select id="stFilterGrade" onchange="filterStudentsTable()">
            <option value="all">الكل</option>
          </select>
        </div>
        <div class="field">
          <label>${t.section || "الشعبة"}</label>
          <select id="stFilterSection" onchange="filterStudentsTable()">
            <option value="all">الكل</option>
          </select>
        </div>
      </div>
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;margin-top:10px;">
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn-secondary" onclick="exportStudentsExcel()">${t.exportExcelBtn || "Excel"}</button>
          <button type="button" class="btn-secondary" onclick="exportStudentsPDF()">${t.exportPdfBtn || "PDF"}</button>
          <button type="button" class="btn-primary no-print" onclick="window.print()">${t.printBtn || "طباعة"}</button>
        </div>
      </div>
      <div id="studentsTableContainer">${renderStudentsTableWithActions(students)}</div>
    </div>
  `;

  document.getElementById("addStudentForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    await sb.from("students").insert({
      academic_year: yr,
      full_name: document.getElementById("stName").value,
      parent_name: document.getElementById("stParent").value,
      phone: document.getElementById("stPhone").value,
      stage: document.getElementById("stStage").value,
      grade: document.getElementById("stGrade").value,
      section: document.getElementById("stSection").value,
      tuition_fee: Number(document.getElementById("stFee").value),
      paid_amount: 0
    });
    await logAction("ADD_STUDENT", document.getElementById("stName").value);
    await renderStudents(area);
  });

  updateStudentFilterDropdowns();
}

function updateStudentFilterDropdowns() {
  const stage = document.getElementById("stFilterStage")?.value || "all";
  const gradeSelect = document.getElementById("stFilterGrade");
  const sectionSelect = document.getElementById("stFilterSection");
  if (!gradeSelect || !sectionSelect) return;

  const students = window._allStudents || [];
  const filteredByStage = students.filter(s => stage === "all" || s.stage === stage);

  const availableGrades = [...new Set(filteredByStage.map(s => s.grade).filter(Boolean))];
  const currentGrade = gradeSelect.value;
  gradeSelect.innerHTML = `<option value="all">الكل</option>` +
    availableGrades.map(g => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`).join("");
  if (availableGrades.includes(currentGrade)) gradeSelect.value = currentGrade;

  const availableSections = [...new Set(filteredByStage.map(s => s.section).filter(Boolean))];
  const currentSection = sectionSelect.value;
  sectionSelect.innerHTML = `<option value="all">الكل</option>` +
    availableSections.map(sec => `<option value="${escapeHtml(sec)}">${escapeHtml(sec)}</option>`).join("");
  if (availableSections.includes(currentSection)) sectionSelect.value = currentSection;
}

function getFilteredStudents() {
  const q = (document.getElementById("stSearch")?.value || "").toLowerCase();
  const st = document.getElementById("stFilterStage")?.value || "all";
  const gr = document.getElementById("stFilterGrade")?.value || "all";
  const sec = document.getElementById("stFilterSection")?.value || "all";

  return (window._allStudents || []).filter((s) => {
    if (st !== "all" && s.stage !== st) return false;
    if (gr !== "all" && String(s.grade || "").toLowerCase() !== gr.toLowerCase()) return false;
    if (sec !== "all" && String(s.section || "").toLowerCase() !== sec.toLowerCase()) return false;
    if (
      q &&
      !String(s.full_name || "").toLowerCase().includes(q) &&
      !String(s.phone || "").includes(q) &&
      !String(s.parent_name || "").toLowerCase().includes(q)
    ) return false;
    return true;
  });
}

function filterStudentsTable() {
  const c = document.getElementById("studentsTableContainer");
  if (c) c.innerHTML = renderStudentsTableWithActions(getFilteredStudents());
}

function exportStudentsExcel() {
  const rows = getFilteredStudents();
  exportToExcel(rows, `legends_students_${getYear()}`);
}

function exportStudentsPDF() {
  const rows = getFilteredStudents();
  exportToPDF(rows, `${T().students} — ${getYear()}`);
}

function openEditStudent(studentId) {
  if (!isAdmin()) return alert(T().adminOnlyText);
  const t = T();
  const s = (window._allStudents || []).find((x) => Number(x.id) === Number(studentId));
  if (!s) return;
  const box = document.getElementById("editStudentBox");
  if (!box) return;
  box.classList.remove("hidden");
  box.innerHTML = `
    <h3>${t.editBtn} — #${s.id} (${escapeHtml(s.full_name)})</h3>
    <form id="editStudentForm">
      <div class="grid-3">
        <div class="field"><label>${t.fullName}</label><input id="editStName" value="${escapeHtml(s.full_name)}" required /></div>
        <div class="field"><label>${t.parentName}</label><input id="editStParent" value="${escapeHtml(s.parent_name || "")}" /></div>
        <div class="field"><label>${t.phone}</label><input id="editStPhone" value="${escapeHtml(s.phone || "")}" /></div>
      </div>
      <div class="grid-4">
        <div class="field"><label>${t.kpiStages}</label><select id="editStStage"><option value="kg" ${s.stage === "kg" ? "selected" : ""}>${t.stageKg}</option><option value="primary" ${s.stage === "primary" ? "selected" : ""}>${t.stagePri}</option><option value="high" ${s.stage === "high" ? "selected" : ""}>${t.stageHigh}</option></select></div>
        <div class="field"><label>${t.grade}</label><input id="editStGrade" value="${escapeHtml(s.grade || "")}" /></div>
        <div class="field"><label>${t.section}</label><input id="editStSection" value="${escapeHtml(s.section || "")}" /></div>
        <div class="field"><label>${t.tuitionFee} (${t.currency})</label><input type="number" id="editStFee" value="${Number(s.tuition_fee || 0)}" min="0" /></div>
      </div>
      <div style="display:flex;gap:8px;">
        <button type="submit" class="btn-primary">${t.saveChanges}</button>
        <button type="button" class="btn-secondary" onclick="document.getElementById('editStudentBox').classList.add('hidden')">✕</button>
      </div>
    </form>
  `;
  box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  document.getElementById("editStudentForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!isAdmin()) return;
    await sb
      .from("students")
      .update({
        full_name: document.getElementById("editStName").value,
        parent_name: document.getElementById("editStParent").value,
        phone: document.getElementById("editStPhone").value,
        stage: document.getElementById("editStStage").value,
        grade: document.getElementById("editStGrade").value,
        section: document.getElementById("editStSection").value,
        tuition_fee: Number(document.getElementById("editStFee").value)
      })
      .eq("id", s.id);
    await renderStudents(window._studentsArea);
  });
}

async function deleteStudent(id) {
  if (!isAdmin()) return alert(T().adminOnlyText);
  if (!confirm(T().confirmDeleteStudent)) return;
  await sb.from("students").delete().eq("id", id);
  await renderStudents(window._studentsArea);
}

// ==========================================================
// Teachers, Parents, Stages, Subjects, Schedule
// ==========================================================
async function renderTeachers(area) {
  const t = T();
  const yr = getYear();
  const { data } = await sb.from("teachers").select("*").eq("academic_year", yr).order("id", { ascending: false });
  const rows = data || [];
  window._allTeachers = rows;
  window._teachersArea = area;

  let tableHtml = "";
  if (rows.length === 0) {
    tableHtml = `<p style="color:#64748b;margin:8px 0;">—</p>`;
  } else if (!isAdmin()) {
    tableHtml = renderTable(rows);
  } else {
    const localized = rows.map(localizeRow);
    const headers = Object.keys(localized[0]);
    const thead = `<th>${escapeHtml(t.actionsCol)}</th>` + headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");
    const tbody = rows
      .map((rawRow, idx) => {
        const locRow = localized[idx];
        const cells = headers.map((h) => `<td>${escapeHtml(locRow[h])}</td>`).join("");
        return `
          <tr>
            <td>
              <button type="button" class="btn-secondary" style="padding:4px 10px;font-size:12px;" onclick="openEditTeacher(${rawRow.id})">${escapeHtml(t.editBtn)}</button>
              <button type="button" class="btn-danger" style="padding:4px 10px;font-size:12px;margin-inline-start:6px;" onclick="deleteTeacher(${rawRow.id})">${escapeHtml(t.deleteBtn)}</button>
            </td>
            ${cells}
          </tr>
        `;
      })
      .join("");
    tableHtml = `<div class="table-wrap"><table><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table></div>`;
  }

  area.innerHTML = `
    <h2 style="margin-top:0;">${t.teachers} — ${yr}</h2>
    <div class="card-box">
      <h3 style="margin-top:0;">${t.addTeacherBtn}</h3>
      <form id="addTeacherForm" class="grid-4">
        <div class="field"><label>${t.fullName}</label><input id="tcName" required /></div>
        <div class="field"><label>${t.specialty}</label><input id="tcSpec" /></div>
        <div class="field"><label>${t.phone}</label><input id="tcPhone" /></div>
        <div class="field">
          <label>${t.kpiStages}</label>
          <select id="tcStage">
            <option value="kg">${t.stageKg}</option>
            <option value="primary">${t.stagePri}</option>
            <option value="high">${t.stageHigh}</option>
          </select>
        </div>
        <div style="grid-column:1/-1;"><button type="submit" class="btn-primary">${t.saveBtn}</button></div>
      </form>
    </div>
    ${isAdmin() ? `<div id="editTeacherBox" class="card-box hidden"></div>` : ""}
    <div class="card-box">
      <h3 style="margin-top:0;">${t.teachersListTitle}</h3>
      ${tableHtml}
    </div>
  `;

  document.getElementById("addTeacherForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    await sb.from("teachers").insert({
      academic_year: yr,
      full_name: document.getElementById("tcName").value.trim(),
      specialty: document.getElementById("tcSpec").value.trim(),
      phone: document.getElementById("tcPhone").value.trim(),
      stage: document.getElementById("tcStage").value,
      grade: "All Grades"
    });
    await logAction("ADD_TEACHER", document.getElementById("tcName").value);
    alert(t.teacherAdded);
    await renderTeachers(area);
  });
}

function openEditTeacher(teacherId) {
  if (!isAdmin()) return alert(T().adminOnlyText);
  const t = T();
  const tc = (window._allTeachers || []).find((x) => Number(x.id) === Number(teacherId));
  if (!tc) return;

  const box = document.getElementById("editTeacherBox");
  if (!box) return;
  box.classList.remove("hidden");
  box.innerHTML = `
    <h3 style="margin-top:0;">${t.editBtn} — #${tc.id} (${escapeHtml(tc.full_name)})</h3>
    <form id="editTeacherForm">
      <div class="grid-4">
        <div class="field"><label>${t.fullName}</label><input id="editTcName" value="${escapeHtml(tc.full_name)}" required /></div>
        <div class="field"><label>${t.specialty}</label><input id="editTcSpec" value="${escapeHtml(tc.specialty || "")}" /></div>
        <div class="field"><label>${t.phone}</label><input id="editTcPhone" value="${escapeHtml(tc.phone || "")}" /></div>
        <div class="field">
          <label>${t.kpiStages}</label>
          <select id="editTcStage">
            <option value="kg" ${tc.stage === "kg" ? "selected" : ""}>${t.stageKg}</option>
            <option value="primary" ${tc.stage === "primary" ? "selected" : ""}>${t.stagePri}</option>
            <option value="high" ${tc.stage === "high" ? "selected" : ""}>${t.stageHigh}</option>
          </select>
        </div>
      </div>
      <div style="display:flex;gap:8px;margin-top:10px;">
        <button type="submit" class="btn-primary">${t.saveChanges}</button>
        <button type="button" class="btn-secondary" onclick="document.getElementById('editTeacherBox').classList.add('hidden')">✕</button>
      </div>
    </form>
  `;
  box.scrollIntoView({ behavior: "smooth", block: "nearest" });

  document.getElementById("editTeacherForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!isAdmin()) return;
    await sb
      .from("teachers")
      .update({
        full_name: document.getElementById("editTcName").value.trim(),
        specialty: document.getElementById("editTcSpec").value.trim(),
        phone: document.getElementById("editTcPhone").value.trim(),
        stage: document.getElementById("editTcStage").value
      })
      .eq("id", tc.id);
    await logAction("UPDATE_TEACHER", `#${tc.id}`);
    alert(t.teacherUpdated);
    await renderTeachers(window._teachersArea || document.getElementById("contentArea"));
  });
}

async function deleteTeacher(teacherId) {
  if (!isAdmin()) return alert(T().adminOnlyText);
  const t = T();
  if (!confirm(t.confirmDeleteTeacher)) return;
  await sb.from("teachers").delete().eq("id", teacherId);
  await logAction("DELETE_TEACHER", `#${teacherId}`);
  alert(t.teacherDeleted);
  await renderTeachers(window._teachersArea || document.getElementById("contentArea"));
}

async function renderParents(area) {
  const t = T();
  const yr = getYear();
  const { data } = await sb
    .from("students")
    .select("id,full_name,parent_name,phone,stage,grade,section,tuition_fee,paid_amount")
    .eq("academic_year", yr);
  const rows = (data || []).map((s) => ({
    ...s,
    remaining: Math.max(0, Number(s.tuition_fee || 0) - Number(s.paid_amount || 0))
  }));
  area.innerHTML = `<h2>${t.parents} — ${yr}</h2><div class="card-box">${renderTable(rows)}</div>`;
}

async function renderStages(area) {
  const t = T();
  const yr = getYear();
  const { data } = await sb.from("students").select("stage").eq("academic_year", yr);
  const list = data || [];
  const rows = ["kg", "primary", "high"].map((st) => ({
    stage: st,
    count: list.filter((x) => x.stage === st).length
  }));
  area.innerHTML = `<h2>${t.stages} — ${yr}</h2><div class="card-box">${renderTable(rows)}</div>`;
}

async function renderSubjects(area) {
  const t = T();
  const yr = getYear();
  const { data } = await sb.from("subjects").select("*").eq("academic_year", yr).order("id", { ascending: false });
  const rows = data || [];
  window._allSubjects = rows;
  window._subjectsArea = area;

  let tableHtml = "";
  if (rows.length === 0) {
    tableHtml = `<p style="color:#64748b;margin:8px 0;">—</p>`;
  } else if (!isAdmin()) {
    tableHtml = renderTable(rows);
  } else {
    const localized = rows.map(localizeRow);
    const headers = Object.keys(localized[0]);
    const thead = `<th>${escapeHtml(t.actionsCol)}</th>` + headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");
    const tbody = rows
      .map((rawRow, idx) => {
        const locRow = localized[idx];
        const cells = headers.map((h) => `<td>${escapeHtml(locRow[h])}</td>`).join("");
        return `
          <tr>
            <td>
              <button type="button" class="btn-secondary" style="padding:4px 10px;font-size:12px;" onclick="openEditSubject(${rawRow.id})">${escapeHtml(t.editBtn)}</button>
              <button type="button" class="btn-danger" style="padding:4px 10px;font-size:12px;margin-inline-start:6px;" onclick="deleteSubject(${rawRow.id})">${escapeHtml(t.deleteBtn)}</button>
            </td>
            ${cells}
          </tr>
        `;
      })
      .join("");
    tableHtml = `<div class="table-wrap"><table><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table></div>`;
  }

  area.innerHTML = `
    <h2 style="margin-top:0;">${t.subjects} — ${yr}</h2>
    <div class="card-box">
      <h3 style="margin-top:0;">${t.addSubjectBtn}</h3>
      <form id="addSubjectForm" class="grid-4">
        <div class="field"><label>${t.kpiStages}</label><select id="subStage"><option value="kg">${t.stageKg}</option><option value="primary">${t.stagePri}</option><option value="high">${t.stageHigh}</option></select></div>
        <div class="field"><label>${t.grade}</label><input id="subGrade" placeholder="${escapeHtml(t.gradeExamplePh)}" /></div>
        <div class="field"><label>${t.subject}</label><input id="subName" required /></div>
        <div class="field"><label>${t.teachers}</label><input id="subTeacher" /></div>
        <div style="grid-column:1/-1;"><button type="submit" class="btn-primary">${t.saveSubjectBtn}</button></div>
      </form>
    </div>
    ${isAdmin() ? `<div id="editSubjectBox" class="card-box hidden"></div>` : ""}
    <div class="card-box"><h3 style="margin-top:0;">${t.subjectsListTitle}</h3>${tableHtml}</div>
  `;

  document.getElementById("addSubjectForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    await sb.from("subjects").insert({
      academic_year: yr,
      stage: document.getElementById("subStage").value,
      grade: document.getElementById("subGrade").value.trim(),
      subject_name: document.getElementById("subName").value.trim(),
      teacher_name: document.getElementById("subTeacher").value.trim()
    });
    alert(t.subjectAdded);
    await renderSubjects(area);
  });
}

function openEditSubject(subjectId) {
  if (!isAdmin()) return alert(T().adminOnlyText);
  const t = T();
  const sub = (window._allSubjects || []).find((x) => Number(x.id) === Number(subjectId));
  if (!sub) return;

  const box = document.getElementById("editSubjectBox");
  if (!box) return;
  box.classList.remove("hidden");
  box.innerHTML = `
    <h3 style="margin-top:0;">${t.editBtn} — ${escapeHtml(sub.subject_name)}</h3>
    <form id="editSubjectForm" class="grid-4">
      <div class="field"><label>${t.kpiStages}</label><select id="editSubStage"><option value="kg" ${sub.stage === "kg" ? "selected" : ""}>${t.stageKg}</option><option value="primary" ${sub.stage === "primary" ? "selected" : ""}>${t.stagePri}</option><option value="high" ${sub.stage === "high" ? "selected" : ""}>${t.stageHigh}</option></select></div>
      <div class="field"><label>${t.grade}</label><input id="editSubGrade" value="${escapeHtml(sub.grade || "")}" /></div>
      <div class="field"><label>${t.subject}</label><input id="editSubName" value="${escapeHtml(sub.subject_name)}" required /></div>
      <div class="field"><label>${t.teachers}</label><input id="editSubTeacher" value="${escapeHtml(sub.teacher_name || "")}" /></div>
      <div style="grid-column:1/-1;display:flex;gap:8px;">
        <button type="submit" class="btn-primary">${t.saveChanges}</button>
        <button type="button" class="btn-secondary" onclick="document.getElementById('editSubjectBox').classList.add('hidden')">✕</button>
      </div>
    </form>
  `;
  box.scrollIntoView({ behavior: "smooth", block: "nearest" });

  document.getElementById("editSubjectForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!isAdmin()) return;
    await sb
      .from("subjects")
      .update({
        stage: document.getElementById("editSubStage").value,
        grade: document.getElementById("editSubGrade").value.trim(),
        subject_name: document.getElementById("editSubName").value.trim(),
        teacher_name: document.getElementById("editSubTeacher").value.trim()
      })
      .eq("id", sub.id);
    alert(t.subjectUpdated);
    await renderSubjects(window._subjectsArea || document.getElementById("contentArea"));
  });
}

async function deleteSubject(subjectId) {
  if (!isAdmin()) return alert(T().adminOnlyText);
  const t = T();
  if (!confirm(t.confirmDeleteSubject)) return;
  await sb.from("subjects").delete().eq("id", subjectId);
  alert(t.subjectDeleted);
  await renderSubjects(window._subjectsArea || document.getElementById("contentArea"));
}

async function renderSchedule(area) {
  const t = T();
  const yr = getYear();
  const { data } = await sb.from("schedules").select("*").eq("academic_year", yr).order("id", { ascending: false });
  const rows = data || [];
  window._allSchedules = rows;
  window._scheduleArea = area;

  let tableHtml = "";
  if (rows.length === 0) {
    tableHtml = `<p style="color:#64748b;margin:8px 0;">—</p>`;
  } else if (!isAdmin()) {
    tableHtml = renderTable(rows);
  } else {
    const localized = rows.map(localizeRow);
    const headers = Object.keys(localized[0]);
    const thead = `<th>${escapeHtml(t.actionsCol)}</th>` + headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");
    const tbody = rows
      .map((rawRow, idx) => {
        const locRow = localized[idx];
        const cells = headers.map((h) => `<td>${escapeHtml(locRow[h])}</td>`).join("");
        return `
          <tr>
            <td>
              <button type="button" class="btn-danger" style="padding:4px 10px;font-size:12px;" onclick="deleteSchedule(${rawRow.id})">${escapeHtml(t.deleteBtn)}</button>
            </td>
            ${cells}
          </tr>
        `;
      })
      .join("");
    tableHtml = `<div class="table-wrap"><table><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table></div>`;
  }

  area.innerHTML = `
    <h2 style="margin-top:0;">${t.schedule} — ${yr}</h2>
    <div class="card-box">
      <h3 style="margin-top:0;">${t.addScheduleBtn}</h3>
      <form id="addScheduleForm" class="grid-4">
        <div class="field"><label>${t.day}</label><input id="scDay" value="Sunday" required /></div>
        <div class="field"><label>${t.time}</label><input id="scTime" value="08:00 - 08:45" required /></div>
        <div class="field">
          <label>${t.kpiStages}</label>
          <select id="scStage">
            <option value="kg">${t.stageKg}</option>
            <option value="primary">${t.stagePri}</option>
            <option value="high">${t.stageHigh}</option>
          </select>
        </div>
        <div class="field"><label>${t.grade}</label><input id="scGrade" placeholder="${escapeHtml(t.gradeExamplePh)}" /></div>
        <div class="field"><label>${t.section}</label><input id="scSection" placeholder="A" /></div>
        <div class="field"><label>${t.subject}</label><input id="scSubject" required /></div>
        <div class="field"><label>${t.room}</label><input id="scRoom" placeholder="R-101" /></div>
        <div style="grid-column:1/-1;"><button type="submit" class="btn-primary">${t.saveScheduleBtn}</button></div>
      </form>
    </div>
    <div class="card-box">
      <h3 style="margin-top:0;">${t.scheduleListTitle}</h3>
      ${tableHtml}
    </div>
  `;

  document.getElementById("addScheduleForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    await sb.from("schedules").insert({
      academic_year: yr,
      day_name: document.getElementById("scDay").value.trim(),
      time_slot: document.getElementById("scTime").value.trim(),
      stage: document.getElementById("scStage").value,
      grade: document.getElementById("scGrade").value.trim(),
      section: document.getElementById("scSection").value.trim(),
      subject_name: document.getElementById("scSubject").value.trim(),
      room: document.getElementById("scRoom").value.trim()
    });
    alert(t.scheduleAdded);
    await renderSchedule(area);
  });
}

async function deleteSchedule(scheduleId) {
  if (!isAdmin()) return alert(T().adminOnlyText);
  const t = T();
  if (!confirm(t.confirmDeleteSchedule)) return;
  await sb.from("schedules").delete().eq("id", scheduleId);
  alert(t.scheduleDeleted);
  await renderSchedule(window._scheduleArea || document.getElementById("contentArea"));
}

// ==========================================================
// Attendance & Exams
// ==========================================================
async function renderAcademicSection(area, mode) {
  const t = T();
  const yr = getYear();
  const prefix = mode === "attendance" ? "att" : "exm";
  const [{ data: stData }, { data: acData }, { data: subData }] = await Promise.all([
    sb.from("students").select("id,full_name,phone,stage,grade,section").eq("academic_year", yr),
    sb.from("academic_records").select("*").eq("academic_year", yr),
    sb.from("subjects").select("*").eq("academic_year", yr)
  ]);
  const students = stData || [];
  const subjects = subData || [];
  const studentMap = buildStudentLookupMap(students);
  window._acadMode = mode;
  window._acadPrefix = prefix;
  window._acadAllStudents = students;
  window._acadRecords = (acData || []).map((r) => ({ ...r, _studentObj: studentMap.get(Number(r.student_id)) || {} }));
  const subjOpts = subjects.map((s) => `<option value="${escapeHtml(s.subject_name)}">${escapeHtml(s.subject_name)}</option>`).join("");
  const stOpts = students.map((s) => `<option value="${s.id}">${escapeHtml(s.full_name)} (${escapeHtml(s.grade)})</option>`).join("");

  area.innerHTML = `
    <h2>${mode === "attendance" ? t.attendance : t.exams} — ${yr}</h2>
    <div class="card-box no-print">
      <h3>${t.searchStudentTitle}</h3>
      <div class="grid-4">
        <div class="field"><label>${t.fullName}</label><input id="${prefix}SearchQ" /></div>
        <div class="field"><label>${t.phone}</label><input id="${prefix}SearchPhone" /></div>
        <div class="field">
          <label>${t.kpiStages}</label>
          <select id="${prefix}SearchStage">
            <option value="all">${t.allStages}</option>
            <option value="kg">${t.stageKg}</option>
            <option value="primary">${t.stagePri}</option>
            <option value="high">${t.stageHigh}</option>
          </select>
        </div>
        <div class="field"><label>${t.grade}</label><input id="${prefix}SearchGrade" /></div>
      </div>
      <div class="grid-4" style="margin-top:10px;">
        <div class="field">
          <label>${t.expenseDate || "التاريخ"} (من)</label>
          <input type="date" id="${prefix}FilterDateFrom" onchange="applyAcademicSearch()" />
        </div>
        <div class="field">
          <label>${t.expenseDate || "التاريخ"} (إلى)</label>
          <input type="date" id="${prefix}FilterDateTo" onchange="applyAcademicSearch()" />
        </div>
        <div style="display:flex;align-items:flex-end;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
          <button type="button" class="btn-primary" onclick="applyAcademicSearch()">${t.searchBtn}</button>
          <button type="button" class="btn-secondary" onclick="resetAcademicSearch()">${t.allBtn}</button>
        </div>
      </div>
    </div>
    <div class="card-box no-print">
      <form id="acadForm" class="grid-4">
        <div class="field"><label>${t.students}</label><select id="acStId">${stOpts}</select></div>
        <div class="field"><label>${t.payDate}</label><input type="date" id="acDate" value="${new Date().toISOString().slice(0, 10)}" /></div>
        ${
          mode === "attendance"
            ? `<div class="field"><label>${t.attendance}</label><select id="acAtt"><option>${t.present}</option><option>${t.absent}</option><option>${t.late}</option></select></div>`
            : `<div class="field"><label>${t.subject}</label><select id="acSubj">${subjOpts}</select></div>
               <div class="field"><label>${t.term1}</label><input type="number" id="acS1" value="0" max="100" /></div>
               <div class="field"><label>${t.term2}</label><input type="number" id="acS2" value="0" max="100" /></div>`
        }
        <div style="grid-column:1/-1;"><button type="submit" class="btn-primary">${t.saveBtn}</button></div>
      </form>
    </div>
    <div id="acadTableContainer" class="card-box"></div>
  `;

  document.getElementById("acadForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const sid = Number(document.getElementById("acStId").value);
    const dateVal = document.getElementById("acDate").value;
    if (mode === "exams") {
      const subj = document.getElementById("acSubj").value;
      const s1 = document.getElementById("acS1").value;
      const s2 = document.getElementById("acS2").value;
      if (s1) {
        await sb.from("academic_records").insert({
          student_id: sid,
          academic_year: yr,
          rec_date: dateVal,
          attendance: t.present,
          subject: `${subj} (${t.term1})`,
          score: s1
        });
      }
      if (s2) {
        await sb.from("academic_records").insert({
          student_id: sid,
          academic_year: yr,
          rec_date: dateVal,
          attendance: t.present,
          subject: `${subj} (${t.term2})`,
          score: s2
        });
      }
    } else {
      await sb.from("academic_records").insert({
        student_id: sid,
        academic_year: yr,
        rec_date: dateVal,
        attendance: document.getElementById("acAtt").value,
        subject: "-",
        score: "-"
      });
    }
    await renderAcademicSection(area, mode);
  });
  applyAcademicSearch();
}

function renderAttendanceSummary(filteredRecords) {
  const t = T();
  let present = 0, absent = 0, late = 0;

  (filteredRecords || []).forEach((r) => {
    const status = String(r.attendance || "").trim().toLowerCase();
    if (status === String(t.present || "").trim().toLowerCase() || status === "حاضر" || status === "present") {
      present++;
    } else if (status === String(t.absent || "").trim().toLowerCase() || status === "غائب" || status === "absent") {
      absent++;
    } else if (status === String(t.late || "").trim().toLowerCase() || status === "متأخر" || status === "late") {
      late++;
    }
  });

  const total = present + absent + late;
  return `
    <div class="kpi-grid" style="margin-bottom:16px;">
      <div class="kpi-card" style="background:linear-gradient(135deg,#15803d,#22c55e);">
        <div class="kpi-title">${escapeHtml(t.present || "حاضر")}</div>
        <div class="kpi-val">${present}</div>
        <div class="kpi-sub">${total > 0 ? Math.round((present / total) * 100) : 0}%</div>
      </div>
      <div class="kpi-card" style="background:linear-gradient(135deg,#be123c,#f43f5e);">
        <div class="kpi-title">${escapeHtml(t.absent || "غائب")}</div>
        <div class="kpi-val">${absent}</div>
        <div class="kpi-sub">${total > 0 ? Math.round((absent / total) * 100) : 0}%</div>
      </div>
      <div class="kpi-card" style="background:linear-gradient(135deg,#b45309,#f59e0b);">
        <div class="kpi-title">${escapeHtml(t.late || "متأخر")}</div>
        <div class="kpi-val">${late}</div>
        <div class="kpi-sub">${total > 0 ? Math.round((late / total) * 100) : 0}%</div>
      </div>
    </div>
  `;
}

function applyAcademicSearch() {
  const prefix = window._acadPrefix || "att";
  const mode = window._acadMode || "attendance";
  const t = T();
  const criteria = getSearchCriteria(prefix);
  const dateFrom = (document.getElementById(`${prefix}FilterDateFrom`)?.value || "").trim();
  const dateTo = (document.getElementById(`${prefix}FilterDateTo`)?.value || "").trim();

  const filteredStudents = (window._acadAllStudents || []).filter((s) => matchesSearchCriteria(s, criteria));
  const selectEl = document.getElementById("acStId");
  if (selectEl) {
    selectEl.innerHTML = filteredStudents.length
      ? filteredStudents.map((s) => `<option value="${s.id}">${escapeHtml(s.full_name)} (${escapeHtml(s.grade)})</option>`).join("")
      : `<option value="">${escapeHtml(t.noMatchingStudents)}</option>`;
  }

  const filtered = (window._acadRecords || []).filter((r) => {
    if (!matchesSearchCriteria(r._studentObj, criteria)) return false;
    const itemDate = String(r.rec_date || "").slice(0, 10);
    if (dateFrom && itemDate < dateFrom) return false;
    if (dateTo && itemDate > dateTo) return false;
    return true;
  });

  const container = document.getElementById("acadTableContainer");
  if (!container) return;

  if (mode === "attendance") {
    const clean = filtered.map(({ _studentObj, ...r }) => ({
      id: r.id,
      student_name: _studentObj?.full_name || "",
      date: r.rec_date,
      status: r.attendance
    }));
    const tbody = clean
      .map(
        (row) =>
          `<tr>
            <td>${escapeHtml(row.student_name)}</td>
            <td>${escapeHtml(row.date)}</td>
            <td>${escapeHtml(row.status)}</td>
            ${
              isAdmin()
                ? `<td>
                     <button type="button" class="btn-secondary" onclick="editAttendanceRecord(${row.id}, '${escapeHtml(row.status)}')" style="padding:4px 8px;font-size:12px;">${escapeHtml(t.editBtn)}</button>
                     <button type="button" class="btn-danger" onclick="deleteAcademicRecord(${row.id})" style="padding:4px 8px;font-size:12px;margin-inline-start:5px;">${escapeHtml(t.deleteBtn)}</button>
                   </td>`
                : ""
            }
          </tr>`
      )
      .join("");
    const summaryHtml = renderAttendanceSummary(filtered);
    container.innerHTML = `
      ${summaryHtml}
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;margin-bottom:10px;">
        <h3 style="margin:0;">${t.attendanceLogTitle}</h3>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn-secondary" onclick="exportToExcel(window._currentAcad,'att')">Excel</button>
          <button type="button" class="btn-secondary" onclick="exportToPDF(window._currentAcad,'${escapeHtml(t.attendance)}')">PDF</button>
          <button type="button" class="btn-primary" onclick="window.print()">${t.printBtn}</button>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>${escapeHtml(t.studentName)}</th><th>${escapeHtml(t.date)}</th><th>${escapeHtml(t.statusCol)}</th>${isAdmin() ? `<th>${escapeHtml(t.actionsCol)}</th>` : ""}</tr></thead>
          <tbody>${tbody}</tbody>
        </table>
      </div>
    `;
    window._currentAcad = clean.map((r) => ({
      [t.studentName]: r.student_name,
      [t.date]: r.date,
      [t.statusCol]: r.status
    }));
    return;
  }

  const map = new Map();
  filtered.forEach((r) => {
    if (!r.subject || r.subject === "-") return;
    const sid = Number(r.student_id);
    if (!map.has(sid)) {
      map.set(sid, { name: r._studentObj?.full_name || "", grade: r._studentObj?.grade || "", subs: {} });
    }
    const row = map.get(sid);
    const sub = cleanSubjectName(r.subject);
    if (!row.subs[sub]) row.subs[sub] = { t1: "-", t2: "-", rec1_id: null, rec2_id: null };
    if (isSecondTermSubject(r.subject)) {
      row.subs[sub].t2 = r.score;
      row.subs[sub].rec2_id = r.id;
    } else {
      row.subs[sub].t1 = r.score;
      row.subs[sub].rec1_id = r.id;
    }
  });

  const finalRows = [];
  map.forEach((r) =>
    Object.keys(r.subs).forEach((subj) => {
      const s = r.subs[subj];
      const n1 = parseFloat(s.t1) || 0;
      const n2 = parseFloat(s.t2) || 0;
      let finalScore = "-";
      if (s.t1 !== "-" && s.t2 !== "-") finalScore = (n1 + n2) / 2;
      else if (s.t1 !== "-") finalScore = n1;
      else if (s.t2 !== "-") finalScore = n2;
      finalRows.push({
        studentName: r.name,
        grade: r.grade,
        subject: subj,
        term1: s.t1,
        term2: s.t2,
        finalGrade: finalScore,
        rec1_id: s.rec1_id,
        rec2_id: s.rec2_id
      });
    })
  );

  window._currentAcad = finalRows.map((r) => ({
    [t.studentName]: r.studentName,
    [t.grade]: r.grade,
    [t.subject]: r.subject,
    [t.term1]: r.term1,
    [t.term2]: r.term2,
    [t.finalGrade]: r.finalGrade
  }));

  const tbody = finalRows
    .map(
      (row) =>
        `<tr>
          <td>${escapeHtml(row.studentName)}</td>
          <td>${escapeHtml(row.grade)}</td>
          <td>${escapeHtml(row.subject)}</td>
          <td style="text-align:center;">${escapeHtml(row.term1)}</td>
          <td style="text-align:center;">${escapeHtml(row.term2)}</td>
          <td style="text-align:center;font-weight:bold;color:${row.finalGrade < 50 && row.finalGrade !== "-" ? "#dc2626" : "#000"};">${escapeHtml(row.finalGrade)}</td>
          ${
            isAdmin()
              ? `<td>
                   <button type="button" class="btn-secondary" onclick="editAcademicRecord(${row.rec1_id}, ${row.rec2_id})" style="padding:4px 8px;font-size:12px;">${escapeHtml(t.editBtn)}</button>
                   <button type="button" class="btn-danger" onclick="deleteAcademicRecord(${row.rec1_id}, ${row.rec2_id})" style="padding:4px 8px;font-size:12px;margin-inline-start:5px;">${escapeHtml(t.deleteBtn)}</button>
                 </td>`
              : ""
          }
        </tr>`
    )
    .join("");

  container.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;margin-bottom:10px;">
      <h3 style="margin:0;">${t.gradesLogTitle}</h3>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button type="button" class="btn-secondary" onclick="exportToExcel(window._currentAcad,'exm')">Excel</button>
        <button type="button" class="btn-secondary" onclick="exportToPDF(window._currentAcad,'${escapeHtml(t.exams)}')">PDF</button>
        <button type="button" class="btn-primary" onclick="window.print()">${t.printBtn}</button>
      </div>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>${escapeHtml(t.studentName)}</th>
            <th>${escapeHtml(t.grade)}</th>
            <th>${escapeHtml(t.subject)}</th>
            <th>${escapeHtml(t.term1)}</th>
            <th>${escapeHtml(t.term2)}</th>
            <th>${escapeHtml(t.finalGrade)}</th>
            ${isAdmin() ? `<th>${escapeHtml(t.actionsCol)}</th>` : ""}
          </tr>
        </thead>
        <tbody>${tbody}</tbody>
      </table>
    </div>
  `;
}

function resetAcademicSearch() {
  const prefix = window._acadPrefix || "att";
  ["Q", "Phone", "Grade"].forEach((s) => {
    const el = document.getElementById(`${prefix}Search${s}`);
    if (el) el.value = "";
  });
  const stEl = document.getElementById(`${prefix}SearchStage`);
  if (stEl) stEl.value = "all";
  const fromEl = document.getElementById(`${prefix}FilterDateFrom`);
  const toEl = document.getElementById(`${prefix}FilterDateTo`);
  if (fromEl) fromEl.value = "";
  if (toEl) toEl.value = "";
  applyAcademicSearch();
}

async function deleteAcademicRecord(rec1_id, rec2_id) {
  if (!isAdmin()) return alert(T().adminOnlyText);
  const t = T();
  if (!confirm(t.confirmDeleteGrade)) return;
  const idsToDelete = [];
  if (rec1_id) idsToDelete.push(rec1_id);
  if (rec2_id) idsToDelete.push(rec2_id);
  for (const id of idsToDelete) {
    await sb.from("academic_records").delete().eq("id", id);
  }
  alert(t.recordDeleted);
  await refreshCurrentSection();
}

async function editAcademicRecord(rec1_id, rec2_id) {
  if (!isAdmin()) return alert(T().adminOnlyText);
  const t = T();
  let s1 = "";
  let s2 = "";
  if (rec1_id) {
    const { data } = await sb.from("academic_records").select("score").eq("id", rec1_id).maybeSingle();
    if (data) s1 = data.score;
  }
  if (rec2_id) {
    const { data } = await sb.from("academic_records").select("score").eq("id", rec2_id).maybeSingle();
    if (data) s2 = data.score;
  }
  const newS1 = prompt(t.promptTerm1Score, s1);
  if (newS1 === null) return;
  const newS2 = prompt(t.promptTerm2Score, s2);
  if (newS2 === null) return;
  if (rec1_id && newS1.trim() !== "") {
    await sb.from("academic_records").update({ score: newS1.trim() }).eq("id", rec1_id);
  }
  if (rec2_id && newS2.trim() !== "") {
    await sb.from("academic_records").update({ score: newS2.trim() }).eq("id", rec2_id);
  }
  alert(t.recordUpdated);
  await refreshCurrentSection();
}

async function editAttendanceRecord(id, currentStatus) {
  if (!isAdmin()) return alert(T().adminOnlyText);
  const t = T();
  const newStatus = prompt(t.promptAttendanceStatus, currentStatus);
  if (newStatus === null) return;
  if (newStatus.trim() !== "") {
    await sb.from("academic_records").update({ attendance: newStatus.trim() }).eq("id", id);
    alert(t.recordUpdated);
    await refreshCurrentSection();
  }
}

// ==========================================================
// Finance
// ==========================================================
function renderInstallmentStatusTable(students, payments) {
  const t = T();
  const countMap = new Map();
  (payments || []).forEach((p) => {
    const sid = Number(p.student_id);
    countMap.set(sid, (countMap.get(sid) || 0) + 1);
  });

  const rows = (students || []).map((s) => {
    const paidCount = countMap.get(Number(s.id)) || 0;
    const fee = Number(s.tuition_fee || 0);
    const paid = Number(s.paid_amount || 0);
    const remaining = Math.max(0, fee - paid);

    const totalInst = s.stage === "kg" ? 2 : 3;
    const remInst = remaining <= 0 ? 0 : Math.max(0, totalInst - paidCount);

    let statusTxt = "";
    if (paidCount === 0 && paid === 0) statusTxt = t.statusNoPayment || "لم يدفع أي قسط";
    else if (remaining <= 0) statusTxt = t.statusPaidFull || "مكتمل الدفع ✅";
    else if (remInst === 1) statusTxt = t.statusOneLeft || "باقي عليه قسط واحد";
    else if (remInst === 2) statusTxt = t.statusTwoLeft || "باقي عليه قسطان";
    else statusTxt = `${t.statusRemainingPrefix || "باقي عليه"} ${remInst} ${t.installmentsWord || "أقساط"}`;

    return {
      student_id: s.id,
      student_name: s.full_name,
      phone: s.phone || "",
      stage: s.stage,
      grade: s.grade,
      tuition_fee: fee,
      paid_amount: paid,
      remaining: remaining,
      paid_installments: paidCount,
      remaining_installments: remInst,
      status: statusTxt
    };
  });

  window._installmentStatusRows = rows;
  window._filteredInstallmentRows = rows;

  return `
    <div class="card-box" style="margin-top:16px;">
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
        <h3 style="margin:0;">${t.installmentStatusTitle || "حالة الأقساط للطلاب (من دفع ومن لم يدفع)"}</h3>
        <div style="display:flex;gap:6px;flex-wrap:wrap;" class="no-print">
          <button type="button" class="btn-secondary" onclick="exportToExcel(window._filteredInstallmentRows || [], 'installments_status_${getYear()}')">${t.exportExcelBtn}</button>
          <button type="button" class="btn-secondary" onclick="exportToPDF(window._filteredInstallmentRows || [], '${t.installmentStatusTitle || "حالة الأقساط"}')">${t.exportPdfBtn}</button>
        </div>
      </div>

      <div class="grid-3" style="margin-bottom:10px;">
        <div class="field">
          <label>${t.filterInstallmentStatus || "فلتر حالة القسط"}</label>
          <select id="instStatusFilter" onchange="filterInstallmentStatusTable()">
            <option value="all">${t.allBtn || "الكل"}</option>
            <option value="no_pay">${t.statusNoPayment || "لم يدفع أي قسط"}</option>
            <option value="one_left">${t.statusOneLeft || "باقي عليه قسط واحد"}</option>
            <option value="two_left">${t.statusTwoLeft || "باقي عليه قسطان"}</option>
            <option value="three_left">${t.statusRemainingPrefix || "باقي عليه"} 3+</option>
            <option value="paid_full">${t.statusPaidFull || "مكتمل الدفع ✅"}</option>
            <option value="has_remaining">${t.hasRemainingLabel || "عليه متبقي"}</option>
          </select>
        </div>
      </div>

      <div id="installmentTableWrap">${renderInstallmentRows(rows)}</div>
    </div>
  `;
}

function filterInstallmentStatusTable() {
  const val = document.getElementById("instStatusFilter")?.value || "all";
  const rows = (window._installmentStatusRows || []).filter((r) => {
    if (val === "all") return true;
    if (val === "no_pay") return r.paid_installments === 0 && r.paid_amount === 0;
    if (val === "one_left") return r.remaining_installments === 1 && r.remaining > 0;
    if (val === "two_left") return r.remaining_installments === 2 && r.remaining > 0;
    if (val === "three_left") return r.remaining_installments >= 3 && r.remaining > 0;
    if (val === "paid_full") return r.remaining <= 0;
    if (val === "has_remaining") return r.remaining > 0;
    return true;
  });
  window._filteredInstallmentRows = rows;
  const wrap = document.getElementById("installmentTableWrap");
  if (wrap) wrap.innerHTML = renderInstallmentRows(rows);
}

function renderInstallmentRows(rows) {
  return renderTable(rows);
}

async function renderFinance(area) {
  const t = T();
  const yr = getYear();
  const [{ data: stData }, { data: payData }] = await Promise.all([
    sb.from("students").select("*").eq("academic_year", yr).order("id"),
    sb.from("student_payments").select("*").order("id", { ascending: false })
  ]);

  const students = stData || [];
  const studentMap = buildStudentLookupMap(students);

  const enrichedPayments = (payData || []).map((p) => {
    const st = studentMap.get(Number(p.student_id)) || {};
    return {
      ...p,
      student_name: st.full_name || `#${p.student_id}`,
      phone: st.phone || "",
      stage: st.stage || "",
      grade: st.grade || "",
      _studentObj: st
    };
  });

  window._financeStudents = students;
  window._financePayments = enrichedPayments;

  const getStudentOptions = (list) =>
    list.length
      ? list.map((s) => `<option value="${s.id}">#${s.id} — ${escapeHtml(s.full_name)} (${escapeHtml(s.grade)})</option>`).join("")
      : `<option value="">${escapeHtml(t.noMatchingStudents)}</option>`;

  area.innerHTML = `
    <h2 style="margin-top:0;">${t.finance} — ${yr}</h2>

    <div class="card-box">
      <h3 style="margin-top:0;">${t.searchStudentFinanceTitle}</h3>
      <div class="grid-3">
        <div class="field"><label>${t.fullName} / ${t.phone}</label><input id="finSearchQ" placeholder="${escapeHtml(t.nameOrPhonePh)}" /></div>
        <div class="field"><label>${t.kpiStages}</label><select id="finSearchStage"><option value="all">${t.allStages}</option><option value="kg">${t.stageKg}</option><option value="primary">${t.stagePri}</option><option value="high">${t.stageHigh}</option></select></div>
        <div style="display:flex;align-items:flex-end;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
          <button type="button" id="finSearchBtn" class="btn-primary">${t.searchBtn}</button>
          <button type="button" id="finResetBtn" class="btn-secondary">${t.allBtn}</button>
        </div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card-box">
        <h3 style="margin-top:0;">${t.payBoxTitle}</h3>
        <form id="payForm">
          <div class="field"><label>${t.matchingStudentsLabel}</label><select id="payStId">${getStudentOptions(students)}</select></div>
          <div id="studentFinanceInfo" style="font-size:13px; color:#64748b; margin-bottom:10px; padding:8px; background:#f8fafc; border-radius:8px; border:1px solid #e2e8f0;">${escapeHtml(t.selectStudentInfoDefault)}</div>
          <div class="field"><label>${t.receiptNo}</label><input id="payReceipt" placeholder="${t.receiptNoPh}" /></div>
          <div class="field"><label>${t.payAmount} (${t.currency})</label><input type="number" id="payAmount" min="0.01" step="any" required /></div>
          <div class="field"><label>${t.payDate}</label><input type="date" id="payDate" value="${new Date().toISOString().slice(0, 10)}" /></div>
          <div class="field"><label>${t.payNote}</label><input id="payNote" value="${escapeHtml(t.defaultInstallmentNote)}" /></div>
          <button type="submit" class="btn-primary">${t.payReceiptBtn}</button>
        </form>
        <div id="receiptBox"></div>
      </div>

      <div class="card-box">
        <h3 style="margin-top:0;">${t.expenseBoxTitle}</h3>
        <form id="expenseForm">
          <div class="field"><label>${t.kpiStages}</label><select id="expStage"><option value="all">${t.allStages}</option><option value="kg">${t.stageKg}</option><option value="primary">${t.stagePri}</option><option value="high">${t.stageHigh}</option></select></div>
          <div class="field"><label>${t.txCategory}</label><input id="expCategory" placeholder="${t.expenseCategoryPh}" required /></div>
          <div class="field"><label>${t.expenseAmount} (${t.currency})</label><input type="number" id="expAmount" min="0.01" step="any" required /></div>
          <div class="field"><label>${t.expenseDate}</label><input type="date" id="expDate" value="${new Date().toISOString().slice(0, 10)}" /></div>
          <div class="field"><label>${t.expenseDesc}</label><input id="expDesc" required /></div>
          <button type="submit" class="btn-danger">${t.addExpenseBtn}</button>
        </form>
      </div>
    </div>

    <div id="financeFilteredResults"></div>
    <div id="installmentStatusContainer">${renderInstallmentStatusTable(students, payData || [])}</div>
  `;

  const updateStudentInfo = () => {
    const sid = Number(document.getElementById("payStId").value);
    const st = students.find((x) => Number(x.id) === sid);
    const infoBox = document.getElementById("studentFinanceInfo");
    if (st && infoBox) {
      const rem = Math.max(0, Number(st.tuition_fee || 0) - Number(st.paid_amount || 0));
      infoBox.innerHTML = `<strong>👤 ${escapeHtml(t.studentName)}:</strong> ${escapeHtml(st.full_name)}<br><strong>💰 ${escapeHtml(t.tuitionFee)}:</strong> ${Number(st.tuition_fee).toLocaleString()} ${t.currency}<br><strong>✅ ${escapeHtml(t.paidAmount)}:</strong> ${Number(st.paid_amount).toLocaleString()} ${t.currency}<br><strong>⚠️ ${escapeHtml(t.remaining)}:</strong> <span style="color:#dc2626; font-weight:bold;">${rem.toLocaleString()} ${t.currency}</span>`;
    } else if (infoBox) {
      infoBox.textContent = t.selectStudentInfoDefault;
    }
  };

  document.getElementById("payStId").addEventListener("change", updateStudentInfo);
  updateStudentInfo();

  document.getElementById("finSearchBtn").addEventListener("click", applyFinanceSearch);
  document.getElementById("finResetBtn").addEventListener("click", () => {
    document.getElementById("finSearchQ").value = "";
    document.getElementById("finSearchStage").value = "all";
    applyFinanceSearch();
  });
  document.getElementById("finSearchQ").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      applyFinanceSearch();
    }
  });

  document.getElementById("payForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const sid = Number(document.getElementById("payStId").value);
    const stRow = students.find((x) => Number(x.id) === sid);
    if (!stRow) return alert(t.selectStudentAlert);
    const amt = Number(document.getElementById("payAmount").value);
    if (!Number.isFinite(amt) || amt <= 0) return alert(t.invalidAmount);

    const payDate = document.getElementById("payDate").value;
    const note = document.getElementById("payNote").value.trim();
    const receiptNo = document.getElementById("payReceipt").value.trim() || `REC-${Math.floor(100000 + Math.random() * 900000)}`;

    await sb.from("student_payments").insert({
      student_id: sid,
      receipt_no: receiptNo,
      amount: amt,
      pay_date: payDate,
      note,
      created_by: state.user
    });
    const newPaid = Number(stRow.paid_amount || 0) + amt;
    await sb.from("students").update({ paid_amount: newPaid }).eq("id", sid);
    await sb.from("transactions").insert({
      academic_year: yr,
      stage: stRow.stage,
      t_type: "income",
      category: "Tuition Payment",
      receipt_no: receiptNo,
      amount: amt,
      description: `${stRow.full_name} — ${note}`,
      t_date: payDate,
      student_id: sid,
      created_by: state.user
    });

    await logAction("RECORD_PAYMENT", `${receiptNo} | ${stRow.full_name} | ${amt}`);
    alert(t.paymentSaved);
    await renderFinance(area);
  });

  document.getElementById("expenseForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const category = document.getElementById("expCategory").value.trim();
    const amt = Number(document.getElementById("expAmount").value);
    const expDate = document.getElementById("expDate").value;
    const desc = document.getElementById("expDesc").value.trim();
    const stage = document.getElementById("expStage").value;
    if (!category || !Number.isFinite(amt) || amt <= 0) return alert(t.invalidAmount);

    await sb.from("transactions").insert({
      academic_year: yr,
      stage,
      t_type: "expense",
      category,
      receipt_no: `EXP-${Math.floor(100000 + Math.random() * 900000)}`,
      amount: amt,
      description: desc || category,
      t_date: expDate,
      created_by: state.user
    });
    await logAction("RECORD_EXPENSE", `EXP | ${category} | ${amt}`);
    alert(t.expenseSaved);
    await renderFinance(area);
  });

  applyFinanceSearch();
}

function applyFinanceSearch() {
  const t = T();
  const criteria = getSearchCriteria("fin");

  const filteredStudents = (window._financeStudents || []).filter((s) => matchesSearchCriteria(s, criteria));
  const paySelect = document.getElementById("payStId");
  if (paySelect) {
    paySelect.innerHTML = filteredStudents.length
      ? filteredStudents.map((s) => `<option value="${s.id}">#${s.id} — ${escapeHtml(s.full_name)} (${escapeHtml(s.grade)})</option>`).join("")
      : `<option value="">${escapeHtml(t.noMatchingStudents)}</option>`;
    paySelect.dispatchEvent(new Event("change"));
  }

  const filteredPayments = (window._financePayments || []).filter((p) => matchesSearchCriteria(p._studentObj, criteria));
  window._currentFilteredPayments = filteredPayments;

  const container = document.getElementById("financeFilteredResults");
  if (container) {
    let tableHtml = "";
    if (filteredPayments.length === 0) {
      tableHtml = `<p style="color:#64748b;margin:8px 0;">${escapeHtml(t.noPaymentsFound)}</p>`;
    } else if (!isAdmin()) {
      const cleanRows = filteredPayments.map(({ _studentObj, ...rest }) => rest);
      tableHtml = renderTable(cleanRows);
    } else {
      const cleanRows = filteredPayments.map(({ _studentObj, ...rest }) => rest);
      const localized = cleanRows.map(localizeRow);
      const headers = Object.keys(localized[0]);
      const thead = `<th>${escapeHtml(t.actionsCol)}</th>` + headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");

      const tbody = filteredPayments
        .map((rawRow, idx) => {
          const locRow = localized[idx];
          const cells = headers.map((h) => `<td>${escapeHtml(locRow[h])}</td>`).join("");
          return `
            <tr>
              <td>
                <button type="button" class="btn-secondary" style="padding:4px 10px;font-size:12px;" onclick="editPaymentRecord(${rawRow.id}, ${rawRow.amount}, '${escapeHtml(rawRow.pay_date)}', '${escapeHtml(rawRow.note || "")}')">${escapeHtml(t.editBtn)}</button>
                <button type="button" class="btn-danger" style="padding:4px 10px;font-size:12px;margin-inline-start:6px;" onclick="deletePaymentRecord(${rawRow.id}, ${rawRow.student_id}, ${rawRow.amount})">${escapeHtml(t.deleteBtn)}</button>
              </td>
              ${cells}
            </tr>
          `;
        })
        .join("");
      tableHtml = `<div class="table-wrap"><table><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table></div>`;
    }

    container.innerHTML = `
      <div class="card-box">
        <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">
          <h3 style="margin:0;">${t.paymentStatementTitle}</h3>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn-secondary" onclick="exportToExcel(window._currentFilteredPayments || [], 'legends_finance_statement')">${t.exportExcelBtn}</button>
            <button type="button" class="btn-secondary" onclick="exportToPDF(window._currentFilteredPayments || [], '${escapeHtml(t.paymentStatementTitle)}')">${t.exportPdfBtn}</button>
            <button type="button" class="btn-primary no-print" onclick="window.print()">${t.printBtn}</button>
          </div>
        </div>
        ${tableHtml}
      </div>
    `;
  }
}

async function deletePaymentRecord(paymentId, studentId, amount) {
  if (!isAdmin()) return alert(T().adminOnlyText);
  const t = T();
  if (!confirm(t.confirmDeletePayment)) return;
  await sb.from("student_payments").delete().eq("id", paymentId);
  const { data: st } = await sb.from("students").select("paid_amount").eq("id", studentId).maybeSingle();
  if (st) {
    const newPaid = Math.max(0, Number(st.paid_amount || 0) - Number(amount));
    await sb.from("students").update({ paid_amount: newPaid }).eq("id", studentId);
  }
  await sb.from("transactions").delete().eq("student_id", studentId).eq("amount", amount);
  alert(t.paymentDeleted);
  await renderFinance(document.getElementById("contentArea"));
}

async function editPaymentRecord(paymentId, currentAmount, currentDate, currentNote) {
  if (!isAdmin()) return alert(T().adminOnlyText);
  const t = T();
  const newAmount = prompt(t.promptNewAmount, currentAmount);
  if (newAmount === null) return;
  const newDate = prompt(t.promptNewDate, currentDate);
  if (newDate === null) return;
  const newNote = prompt(t.promptNewNote, currentNote || "");
  if (newNote === null) return;

  if (!Number.isFinite(Number(newAmount)) || Number(newAmount) <= 0) return alert(t.invalidAmount);

  await sb.from("student_payments").update({ amount: Number(newAmount), pay_date: newDate, note: newNote }).eq("id", paymentId);

  const { data: payRow } = await sb.from("student_payments").select("student_id").eq("id", paymentId).maybeSingle();
  if (payRow) {
    const { data: allPays } = await sb.from("student_payments").select("amount").eq("student_id", payRow.student_id);
    const totalPaid = (allPays || []).reduce((sum, p) => sum + Number(p.amount), 0);
    await sb.from("students").update({ paid_amount: totalPaid }).eq("id", payRow.student_id);
  }
  alert(t.paymentUpdated);
  await renderFinance(document.getElementById("contentArea"));
}

// ==========================================================
// Expenses
// ==========================================================
async function renderExpenses(area) {
  const t = T();
  const yr = getYear();
  const { data } = await sb
    .from("transactions")
    .select("*")
    .eq("academic_year", yr)
    .eq("t_type", "expense")
    .order("t_date", { ascending: false })
    .order("id", { ascending: false });

  window._allExpenses = data || [];
  window._expensesArea = area;

  area.innerHTML = `
    <h2 style="margin-top:0;">${t.expenses} — ${yr}</h2>

    <div class="card-box no-print">
      <h3 style="margin-top:0;">${t.expenseBoxTitle}</h3>
      <form id="dedicatedExpenseForm" class="grid-3">
        <div class="field">
          <label>${t.kpiStages}</label>
          <select id="dedExpStage">
            <option value="all">${t.allStages}</option>
            <option value="kg">${t.stageKg}</option>
            <option value="primary">${t.stagePri}</option>
            <option value="high">${t.stageHigh}</option>
          </select>
        </div>
        <div class="field"><label>${t.txCategory}</label><input id="dedExpCategory" placeholder="${escapeHtml(t.expenseCategoryPh)}" required /></div>
        <div class="field"><label>${t.expenseAmount} (${t.currency})</label><input type="number" id="dedExpAmount" min="0.01" step="any" required /></div>
        <div class="field"><label>${t.expenseDate}</label><input type="date" id="dedExpDate" value="${new Date().toISOString().slice(0, 10)}" required /></div>
        <div class="field"><label>${t.receiptNo}</label><input id="dedExpReceipt" placeholder="EXP-1001" /></div>
        <div class="field"><label>${t.expenseDesc}</label><input id="dedExpDesc" required /></div>
        <div style="grid-column:1/-1;"><button type="submit" class="btn-danger">${t.addExpenseBtn}</button></div>
      </form>
    </div>

    ${isAdmin() ? `<div id="editExpenseBox" class="card-box hidden no-print"></div>` : ""}

    <div class="card-box no-print">
      <h3 style="margin-top:0;">${t.searchExpenseTitle}</h3>
      <div class="grid-4">
        <div class="field">
          <label>${t.txCategory} / ${t.expenseDesc}</label>
          <input id="expFilterQ" oninput="applyExpensesFilter()" placeholder="${escapeHtml(t.expenseWhereWhenPh)}" />
        </div>
        <div class="field">
          <label>${t.kpiStages}</label>
          <select id="expFilterStage" onchange="applyExpensesFilter()">
            <option value="all">${t.allStages}</option>
            <option value="kg">${t.stageKg}</option>
            <option value="primary">${t.stagePri}</option>
            <option value="high">${t.stageHigh}</option>
          </select>
        </div>
        <div class="field">
          <label>${t.expenseDate} (من)</label>
          <input type="date" id="expFilterDateFrom" onchange="applyExpensesFilter()" />
        </div>
        <div class="field">
          <label>${t.expenseDate} (إلى)</label>
          <input type="date" id="expFilterDateTo" onchange="applyExpensesFilter()" />
        </div>
        <div style="grid-column:1/-1; display:flex; align-items:flex-end; gap:8px; margin-bottom:10px; flex-wrap:wrap;">
          <button type="button" class="btn-primary" onclick="applyExpensesFilter()">${t.searchBtn}</button>
          <button type="button" class="btn-secondary" onclick="resetExpensesFilter()">${t.allBtn}</button>
        </div>
      </div>
    </div>

    <div id="expensesTableContainer"></div>
  `;

  document.getElementById("dedicatedExpenseForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const category = document.getElementById("dedExpCategory").value.trim();
    const amt = Number(document.getElementById("dedExpAmount").value);
    const expDate = document.getElementById("dedExpDate").value;
    const desc = document.getElementById("dedExpDesc").value.trim();
    const stage = document.getElementById("dedExpStage").value;
    const receiptNo = document.getElementById("dedExpReceipt").value.trim() || `EXP-${Math.floor(100000 + Math.random() * 900000)}`;

    if (!category || !Number.isFinite(amt) || amt <= 0) return alert(t.invalidAmount);

    await sb.from("transactions").insert({
      academic_year: yr,
      stage,
      t_type: "expense",
      category,
      receipt_no: receiptNo,
      amount: amt,
      description: desc || category,
      t_date: expDate,
      created_by: state.user
    });
    await logAction("RECORD_EXPENSE", `${receiptNo} | ${category} | ${desc} | ${amt}`);
    alert(t.expenseSaved);
    await renderExpenses(area);
  });

  applyExpensesFilter();
}

function applyExpensesFilter() {
  const t = T();
  const q = (document.getElementById("expFilterQ")?.value || "").trim().toLowerCase();
  const st = document.getElementById("expFilterStage")?.value || "all";
  const dateFrom = (document.getElementById("expFilterDateFrom")?.value || "").trim();
  const dateTo = (document.getElementById("expFilterDateTo")?.value || "").trim();

  const filtered = (window._allExpenses || []).filter((item) => {
    if (st !== "all" && String(item.stage || "").toLowerCase() !== st.toLowerCase()) return false;

    const itemDate = String(item.t_date || "").slice(0, 10);
    if (dateFrom && itemDate < dateFrom) return false;
    if (dateTo && itemDate > dateTo) return false;

    if (q) {
      const hay = `${item.category || ""} ${item.description || ""} ${item.receipt_no || ""} ${item.created_by || ""} ${item.t_date || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const exportRows = filtered.map((r) => ({
    id: r.id,
    receipt_no: r.receipt_no || "",
    stage: r.stage || "",
    category: r.category || "",
    description: r.description || "",
    amount: Number(r.amount || 0),
    t_date: r.t_date || "",
    created_by: r.created_by || ""
  }));
  window._currentFilteredExpenses = exportRows;

  const totalSpent = exportRows.reduce((sum, x) => sum + Number(x.amount || 0), 0);

  let tableHtml = "";
  if (exportRows.length === 0) {
    tableHtml = `<p style="color:#64748b;margin:8px 0;">—</p>`;
  } else if (!isAdmin()) {
    tableHtml = renderTable(exportRows);
  } else {
    const localized = exportRows.map(localizeRow);
    const headers = Object.keys(localized[0]);
    const thead = `<th>${escapeHtml(t.actionsCol)}</th>` + headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");
    const tbody = exportRows
      .map((rawRow, idx) => {
        const locRow = localized[idx];
        const cells = headers.map((h) => `<td>${escapeHtml(locRow[h])}</td>`).join("");
        return `
          <tr>
            <td>
              <button type="button" class="btn-secondary" style="padding:4px 10px;font-size:12px;" onclick="openEditExpense(${rawRow.id})">${escapeHtml(t.editBtn)}</button>
              <button type="button" class="btn-danger" style="padding:4px 10px;font-size:12px;margin-inline-start:6px;" onclick="deleteExpenseRecord(${rawRow.id})">${escapeHtml(t.deleteBtn)}</button>
            </td>
            ${cells}
          </tr>
        `;
      })
      .join("");
    tableHtml = `<div class="table-wrap"><table><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table></div>`;
  }

  const container = document.getElementById("expensesTableContainer");
  if (container) {
    container.innerHTML = `
      <div class="card-box">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
          <div>
            <h3 style="margin:0;">${t.expensesListTitle}</h3>
            <div style="font-size:13px;color:#b45309;font-weight:bold;margin-top:4px;">${escapeHtml(t.totalExpensesLabel)}: ${totalSpent.toLocaleString()} ${escapeHtml(t.currency)}</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;" class="no-print">
            <button type="button" class="btn-secondary" onclick="exportToExcel(window._currentFilteredExpenses || [], 'legends_expenses_${getYear()}')">${t.exportExcelBtn}</button>
            <button type="button" class="btn-secondary" onclick="exportToPDF(window._currentFilteredExpenses || [], '${escapeHtml(t.expensesListTitle)}')">${t.exportPdfBtn}</button>
            <button type="button" class="btn-primary" onclick="window.print()">${t.printBtn}</button>
          </div>
        </div>
        ${tableHtml}
      </div>
    `;
  }
}

function resetExpensesFilter() {
  const qEl = document.getElementById("expFilterQ");
  const stEl = document.getElementById("expFilterStage");
  const fromEl = document.getElementById("expFilterDateFrom");
  const toEl = document.getElementById("expFilterDateTo");
  if (qEl) qEl.value = "";
  if (stEl) stEl.value = "all";
  if (fromEl) fromEl.value = "";
  if (toEl) toEl.value = "";
  applyExpensesFilter();
}

function openEditExpense(expenseId) {
  if (!isAdmin()) return alert(T().adminOnlyText);
  const t = T();
  const exp = (window._allExpenses || []).find((x) => Number(x.id) === Number(expenseId));
  if (!exp) return;

  const box = document.getElementById("editExpenseBox");
  if (!box) return;
  box.classList.remove("hidden");
  box.innerHTML = `
    <h3 style="margin-top:0;">${t.editBtn} — #${exp.id} (${escapeHtml(exp.receipt_no || "")})</h3>
    <form id="editExpenseForm" class="grid-3">
      <div class="field">
        <label>${t.kpiStages}</label>
        <select id="editExpStage">
          <option value="all" ${exp.stage === "all" ? "selected" : ""}>${t.allStages}</option>
          <option value="kg" ${exp.stage === "kg" ? "selected" : ""}>${t.stageKg}</option>
          <option value="primary" ${exp.stage === "primary" ? "selected" : ""}>${t.stagePri}</option>
          <option value="high" ${exp.stage === "high" ? "selected" : ""}>${t.stageHigh}</option>
        </select>
      </div>
      <div class="field"><label>${t.txCategory}</label><input id="editExpCategory" value="${escapeHtml(exp.category || "")}" required /></div>
      <div class="field"><label>${t.expenseAmount} (${t.currency})</label><input type="number" id="editExpAmount" min="0.01" step="any" value="${Number(exp.amount || 0)}" required /></div>
      <div class="field"><label>${t.expenseDate}</label><input type="date" id="editExpDate" value="${escapeHtml(String(exp.t_date || "").slice(0, 10))}" required /></div>
      <div class="field"><label>${t.receiptNo}</label><input id="editExpReceipt" value="${escapeHtml(exp.receipt_no || "")}" /></div>
      <div class="field"><label>${t.expenseDesc}</label><input id="editExpDesc" value="${escapeHtml(exp.description || "")}" required /></div>
      <div style="grid-column:1/-1;display:flex;gap:8px;">
        <button type="submit" class="btn-primary">${t.saveChanges}</button>
        <button type="button" class="btn-secondary" onclick="document.getElementById('editExpenseBox').classList.add('hidden')">✕</button>
      </div>
    </form>
  `;
  box.scrollIntoView({ behavior: "smooth", block: "nearest" });

  document.getElementById("editExpenseForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!isAdmin()) return;
    const amt = Number(document.getElementById("editExpAmount").value);
    if (!Number.isFinite(amt) || amt <= 0) return alert(t.invalidAmount);

    await sb
      .from("transactions")
      .update({
        stage: document.getElementById("editExpStage").value,
        category: document.getElementById("editExpCategory").value.trim(),
        amount: amt,
        t_date: document.getElementById("editExpDate").value,
        receipt_no: document.getElementById("editExpReceipt").value.trim(),
        description: document.getElementById("editExpDesc").value.trim()
      })
      .eq("id", exp.id);

    await logAction("UPDATE_EXPENSE", `#${exp.id}`);
    alert(t.expenseUpdated);
    await renderExpenses(window._expensesArea || document.getElementById("contentArea"));
  });
}

async function deleteExpenseRecord(expenseId) {
  if (!isAdmin()) return alert(T().adminOnlyText);
  const t = T();
  if (!confirm(t.confirmDeleteExpense)) return;
  await sb.from("transactions").delete().eq("id", expenseId);
  await logAction("DELETE_EXPENSE", `#${expenseId}`);
  alert(t.expenseDeleted);
  await renderExpenses(window._expensesArea || document.getElementById("contentArea"));
}

// ==========================================================
// Budget, Reports & Certificates
// ==========================================================
async function renderBudget(area) {
  const t = T();
  const yr = getYear();
  const [{ data: txData }, { data: budData }] = await Promise.all([
    sb.from("transactions").select("*").eq("academic_year", yr),
    sb.from("budgets").select("*").eq("academic_year", yr).order("id", { ascending: false })
  ]);

  const txs = txData || [];
  const budgets = budData || [];
  const actualIncome = txs.filter((x) => x.t_type === "income").reduce((s, x) => s + Number(x.amount || 0), 0);
  const actualExpense = txs.filter((x) => x.t_type !== "income").reduce((s, x) => s + Number(x.amount || 0), 0);
  const netBalance = actualIncome - actualExpense;
  const latestBudget = budgets[0] || null;
  const plannedBudget = latestBudget ? Number(latestBudget.planned_amount || 0) : 0;
  const variance = actualIncome - plannedBudget;
  const achievementPct = plannedBudget > 0 ? Math.round((actualIncome / plannedBudget) * 1000) / 10 : 0;
  const summaryRows = [
    {
      academic_year: yr,
      planned_budget: plannedBudget,
      actual_income: actualIncome,
      actual_expense: actualExpense,
      net_balance: netBalance,
      variance,
      notes: latestBudget?.notes || ""
    }
  ];

  window._budgetSummaryRows = summaryRows;

  area.innerHTML = `
    <h2 style="margin-top:0;">${t.budget} — ${yr}</h2>
    <div class="kpi-grid">
      <div class="kpi-card" style="background:linear-gradient(135deg,#1d4ed8,#2563eb);"><div class="kpi-title">${t.budgetTarget}</div><div class="kpi-val">${plannedBudget.toLocaleString()}</div><div class="kpi-sub">${t.currency}</div></div>
      <div class="kpi-card" style="background:linear-gradient(135deg,#15803d,#22c55e);"><div class="kpi-title">${t.budgetActualIncome}</div><div class="kpi-val">${actualIncome.toLocaleString()}</div><div class="kpi-sub">${t.budgetAchievement}: ${achievementPct}%</div></div>
      <div class="kpi-card" style="background:linear-gradient(135deg,#b45309,#f59e0b);"><div class="kpi-title">${t.budgetActualExpense}</div><div class="kpi-val">${actualExpense.toLocaleString()}</div><div class="kpi-sub">${t.currency}</div></div>
      <div class="kpi-card" style="background:linear-gradient(135deg,#6d28d9,#8b5cf6);"><div class="kpi-title">${t.kpiNet}</div><div class="kpi-val">${netBalance.toLocaleString()}</div><div class="kpi-sub">${t.budgetVariance}: ${variance.toLocaleString()}</div></div>
    </div>
    <div class="card-box">
      <h3 style="margin-top:0;">${t.budgetTarget} (${yr})</h3>
      <form id="budgetForm" class="grid-3">
        <div class="field"><label>${t.budgetTarget} (${t.currency})</label><input type="number" id="budPlanned" min="0" step="any" value="${plannedBudget}" required /></div>
        <div class="field"><label>${t.budgetNotes}</label><input id="budNotes" value="${escapeHtml(latestBudget?.notes || "")}" /></div>
        <div style="display:flex;align-items:flex-end;margin-bottom:10px;gap:8px;flex-wrap:wrap;">
          <button type="submit" class="btn-primary">${t.saveBtn}</button>
          <button type="button" class="btn-secondary" onclick="exportToExcel(window._budgetSummaryRows || [], 'legends_budget_${yr}')">${t.exportExcelBtn}</button>
          <button type="button" class="btn-secondary" onclick="exportToPDF(window._budgetSummaryRows || [], '${escapeHtml(t.budget)}')">${t.exportPdfBtn}</button>
        </div>
      </form>
    </div>
    <div class="card-box"><h3 style="margin-top:0;">${t.budget}</h3>${renderTable(summaryRows)}</div>
  `;

  document.getElementById("budgetForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const planned_amount = Number(document.getElementById("budPlanned").value || 0);
    const notes = document.getElementById("budNotes").value.trim();
    if (latestBudget && latestBudget.id) {
      await sb.from("budgets").update({ planned_amount, notes, updated_by: state.user }).eq("id", latestBudget.id);
    } else {
      await sb.from("budgets").insert({ academic_year: yr, planned_amount, notes, created_by: state.user });
    }
    await logAction("SAVE_BUDGET", `${yr} | ${planned_amount}`);
    alert(t.budgetSaved);
    await renderBudget(area);
  });
}

function filterTransactionsByPeriod(txs, period, refDateStr) {
  const base = refDateStr ? new Date(refDateStr + "T00:00:00") : new Date();
  const y = base.getFullYear(),
    m = base.getMonth(),
    d = base.getDate();
  const startOfDay = new Date(y, m, d),
    endOfDay = new Date(y, m, d, 23, 59, 59, 999);
  const startOfWeek = new Date(y, m, d - startOfDay.getDay()),
    endOfWeek = new Date(y, m, d - startOfDay.getDay() + 6, 23, 59, 59, 999);
  const startOfMonth = new Date(y, m, 1),
    endOfMonth = new Date(y, m + 1, 0, 23, 59, 59, 999);
  const startOfYear = new Date(y, 0, 1),
    endOfYear = new Date(y, 11, 31, 23, 59, 59, 999);
  let from = startOfDay,
    to = endOfDay;
  if (period === "weekly") {
    from = startOfWeek;
    to = endOfWeek;
  } else if (period === "monthly") {
    from = startOfMonth;
    to = endOfMonth;
  } else if (period === "yearly") {
    from = startOfYear;
    to = endOfYear;
  }
  return (txs || []).filter((tx) => {
    if (!tx.t_date) return false;
    const dt = new Date(String(tx.t_date).slice(0, 10) + "T12:00:00");
    return dt >= from && dt <= to;
  });
}

async function renderReports(area) {
  const t = T();
  const yr = getYear();
  const { data: txData } = await sb.from("transactions").select("*").eq("academic_year", yr).order("t_date", { ascending: false });
  window._reportAllTxs = txData || [];
  const todayStr = new Date().toISOString().slice(0, 10);

  area.innerHTML = `
    <h2 style="margin-top:0;">${t.reports} — ${yr}</h2>
    <div class="card-box">
      <div class="grid-3">
        <div class="field"><label>${t.repPeriodLabel}</label><select id="repPeriod" onchange="updateReportView()"><option value="daily">${t.repDaily}</option><option value="weekly">${t.repWeekly}</option><option value="monthly" selected>${t.repMonthly}</option><option value="yearly">${t.repYearly}</option></select></div>
        <div class="field"><label>${t.repDateLabel}</label><input type="date" id="repRefDate" value="${todayStr}" onchange="updateReportView()" /></div>
        <div style="display:flex;align-items:flex-end;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
          <button type="button" class="btn-secondary" onclick="exportCurrentReportExcel()">${t.exportExcelBtn}</button>
          <button type="button" class="btn-secondary" onclick="exportCurrentReportPDF()">${t.exportPdfBtn}</button>
        </div>
      </div>
    </div>
    <div id="reportSummaryKpis" class="kpi-grid"></div>
    <div id="reportTableBox" class="card-box"></div>
  `;
  updateReportView();
}

function updateReportView() {
  const t = T();
  const yr = getYear();
  const period = document.getElementById("repPeriod")?.value || "monthly";
  const refDate = document.getElementById("repRefDate")?.value || new Date().toISOString().slice(0, 10);
  const filtered = filterTransactionsByPeriod(window._reportAllTxs || [], period, refDate);
  window._reportFilteredTxs = filtered;
  const income = filtered.filter((x) => x.t_type === "income").reduce((s, x) => s + Number(x.amount || 0), 0);
  const expense = filtered.filter((x) => x.t_type !== "income").reduce((s, x) => s + Number(x.amount || 0), 0);
  const net = income - expense;
  const periodTitle =
    period === "daily" ? t.repDaily : period === "weekly" ? t.repWeekly : period === "monthly" ? t.repMonthly : t.repYearly;

  document.getElementById("reportSummaryKpis").innerHTML = `
    <div class="kpi-card" style="background:linear-gradient(135deg,#15803d,#22c55e);"><div class="kpi-title">${t.kpiIncome}</div><div class="kpi-val">${income.toLocaleString()}</div><div class="kpi-sub">${periodTitle} (${yr})</div></div>
    <div class="kpi-card" style="background:linear-gradient(135deg,#b45309,#f59e0b);"><div class="kpi-title">${t.kpiExpense}</div><div class="kpi-val">${expense.toLocaleString()}</div><div class="kpi-sub">${periodTitle} (${yr})</div></div>
    <div class="kpi-card" style="background:linear-gradient(135deg,#1d4ed8,#2563eb);"><div class="kpi-title">${t.kpiNet}</div><div class="kpi-val">${net.toLocaleString()}</div><div class="kpi-sub">${t.currency}</div></div>
    <div class="kpi-card" style="background:linear-gradient(135deg,#6d28d9,#8b5cf6);"><div class="kpi-title">${t.repTxCount}</div><div class="kpi-val">${filtered.length.toLocaleString()}</div><div class="kpi-sub">${refDate}</div></div>
  `;
  document.getElementById("reportTableBox").innerHTML = `<h3 style="margin-top:0;">${escapeHtml(periodTitle)} — ${escapeHtml(refDate)}</h3>${renderTable(filtered)}`;
}

function exportCurrentReportExcel() {
  const period = document.getElementById("repPeriod")?.value || "monthly";
  exportToExcel(window._reportFilteredTxs || [], `legends_report_${period}_${getYear()}`);
}

function exportCurrentReportPDF() {
  const t = T();
  const period = document.getElementById("repPeriod")?.value || "monthly";
  const label =
    period === "daily" ? t.repDaily : period === "weekly" ? t.repWeekly : period === "monthly" ? t.repMonthly : t.repYearly;
  exportToPDF(window._reportFilteredTxs || [], `${t.reports} — ${label}`);
}

async function renderCertificates(area) {
  const t = T();
  const yr = getYear();
  const [{ data: stData }, { data: acData }] = await Promise.all([
    sb.from("students").select("*").eq("academic_year", yr).order("id"),
    sb.from("academic_records").select("*").eq("academic_year", yr).order("id", { ascending: false })
  ]);

  const students = stData || [];
  const records = acData || [];

  if (!students.length) {
    area.innerHTML = `<h2 style="margin-top:0;">${t.certificates}</h2><div class="card-box">${escapeHtml(t.noStudentsFound)}</div>`;
    return;
  }

  window._certAllStudents = students;
  window._certFilteredStudents = students;
  window._certRecords = records;

  area.innerHTML = `
    <h2 style="margin-top:0;">${t.certificates} — ${yr}</h2>
    <div class="card-box">
      <h3 style="margin-top:0;">${t.searchStudentTitle}</h3>
      <div class="grid-4">
        <div class="field"><label>${t.fullName}</label><input id="certSearchQ" placeholder="${t.fullName}" /></div>
        <div class="field"><label>${t.phone}</label><input id="certSearchPhone" placeholder="${t.phone}" /></div>
        <div class="field"><label>${t.kpiStages}</label><select id="certSearchStage"><option value="all">${t.allStages}</option><option value="kg">${t.stageKg}</option><option value="primary">${t.stagePri}</option><option value="high">${t.stageHigh}</option></select></div>
        <div class="field"><label>${t.grade}</label><input id="certSearchGrade" placeholder="${t.grade}" /></div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px;">
        <button type="button" id="certSearchBtn" class="btn-primary">${t.searchBtn}</button>
        <button type="button" id="certResetBtn" class="btn-secondary">${t.resetBtn}</button>
      </div>
    </div>
    <div class="card-box no-print">
      <div class="field"><label>${t.students}</label><select id="certStSel" onchange="drawCertificate()"></select></div>
      <button type="button" class="btn-secondary" onclick="window.print()">${t.printBtn}</button>
    </div>
    <div id="certPreview"></div>
  `;

  document.getElementById("certSearchBtn").addEventListener("click", applyCertificateSearch);
  document.getElementById("certResetBtn").addEventListener("click", resetCertificateSearch);
  ["certSearchQ", "certSearchPhone", "certSearchGrade"].forEach((id) => {
    document.getElementById(id)?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        applyCertificateSearch();
      }
    });
  });

  applyCertificateSearch();
}

function applyCertificateSearch() {
  const t = T();
  const criteria = getSearchCriteria("cert");
  const matches = (window._certAllStudents || []).filter((s) => matchesSearchCriteria(s, criteria));
  window._certFilteredStudents = matches;
  const sel = document.getElementById("certStSel");
  if (!sel) return;

  if (!matches.length) {
    sel.innerHTML = `<option value="">${escapeHtml(t.noMatchingStudents)}</option>`;
    const prev = document.getElementById("certPreview");
    if (prev) prev.innerHTML = `<div class="card-box">—</div>`;
    return;
  }
  sel.innerHTML = matches
    .map((s) => `<option value="${s.id}">#${s.id} — ${escapeHtml(s.full_name)} (${escapeHtml(s.grade)}/${escapeHtml(s.section)})</option>`)
    .join("");
  drawCertificate();
}

function resetCertificateSearch() {
  ["Q", "Phone", "Grade"].forEach((s) => {
    const el = document.getElementById(`certSearch${s}`);
    if (el) el.value = "";
  });
  const stEl = document.getElementById("certSearchStage");
  if (stEl) stEl.value = "all";
  applyCertificateSearch();
}

function drawCertificate() {
  const t = T();
  const sid = Number(document.getElementById("certStSel")?.value);
  const s = (window._certFilteredStudents || window._certAllStudents || []).find((x) => Number(x.id) === sid);
  const prev = document.getElementById("certPreview");

  if (!s || !prev) return;

  const recs = (window._certRecords || []).filter(
    (r) => Number(r.student_id) === sid && r.subject && r.subject !== "-" && r.score && r.score !== "-"
  );
  const map = {};

  recs.forEach((r) => {
    const sub = cleanSubjectName(r.subject);
    if (!map[sub]) map[sub] = { t1: "-", t2: "-" };
    if (isSecondTermSubject(r.subject)) {
      map[sub].t2 = r.score;
    } else {
      map[sub].t1 = r.score;
    }
  });

  let rows = "";
  Object.keys(map).forEach((sub) => {
    const s1 = map[sub].t1;
    const s2 = map[sub].t2;
    const n1 = parseFloat(s1) || 0;
    const n2 = parseFloat(s2) || 0;

    let finalScore = "-";
    if (s1 !== "-" && s2 !== "-") finalScore = (n1 + n2) / 2;
    else if (s1 !== "-") finalScore = n1;
    else if (s2 !== "-") finalScore = n2;

    const clr = finalScore !== "-" && finalScore < 50 ? "#dc2626" : "#000";

    rows += `<tr>
      <td style="padding:12px; border-bottom:1px solid #e2e8f0; font-weight:bold; color:#000;">${escapeHtml(sub)}</td>
      <td style="padding:12px; text-align:center; border-bottom:1px solid #e2e8f0; color:#000;">${escapeHtml(s1)}</td>
      <td style="padding:12px; text-align:center; border-bottom:1px solid #e2e8f0; color:#000;">${escapeHtml(s2)}</td>
      <td style="padding:12px; text-align:center; border-bottom:1px solid #e2e8f0; font-weight:bold; font-size:18px; color:${clr};">${finalScore !== "-" ? finalScore : "-"}</td>
    </tr>`;
  });

  prev.innerHTML = `
    <div id="printableCert" style="background: #fff; width: 100%; max-width: 850px; margin: 0 auto; padding: 40px; border: 8px solid #2563eb; border-radius: 12px; box-shadow: 0 10px 30px rgba(0,0,0,0.1); font-family: 'Cairo', sans-serif; direction: ${t.dir};">
      <div style="text-align: center; margin-bottom: 30px; border-bottom: 2px dashed #cbd5e1; padding-bottom: 20px;">
        <img src="logo.png" alt="Logo" style="width: 120px; height: 120px; object-fit: contain; margin-bottom: 10px;" onerror="this.style.display='none'"/>
        <h1 style="margin: 0; font-size: 28px; color: #1e293b;">${escapeHtml(t.schoolName)}</h1>
        <p style="margin: 5px 0 0 0; color: #64748b; font-size: 15px;">${escapeHtml(t.schoolSub)}</p>
        <h2 style="margin: 20px 0 0 0; font-size: 22px; color: #2563eb; background: #eff6ff; display: inline-block; padding: 5px 20px; border-radius: 20px;">${escapeHtml(t.certificateTitle)}</h2>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 12px; background: #f8fafc; padding: 20px; border-radius: 10px; border: 1px solid #e2e8f0;">
        <div>
          <p style="margin: 0 0 10px 0; font-size: 16px;"><strong style="color: #475569;">${escapeHtml(t.studentName)}:</strong> <span style="color: #0f172a; font-weight: bold;">${escapeHtml(s.full_name)}</span></p>
          <p style="margin: 0 0 10px 0; font-size: 16px;"><strong style="color: #475569;">${escapeHtml(t.gradeLevel)}:</strong> <span style="color: #0f172a;">${escapeHtml(stageLabel(s.stage))} — ${escapeHtml(s.grade)} / ${escapeHtml(s.section)}</span></p>
        </div>
        <div>
          <p style="margin: 0 0 10px 0; font-size: 16px;"><strong style="color: #475569;">${escapeHtml(t.year)}:</strong> <span style="color: #0f172a;">${escapeHtml(s.academic_year)}</span></p>
        </div>
      </div>

      <h3 style="text-align: center; font-size: 14px; margin-bottom: 10px; color: #1e293b;">${escapeHtml(t.gradeReport)}</h3>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 12px; border: 1px solid #cbd5e1;">
        <thead>
          <tr>
            <th style="background-color: #1d4ed8 !important; color: #ffffff !important; padding: 10px; text-align: ${t.dir === "rtl" ? "right" : "left"}; font-size: 15px; font-weight: bold; border: 1px solid #1e40af;">${escapeHtml(t.subject)}</th>
            <th style="background-color: #1d4ed8 !important; color: #ffffff !important; padding: 10px; text-align: center; font-size: 14px; font-weight: bold; border: 1px solid #1e40af;">${escapeHtml(t.term1)}</th>
            <th style="background-color: #1d4ed8 !important; color: #ffffff !important; padding: 10px; text-align: center; font-size: 14px; font-weight: bold; border: 1px solid #1e40af;">${escapeHtml(t.term2)}</th>
            <th style="background-color: #1d4ed8 !important; color: #ffffff !important; padding: 10px; text-align: center; font-size: 14px; font-weight: bold; border: 1px solid #1e40af;">${escapeHtml(t.finalGrade)}</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>

      <div style="display: flex; justify-content: space-between; margin-top: 16px; padding-top: 8px;">
        <div style="text-align: center; width: 200px;">
          <p style="margin: 0 0 14px 0; font-size: 16px; font-weight: bold; color: #475569;">${escapeHtml(t.parentSignature)}</p>
          <p style="margin: 0; border-top: 2px solid #94a3b8; padding-top: 10px; font-size: 14px; color: #64748b;">${escapeHtml(t.signature)}</p>
        </div>
        <div style="text-align: center; width: 200px;">
          <p style="margin: 0 0 14px 0; font-size: 16px; font-weight: bold; color: #475569;">${escapeHtml(t.schoolManagement)}</p>
          <p style="margin: 0; border-top: 2px solid #94a3b8; padding-top: 10px; font-size: 14px; color: #64748b;">${escapeHtml(t.signatureStamp)}</p>
        </div>
      </div>
    </div>
  `;
}

// ==========================================================
// Users & Backup (Admin Only)
// ==========================================================
async function renderUsers(area) {
  const t = T();
  if (!isAdmin()) {
    area.innerHTML = `<h2 style="margin-top:0;">${t.users}</h2><div class="card-box">${escapeHtml(t.adminOnlyText)}</div>`;
    return;
  }

  const { data, error: usersErr } = await sb.rpc("list_app_users", {
    p_admin_username: state.user,
    p_admin_password_hash: state.passHash
  });
  if (usersErr) console.error("list_app_users error:", usersErr);

  const usersList = Array.isArray(data) ? data : [];
  window._usersList = usersList;
  window._usersArea = area;

  const userOptions = usersList
    .map((u) => {
      const emailPart = u.email ? ` (${escapeHtml(u.email)})` : "";
      return `<option value="${escapeHtml(u.username)}">${escapeHtml(u.username)} (${escapeHtml(u.role)})${emailPart}</option>`;
    })
    .join("");

  area.innerHTML = `
    <h2 style="margin-top:0;">${t.users}</h2>

    <div class="card-box">
      <h3 style="margin-top:0;">+ ${t.users}</h3>
      <form id="addUserForm" class="grid-4">
        <div class="field"><label>${t.username}</label><input id="newUName" required /></div>
        <div class="field"><label>${t.email}</label><input type="email" id="newUEmail" placeholder="name@example.com" /></div>
        <div class="field"><label>${t.password}</label><input type="password" id="newUPass" required minlength="4" /></div>
        <div class="field">
          <label>${t.role}</label>
          <select id="newURole">
            <option value="admin">${t.roleAdmin}</option>
            <option value="user">${t.roleUser}</option>
          </select>
        </div>
        <div style="grid-column:1/-1;"><button type="submit" class="btn-primary">${t.saveBtn}</button></div>
      </form>
    </div>

    <div class="card-box">
      <h3 style="margin-top:0;">${t.editBtn}</h3>
      <div class="grid-3">
        <div class="field"><label>${t.username}</label><select id="permTargetUser" onchange="syncUserEditFields()">${userOptions}</select></div>
        <div class="field"><label>${t.email}</label><input id="permTargetEmail" placeholder="name@example.com" /></div>
        <div class="field">
          <label>${t.role}</label>
          <select id="permTargetRole">
            <option value="admin">${t.roleAdmin}</option>
            <option value="user">${t.roleUser}</option>
          </select>
        </div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px;">
        <button type="button" class="btn-primary" onclick="updateSelectedUserRole()">${t.saveChanges}</button>
        <button type="button" class="btn-secondary" onclick="updateSelectedUserEmail()">${t.userEmailUpdated}</button>
        <button type="button" class="btn-secondary" onclick="setCustomPasswordForSelectedUser()">${t.changeMyPassBtn}</button>
        <button type="button" class="btn-secondary" onclick="resetSelectedUserPassword()">${t.passwordResetDone}</button>
        <button type="button" class="btn-danger" onclick="deleteSelectedUser()">${t.deleteBtn}</button>
      </div>
    </div>

    <div class="card-box">
      <h3 style="margin-top:0;">${t.users}</h3>
      ${renderTable(usersList.map((u) => ({ username: u.username, role: u.role, email: u.email || "" })))}
    </div>

    <div class="card-box">
      <h3 style="margin-top:0;">${t.backup || "Backup"}</h3>
      <div style="display:flex;flex-wrap:wrap;gap:8px;">
        <button type="button" class="btn-secondary" onclick="createYearBackup()">${t.backup || "Backup"}</button>
        <button type="button" class="btn-secondary" onclick="triggerRestoreBackup()">${t.restore || "Restore"}</button>
        <button type="button" class="btn-danger" onclick="resetCurrentYearData()">${t.resetData || "Reset Year Data"}</button>
        <input type="file" id="restoreBackupInput" accept="application/json" style="display:none;" onchange="handleRestoreBackupFile(event)" />
      </div>
    </div>
  `;

  document.getElementById("addUserForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const u = document.getElementById("newUName").value.trim();
    let em = document.getElementById("newUEmail").value.trim();
    const p = document.getElementById("newUPass").value;
    const r = document.getElementById("newURole").value;
    if (!u || !p) return;

    // إذا لم يُدخل المدير بريداً، نصنع بريداً وهمياً تلقائياً
    if (!em) em = `${u}@legends-gmail.com`;

    // 1) إنشاء/تحديث المستخدم في جدول app_users
    await sb.rpc("upsert_app_user_v2", {
      p_admin_username: state.user,
      p_admin_password_hash: state.passHash,
      p_target_username: u,
      p_target_password_hash: await sha256Hex(p),
      p_target_role: r
    });

    // 2) ربط البريد (الوهمي أو الحقيقي) بحساب المستخدم
    try {
      await sb.rpc("update_app_user_email", {
        p_admin_username: state.user,
        p_admin_password_hash: state.passHash,
        p_target_username: u,
        p_new_email: em
      });
    } catch (err) {
      console.log("update email note:", err?.message);
    }

    // 3) إنشاء حساب Auth تلقائياً بنفس البريد وكلمة المرور
    try {
      await sb.auth.signUp({ email: em, password: p });
    } catch (err) {
      console.log("Auth signUp note:", err?.message);
    }

    await logAction("CREATE_USER", `${u} (${r}) — ${em}`);
    await renderUsers(area);
  });

  syncUserEditFields();
}

function syncUserEditFields() {
  const uname = document.getElementById("permTargetUser")?.value;
  const found = (window._usersList || []).find((x) => x.username === uname);
  if (found) {
    document.getElementById("permTargetRole").value = found.role;
    document.getElementById("permTargetEmail").value = found.email || "";
  }
}

async function updateSelectedUserRole() {
  if (!isAdmin()) return;
  const uname = document.getElementById("permTargetUser")?.value;
  const newRole = document.getElementById("permTargetRole")?.value;
  if (!uname || !newRole) return;
  await sb.rpc("upsert_app_user_v2", {
    p_admin_username: state.user,
    p_admin_password_hash: state.passHash,
    p_target_username: uname,
    p_target_password_hash: "",
    p_target_role: newRole
  });
  alert(T().userUpdated);
  await renderUsers(window._usersArea);
}

async function updateSelectedUserEmail() {
  if (!isAdmin()) return;
  const uname = document.getElementById("permTargetUser")?.value;
  const newEmail = document.getElementById("permTargetEmail")?.value.trim();
  if (!uname) return;

  const { error: emailRpcErr } = await sb.rpc("update_app_user_email", {
    p_admin_username: state.user,
    p_admin_password_hash: state.passHash,
    p_target_username: uname,
    p_new_email: newEmail
  });
  if (emailRpcErr) return alert(emailRpcErr.message);

  if (newEmail) {
    const { error } = await sb.auth
      .signUp({
        email: newEmail,
        password: "LegendsAuthSync#2026!"
      })
      .catch(() => ({}));

    if (error) {
      console.log("Auth sync note:", error.message);
    }
  }

  alert(T().userEmailUpdated);
  await renderUsers(window._usersArea);
}

async function setCustomPasswordForSelectedUser() {
  if (!isAdmin()) return;
  const t = T();
  const uname = document.getElementById("permTargetUser")?.value;
  const newPass = prompt(t.enterNewPassPrompt);
  if (!uname || !newPass) return;
  const foundUser = (window._usersList || []).find((x) => x.username === uname);
  const { error: passRpcErr } = await sb.rpc("upsert_app_user_v2", {
    p_admin_username: state.user,
    p_admin_password_hash: state.passHash,
    p_target_username: uname,
    p_target_password_hash: await sha256Hex(newPass),
    p_target_role: foundUser ? foundUser.role : "user"
  });

  if (passRpcErr) return alert(passRpcErr.message);
  alert(t.userPassChanged);
}

async function resetSelectedUserPassword() {
  if (!isAdmin()) return;
  const uname = document.getElementById("permTargetUser")?.value;
  if (!uname) return;
  const foundUser = (window._usersList || []).find((x) => x.username === uname);
  const { error: resetRpcErr } = await sb.rpc("upsert_app_user_v2", {
    p_admin_username: state.user,
    p_admin_password_hash: state.passHash,
    p_target_username: uname,
    p_target_password_hash: await sha256Hex("admin123"),
    p_target_role: foundUser ? foundUser.role : "user"
  });
  if (resetRpcErr) return alert(resetRpcErr.message);
  alert(T().passwordResetDone);
}

async function deleteSelectedUser() {
  if (!isAdmin()) return;
  const uname = document.getElementById("permTargetUser")?.value;
  if (uname === "admin") return alert(T().cannotDeleteAdmin);
  if (!uname || !confirm(T().confirmDeleteUser)) return;
  const { error: delRpcErr } = await sb.rpc("delete_app_user", {
    p_admin_username: state.user,
    p_admin_password_hash: state.passHash,
    p_target_username: uname
  });
  if (delRpcErr) return alert(delRpcErr.message);
  alert(T().userDeleted);
  await renderUsers(window._usersArea);
}

async function createYearBackup() {
  if (!isAdmin()) return;
  const yr = getYear();
  const [
    { data: students },
    { data: teachers },
    { data: subjects },
    { data: schedules },
    { data: academic_records },
    { data: transactions },
    { data: budgets }
  ] = await Promise.all([
    sb.from("students").select("*").eq("academic_year", yr),
    sb.from("teachers").select("*").eq("academic_year", yr),
    sb.from("subjects").select("*").eq("academic_year", yr),
    sb.from("schedules").select("*").eq("academic_year", yr),
    sb.from("academic_records").select("*").eq("academic_year", yr),
    sb.from("transactions").select("*").eq("academic_year", yr),
    sb.from("budgets").select("*").eq("academic_year", yr)
  ]);
  const studentIds = (students || []).map((s) => s.id);
  let student_payments = [];
  if (studentIds.length > 0) {
    const { data: payRows } = await sb.from("student_payments").select("*").in("student_id", studentIds);
    student_payments = payRows || [];
  }
  const backupPayload = {
    system: "Legends SMS",
    academic_year: yr,
    created_at: new Date().toISOString(),
    data: {
      students: students || [],
      teachers: teachers || [],
      subjects: subjects || [],
      schedules: schedules || [],
      academic_records: academic_records || [],
      student_payments,
      transactions: transactions || [],
      budgets: budgets || []
    }
  };
  const blob = new Blob([JSON.stringify(backupPayload, null, 2)], { type: "application/json;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `legends_backup_${yr}.json`;
  a.click();
  URL.revokeObjectURL(url);
  alert(T().backupDone);
}

function triggerRestoreBackup() {
  if (!isAdmin()) return;
  const input = document.getElementById("restoreBackupInput");
  if (input) {
    input.value = "";
    input.click();
  }
}

async function handleRestoreBackupFile(event) {
  if (!isAdmin()) return;
  const t = T();
  const file = event.target?.files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    const d = parsed?.data;
    if (!d || !Array.isArray(d.students)) return alert(t.invalidBackupFile);
    const yr = parsed.academic_year || getYear();
    if (!confirm(`${t.confirmRestoreBackup} (${yr})`)) return;

    const cleanRows = (rows) =>
      (rows || []).map((row) => {
        const copy = { ...row };
        delete copy.id;
        return copy;
      });
    const oldIdToNewId = new Map();

    if (d.students.length) {
      const oldIds = d.students.map((s) => s.id);
      const { data: inserted, error } = await sb.from("students").insert(cleanRows(d.students)).select("id");
      if (error) throw error;
      inserted.forEach((ins, idx) => oldIdToNewId.set(oldIds[idx], ins.id));
    }
    if (d.student_payments?.length) {
      await sb.from("student_payments").insert(
        d.student_payments.map((p) => ({
          ...p,
          id: undefined,
          student_id: oldIdToNewId.get(p.student_id) || p.student_id
        }))
      );
    }
    if (d.teachers?.length) await sb.from("teachers").insert(cleanRows(d.teachers));
    if (d.subjects?.length) await sb.from("subjects").insert(cleanRows(d.subjects));
    if (d.schedules?.length) await sb.from("schedules").insert(cleanRows(d.schedules));
    if (d.academic_records?.length) {
      await sb.from("academic_records").insert(
        d.academic_records.map((r) => ({
          ...r,
          id: undefined,
          student_id: oldIdToNewId.get(r.student_id) || r.student_id
        }))
      );
    }
    if (d.transactions?.length) await sb.from("transactions").insert(cleanRows(d.transactions));
    if (d.budgets?.length) await sb.from("budgets").insert(cleanRows(d.budgets));

    alert(t.restoreDone);
    await refreshCurrentSection();
  } catch (err) {
    alert(`${t.restoreFailed}: ${err.message}`);
  }
}

async function resetCurrentYearData() {
  if (!isAdmin()) return;
  const t = T();
  const yr = getYear();
  if (!confirm(`${t.confirmResetData} (${yr})`)) return;

  await Promise.all([
    sb.from("transactions").delete().eq("academic_year", yr),
    sb.from("academic_records").delete().eq("academic_year", yr),
    sb.from("schedules").delete().eq("academic_year", yr),
    sb.from("subjects").delete().eq("academic_year", yr),
    sb.from("teachers").delete().eq("academic_year", yr),
    sb.from("budgets").delete().eq("academic_year", yr)
  ]);

  const { data: stRows } = await sb.from("students").select("id").eq("academic_year", yr);
  const ids = (stRows || []).map((s) => s.id);
  if (ids.length) {
    await sb.from("student_payments").delete().in("student_id", ids);
    await sb.from("students").delete().eq("academic_year", yr);
  }

  await logAction("RESET_YEAR_DATA", yr);
  alert(t.resetDone);
  await refreshCurrentSection();
}

// ==========================================================
// Export Functions (Excel + PDF + Auto Sequence)
// ==========================================================
function exportToExcel(rows, fileName = "export") {
  if (!rows || !rows.length) return alert("لا توجد بيانات للتصدير");
  const t = T();

  const localized = rows.map((r, idx) => {
    const out = {};
    out[t.seqCol || "ت"] = idx + 1;
    for (const [k, v] of Object.entries(r)) {
      if (k === "id" || k === "student_id") continue;
      const colKey = "col_" + k;
      let val = v === null || v === undefined ? "" : v;
      if (k === "stage") val = stageLabel(val);
      if (k === "status") val = translateInstallmentStatus(val);
      out[t[colKey] || k] = val;
    }
    return out;
  });

  const headers = Object.keys(localized[0]);

  if (window.XLSX) {
    const aoa = [headers, ...localized.map((row) => headers.map((h) => row[h]))];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = headers.map(() => ({ wch: 18 }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
    XLSX.writeFile(wb, `${fileName}.xlsx`);
    return;
  }

  let csv = "\uFEFF" + headers.join(",") + "\n";
  localized.forEach((row) => {
    csv +=
      headers
        .map((h) => `"${String(row[h] ?? "").replace(/"/g, '""')}"`)
        .join(",") + "\n";
  });
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${fileName}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function exportToPDF(rows, title = "Report") {
  if (!rows || !rows.length) return alert("لا توجد بيانات للتصدير");
  const t = T();

  const localized = rows.map((r, idx) => {
    const out = {};
    out[t.seqCol || "ت"] = idx + 1;
    for (const [k, v] of Object.entries(r)) {
      if (k === "id" || k === "student_id") continue;
      const colKey = "col_" + k;
      let val = v === null || v === undefined ? "" : v;
      if (k === "stage") val = stageLabel(val);
      if (k === "status") val = translateInstallmentStatus(val);
      out[t[colKey] || k] = val;
    }
    return out;
  });

  const headers = Object.keys(localized[0]);
  const thead = headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");
  const tbody = localized
    .map((r) => "<tr>" + headers.map((h) => `<td>${escapeHtml(r[h])}</td>`).join("") + "</tr>")
    .join("");

  const win = window.open("", "_blank");
  if (!win) return alert("يرجى السماح بالنوافذ المنبثقة للطباعة");
  win.document.write(`
    <!DOCTYPE html>
    <html dir="${t.dir}" lang="${state.lang}">
    <head>
      <meta charset="UTF-8">
      <title>${escapeHtml(title)}</title>
      <style>
        body { font-family: 'Cairo', Arial, sans-serif; padding: 20px; direction: ${t.dir}; }
        h2 { text-align: center; margin-bottom: 20px; }
        table { width: 100%; border-collapse: collapse; font-size: 13px; }
        th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: ${t.dir === "rtl" ? "right" : "left"}; }
        th { background: #2563eb; color: #fff; }
        tr:nth-child(even) { background: #f8fafc; }
        @media print { body { padding: 0; } }
      </style>
    </head>
    <body>
      <h2>${escapeHtml(title)}</h2>
      <table>
        <thead><tr>${thead}</tr></thead>
        <tbody>${tbody}</tbody>
      </table>
      <script>window.onload = () => window.print();<\/script>
    </body>
    </html>
  `);
  win.document.close();
}

function translateInstallmentStatus(val) {
  const t = T();
  if (!val) return "";
  if (val.includes("لم يدفع")) return t.statusNoPayment || "لم يدفع أي قسط";
  if (val.includes("مكتمل")) return t.statusPaidFull || "مكتمل الدفع ✅";
  if (val.includes("قسط واحد")) return t.statusOneLeft || "باقي عليه قسط واحد";
  if (val.includes("قسطان")) return t.statusTwoLeft || "باقي عليه قسطان";
  if (val.includes("باقي عليه")) return val.replace("باقي عليه", t.statusRemainingPrefix || "باقي عليه");
  return val;
}

// ==========================================================
// Add New Translation Keys (Installments Status)
// ==========================================================
if (typeof UI_TEXT !== "undefined") {
  Object.assign(UI_TEXT.ar, {
    seqCol: "ت",
    col_phone: "رقم الهاتف",
    installmentStatusTitle: "حالة الأقساط للطلاب (من دفع ومن لم يدفع)",
    filterInstallmentStatus: "فلتر حالة القسط",
    statusNoPayment: "لم يدفع أي قسط",
    statusPaidFull: "مكتمل الدفع ✅",
    statusOneLeft: "باقي عليه قسط واحد",
    statusTwoLeft: "باقي عليه قسطان",
    statusRemainingPrefix: "باقي عليه",
    installmentsWord: "أقساط",
    hasRemainingLabel: "عليه متبقي",
    col_student_name: "اسم الطالب",
    col_stage: "المرحلة",
    col_grade: "الصف",
    col_tuition_fee: "الرسوم",
    col_paid_amount: "المدفوع",
    col_remaining: "المتبقي",
    col_paid_installments: "الأقساط المدفوعة",
    col_remaining_installments: "الأقساط المتبقية",
    col_status: "الحالة"
  });

  Object.assign(UI_TEXT.ku, {
    seqCol: "ژ",
    col_phone: "ژمارەی مۆبایل",
    installmentStatusTitle: "دۆخی قیستەکان بۆ قوتابیان (کێ داوە و کێ نەداوە)",
    filterInstallmentStatus: "فلتەری دۆخی قیست",
    statusNoPayment: "هیچ قیستێکی نەداوە",
    statusPaidFull: "بە تەواوی دراوە ✅",
    statusOneLeft: "یەک قیستی ماوە",
    statusTwoLeft: "دوو قیستی ماوە",
    statusRemainingPrefix: "ماوە",
    installmentsWord: "قیست",
    hasRemainingLabel: "ماوەی هەیە",
    col_student_name: "ناوی قوتابی",
    col_stage: "قۆناغ",
    col_grade: "پۆل",
    col_tuition_fee: "کرێ",
    col_paid_amount: "دراو",
    col_remaining: "ماوە",
    col_paid_installments: "قیستەکانی دراو",
    col_remaining_installments: "قیستەکانی ماوە",
    col_status: "دۆخ"
  });

  Object.assign(UI_TEXT.en, {
    seqCol: "No.",
    col_phone: "Phone Number",
    installmentStatusTitle: "Student Installment Status (Paid / Unpaid)",
    filterInstallmentStatus: "Filter Installment Status",
    statusNoPayment: "No installment paid",
    statusPaidFull: "Fully Paid ✅",
    statusOneLeft: "1 installment left",
    statusTwoLeft: "2 installments left",
    statusRemainingPrefix: "Remaining",
    installmentsWord: "installments",
    hasRemainingLabel: "Has Remaining",
    col_student_name: "Student Name",
    col_stage: "Stage",
    col_grade: "Grade",
    col_tuition_fee: "Tuition Fee",
    col_paid_amount: "Paid",
    col_remaining: "Remaining",
    col_paid_installments: "Paid Installments",
    col_remaining_installments: "Remaining Installments",
    col_status: "Status"
  });
}

// ==========================================================
// Init — فرض حالة العرض الابتدائية عند تحميل الصفحة
// ==========================================================
function initAuthGate() {
  const appView = document.getElementById("appView");
  const loginView = document.getElementById("loginView");
  if (appView) appView.classList.add("hidden");
  if (loginView) loginView.classList.remove("hidden");
  document.body.classList.remove("is-authenticated");
  showLoginBox();
  applyLanguage(state.lang);
  populateAcademicYears();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initAuthGate);
} else {
  initAuthGate();
}