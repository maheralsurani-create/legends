// ==========================================================
// Legends School & Kindergarten — app.js (Final Clean Version)
// ==========================================================

const SUPABASE_URL = "https://ndjfaqwysaqsetpxjpjd.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_1XE0geNYGP_gX1TSxY4xhw_GC_L8hqb";

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const state = {
  lang: localStorage.getItem("legends_lang") || "ar",
  section: "dashboard",
  user: null,
  role: null,
  recoveryEmail: null
};

const SECTIONS = [
  "dashboard", "students", "teachers", "parents", "stages", "subjects",
  "schedule", "attendance", "exams", "finance", "budget", "reports",
  "certificates", "users", "myAccount"
];

function T() {
  return UI_TEXT[state.lang] || UI_TEXT.ar;
}

// ==========================================================
// 1. Academic Years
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
    if (previousVal ? label === previousVal : label === currentAcademicYear) {
      opt.selected = true;
    }
    select.appendChild(opt);
  }
}

function getYear() {
  const el = document.getElementById("yearSelect");
  return el && el.value ? el.value : "2026-2027";
}

// ==========================================================
// 2. Date formatting
// ==========================================================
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
  return st || "";
}

async function sha256Hex(text) {
  const enc = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-256", enc);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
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

// ==========================================================
// 3. UI & Language
// ==========================================================
function setLanguage(lang) {
  state.lang = lang;
  localStorage.setItem("legends_lang", lang);
  applyLanguage();
  if (state.user) {
    renderNav();
    refreshCurrentSection();
  }
}

function applyLanguage() {
  const t = T();
  document.documentElement.lang = state.lang;
  document.documentElement.dir = t.dir;
  document.body.style.direction = t.dir;

  document.querySelectorAll(".lang-btn").forEach((btn) => {
    const txt = btn.textContent.trim();
    const isMatch =
      (state.lang === "ar" && txt === "عربي") ||
      (state.lang === "ku" && txt === "كردي") ||
      (state.lang === "en" && txt === "English");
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
    setText("currentRoleBadge", state.role === "admin" ? t.roleAdmin : t.roleUser);
  }
}

function renderNav() {
  const t = T();
  const wrap = document.getElementById("navButtons");
  if (!wrap) return;
  wrap.innerHTML = "";
  SECTIONS.forEach((sec) => {
    if (sec === "users" && state.role !== "admin") return;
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
// 4. Auth screens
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
  document.getElementById("appView")?.classList.add("hidden");
  document.getElementById("loginView")?.classList.remove("hidden");
  document.getElementById("loginBox")?.classList.add("hidden");
  document.getElementById("forgotPassBox")?.classList.add("hidden");
  document.getElementById("recoveryResetBox")?.classList.remove("hidden");
  const infoEl = document.getElementById("recoveryUserInfo");
  if (infoEl) infoEl.textContent = email ? `📧 ${email}` : "";
}

sb.auth.onAuthStateChange((event, session) => {
  if (event === "PASSWORD_RECOVERY" && session?.user?.email) {
    showRecoveryResetBox(session.user.email);
  }
});

document.getElementById("forgotPassForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const t = T();
  const emailVal = (document.getElementById("forgotEmailInput")?.value || "").trim();
  const msgEl = document.getElementById("forgotMsg");
  if (!msgEl) return;
  msgEl.style.color = "#64748b";
  msgEl.textContent = "⏳ ...";

  const { data: userMatch } = await sb.from("users").select("username, email").ilike("email", emailVal).maybeSingle();

  if (!userMatch) {
    msgEl.style.color = "#dc2626";
    msgEl.textContent = t.emailNotFound;
    return;
  }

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
    msgEl.textContent = "Session expired. Please request a new recovery link.";
    return;
  }

  await sb.auth.updateUser({ password: p1 }).catch(() => {});
  const newHash = await sha256Hex(p1);
  const { data: updatedUsername, error: rpcErr } = await sb.rpc("reset_password_by_email", { p_email: targetEmail, p_new_hash: newHash });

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

document.getElementById("loginForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const t = T();
  const u = (document.getElementById("loginUser")?.value || "").trim();
  const p = document.getElementById("loginPass")?.value || "";
  const errEl = document.getElementById("loginError");
  if (errEl) errEl.textContent = "";

  const hashed = await sha256Hex(p);
  const { data, error } = await sb.from("users").select("username, password_hash, role").eq("username", u).maybeSingle();

  if (error || !data || data.password_hash !== hashed) {
    if (errEl) errEl.textContent = t.wrongCreds;
    return;
  }

  state.user = data.username;
  state.role = data.role;
  state.section = "dashboard";
  document.getElementById("loginView")?.classList.add("hidden");
  document.getElementById("appView")?.classList.remove("hidden");
  populateAcademicYears();
  applyLanguage();
  renderNav();
  await logAction("LOGIN", "Logged into Legends Web SMS");
  refreshCurrentSection();
});

function logout() {
  state.user = null;
  state.role = null;
  document.getElementById("appView")?.classList.add("hidden");
  document.getElementById("loginView")?.classList.remove("hidden");
  showLoginBox();
  const passEl = document.getElementById("loginPass");
  if (passEl) passEl.value = "";
}

// ==========================================================
// Helpers & Global Search
// ==========================================================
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
  const tbody = localized.map(r => "<tr>" + headers.map(h => `<td>${escapeHtml(r[h])}</td>`).join("") + "</tr>").join("");
  return `<div class="table-wrap"><table><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table></div>`;
}

function escapeHtml(str) {
  return String(str ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function buildStudentLookupMap(students = []) {
  const map = new Map();
  (students || []).forEach((s) => map.set(Number(s.id), s));
  return map;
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
  if (q && !nameVal.includes(q) && !parentVal.includes(q) && !phoneVal.includes(q) && !stageVal.includes(q) && !stageTxt.includes(q) && !gradeVal.includes(q) && !idVal.includes(q)) return false;
  return true;
}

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
  else if (state.section === "budget") await renderBudget(area);
  else if (state.section === "reports") await renderReports(area);
  else if (state.section === "certificates") await renderCertificates(area);
  else if (state.section === "users") await renderUsers(area);
  else if (state.section === "myAccount") await renderMyAccount(area);
}

// ==========================================================
// SECTION: Dashboard & My Account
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
  const absentToday = acads.filter((a) => String(a.rec_date) === todayStr && /غائب|نەبوو|absent/i.test(String(a.attendance || ""))).length;
  const kgCnt = students.filter((s) => s.stage === "kg").length;
  const priCnt = students.filter((s) => s.stage === "primary").length;
  const highCnt = students.filter((s) => s.stage === "high").length;

  area.innerHTML = `
    <h2 style="margin-top:0;">${t.dashboard} — ${yr}</h2>
    <div class="kpi-grid">
      <div class="kpi-card" style="background:linear-gradient(135deg,#1d4ed8,#2563eb);">
        <div class="kpi-title">${t.kpiStudents}</div>
        <div class="kpi-val">${students.length.toLocaleString()}</div>
        <div class="kpi-sub">${t.stageKg}: ${kgCnt} | ${t.stagePri}: ${priCnt} | ${t.stageHigh}: ${highCnt}</div>
      </div>
      <div class="kpi-card" style="background:linear-gradient(135deg,#047857,#10b981);">
        <div class="kpi-title">${t.kpiTeachers}</div>
        <div class="kpi-val">${teachers.length.toLocaleString()}</div>
        <div class="kpi-sub">${yr}</div>
      </div>
      <div class="kpi-card" style="background:linear-gradient(135deg,#6d28d9,#8b5cf6);">
        <div class="kpi-title">${t.kpiStages}</div>
        <div class="kpi-val">3</div>
        <div class="kpi-sub">${t.stageKg} • ${t.stagePri} • ${t.stageHigh}</div>
      </div>
      <div class="kpi-card" style="background:linear-gradient(135deg,#b45309,#f59e0b);">
        <div class="kpi-title">${t.kpiAbsent}</div>
        <div class="kpi-val">${absentToday.toLocaleString()}</div>
        <div class="kpi-sub">${todayStr}</div>
      </div>
      <div class="kpi-card" style="background:linear-gradient(135deg,#15803d,#22c55e);">
        <div class="kpi-title">${t.kpiIncome}</div>
        <div class="kpi-val">${income.toLocaleString()}</div>
        <div class="kpi-sub">${t.currency}</div>
      </div>
      <div class="kpi-card" style="background:linear-gradient(135deg,#be123c,#f43f5e);">
        <div class="kpi-title">${t.kpiRem}</div>
        <div class="kpi-val">${rem.toLocaleString()}</div>
        <div class="kpi-sub">${t.currency}</div>
      </div>
    </div>
    <div class="card-box">
      <h3 style="margin-top:0;">${t.students}</h3>
      ${renderTable(students.slice(0, 10))}
    </div>
  `;
}

async function renderMyAccount(area) {
  const t = T();
  const { data: me } = await sb.from("users").select("username, email, role, created_at").eq("username", state.user).maybeSingle();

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
      <div class="card-box">
        <h3 style="margin-top:0;">${t.email}</h3>
        <form id="selfUpdateEmailForm">
          <div class="field"><label>${t.email}</label><input type="email" id="selfEmailInput" value="${escapeHtml(me?.email || "")}" placeholder="name@example.com" required /></div>
          <button type="submit" class="btn-primary">${t.updateEmailBtn}</button>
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
    const { data: checkUser } = await sb.from("users").select("password_hash").eq("username", state.user).maybeSingle();
    if (!checkUser || checkUser.password_hash !== curHash) return alert(t.wrongCurrentPass);

    const newHash = await sha256Hex(newP);
    await sb.from("users").update({ password_hash: newHash }).eq("username", state.user);
    await logAction("CHANGE_OWN_PASSWORD", state.user);
    alert(t.userPassChanged);
    document.getElementById("selfCurPass").value = "";
    document.getElementById("selfNewPass").value = "";
    document.getElementById("selfConfPass").value = "";
  });

  document.getElementById("selfUpdateEmailForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const newEmail = document.getElementById("selfEmailInput").value.trim();
    if (!newEmail) return;
    await sb.from("users").update({ email: newEmail }).eq("username", state.user);
    await logAction("UPDATE_OWN_EMAIL", `${state.user} -> ${newEmail}`);
    alert(t.userEmailUpdated);
  });
}

// ==========================================================
// SECTION: Students
// ==========================================================
function renderStudentsTableWithActions(rows) {
  const t = T();
  if (!rows || !rows.length) return `<p style="color:#64748b;margin:8px 0;">—</p>`;
  const localized = rows.map(localizeRow);
  const headers = Object.keys(localized[0]);
  const thead = `<th>${escapeHtml(t.actionsCol)}</th>` + headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");
  const tbody = rows.map((rawRow, idx) => {
    const locRow = localized[idx];
    const cells = headers.map((h) => `<td>${escapeHtml(locRow[h])}</td>`).join("");
    return `
      <tr>
        <td>
          <button type="button" class="btn-secondary" style="padding:4px 10px;font-size:12px;" onclick="openEditStudent(${rawRow.id})">${t.editBtn}</button>
          <button type="button" class="btn-danger" style="padding:4px 10px;font-size:12px;margin-inline-start:6px;" onclick="deleteStudent(${rawRow.id})">${t.deleteBtn}</button>
        </td>
        ${cells}
      </tr>
    `;
  }).join("");
  return `<div class="table-wrap"><table><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table></div>`;
}

async function renderStudents(area) {
  const t = T();
  const yr = getYear();
  const { data, error } = await sb.from("students").select("*").eq("academic_year", yr).order("id", { ascending: false });

  if (error) alert("Error loading students: " + error.message);

  const students = (data || []).map((s) => ({
    ...s,
    remaining: Math.max(0, Number(s.tuition_fee || 0) - Number(s.paid_amount || 0))
  }));

  window._allStudents = students;
  window._studentsArea = area;

  const quickOptions = students.map((s) => `<option value="${s.id}">#${s.id} — ${escapeHtml(s.full_name)} (${escapeHtml(s.grade)}/${escapeHtml(s.section)})</option>`).join("");

  area.innerHTML = `
    <h2 style="margin-top:0;">${t.students} — ${yr}</h2>
    <div class="card-box">
      <h3 style="margin-top:0;">${t.addStudentBtn}</h3>
      <form id="addStudentForm">
        <div class="grid-3">
          <div class="field"><label>${t.fullName}</label><input id="stName" required /></div>
          <div class="field"><label>${t.parentName}</label><input id="stParent" /></div>
          <div class="field"><label>${t.phone}</label><input id="stPhone" /></div>
        </div>
        <div class="grid-4">
          <div class="field"><label>${t.kpiStages}</label><select id="stStage"><option value="kg">${t.stageKg}</option><option value="primary">${t.stagePri}</option><option value="high">${t.stageHigh}</option></select></div>
          <div class="field"><label>${t.grade}</label><input id="stGrade" value="KG-1" /></div>
          <div class="field"><label>${t.section}</label><input id="stSection" value="A" /></div>
          <div class="field"><label>${t.tuitionFee} (${t.currency})</label><input type="number" id="stFee" value="1500000" min="0" step="any" /></div>
        </div>
        <button type="submit" class="btn-primary">${t.addStudentBtn}</button>
      </form>
    </div>

    <div class="card-box">
      <h3 style="margin-top:0;">${t.editBtn} / ${t.deleteBtn}</h3>
      <div class="grid-2">
        <div class="field"><label>${t.students}</label><select id="quickStudentSelect">${quickOptions}</select></div>
        <div style="display:flex;align-items:flex-end;gap:8px;margin-bottom:10px;">
          <button type="button" class="btn-primary" onclick="openEditStudent(document.getElementById('quickStudentSelect').value)">${t.editBtn}</button>
          <button type="button" class="btn-danger" onclick="deleteStudent(document.getElementById('quickStudentSelect').value)">${t.deleteBtn}</button>
        </div>
      </div>
    </div>

    <div id="editStudentBox" class="card-box hidden"></div>

    <div class="card-box">
      <h3 style="margin-top:0;">${t.searchPlaceholder}</h3>
      <div class="grid-3">
        <div class="field"><label>${t.searchPlaceholder}</label><input id="stSearch" oninput="filterStudentsTable()" placeholder="${t.searchPlaceholder}" /></div>
        <div class="field"><label>${t.kpiStages}</label><select id="stFilterStage" onchange="filterStudentsTable()"><option value="all">${t.allStages}</option><option value="kg">${t.stageKg}</option><option value="primary">${t.stagePri}</option><option value="high">${t.stageHigh}</option></select></div>
        <div class="field"><label>${t.grade}</label><input id="stFilterGrade" oninput="filterStudentsTable()" placeholder="${t.grade}" /></div>
      </div>
      <div id="studentsTableContainer">${renderStudentsTableWithActions(students)}</div>
    </div>
  `;

  document.getElementById("addStudentForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      academic_year: yr,
      full_name: document.getElementById("stName").value.trim(),
      parent_name: document.getElementById("stParent").value.trim(),
      phone: document.getElementById("stPhone").value.trim(),
      stage: document.getElementById("stStage").value,
      grade: document.getElementById("stGrade").value.trim(),
      section: document.getElementById("stSection").value.trim(),
      tuition_fee: Number(document.getElementById("stFee").value || 0),
      paid_amount: 0
    };
    if (!payload.full_name) return;
    await sb.from("students").insert(payload);
    await logAction("ADD_STUDENT", payload.full_name);
    await renderStudents(area);
  });
}

function openEditStudent(studentId) {
  const t = T();
  const s = (window._allStudents || []).find((x) => Number(x.id) === Number(studentId));
  if (!s) return;
  const box = document.getElementById("editStudentBox");
  box.classList.remove("hidden");
  box.innerHTML = `
    <h3 style="margin-top:0;">${t.editBtn} — #${s.id} (${escapeHtml(s.full_name)})</h3>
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
        <div class="field"><label>${t.tuitionFee} (${t.currency})</label><input type="number" id="editStFee" value="${Number(s.tuition_fee || 0)}" min="0" step="any" /></div>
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
    const updated = {
      full_name: document.getElementById("editStName").value.trim(),
      parent_name: document.getElementById("editStParent").value.trim(),
      phone: document.getElementById("editStPhone").value.trim(),
      stage: document.getElementById("editStStage").value,
      grade: document.getElementById("editStGrade").value.trim(),
      section: document.getElementById("editStSection").value.trim(),
      tuition_fee: Number(document.getElementById("editStFee").value || 0)
    };
    if (!updated.full_name) return;
    await sb.from("students").update(updated).eq("id", s.id);
    await logAction("UPDATE_STUDENT", `#${s.id} | ${updated.full_name}`);
    await renderStudents(window._studentsArea || document.getElementById("contentArea"));
  });
}

async function deleteStudent(studentId) {
  const t = T();
  if (!confirm(t.confirmDeleteStudent)) return;
  await sb.from("students").delete().eq("id", studentId);
  await logAction("DELETE_STUDENT", `#${studentId}`);
  await renderStudents(window._studentsArea || document.getElementById("contentArea"));
}

function getFilteredStudents() {
  const q = (document.getElementById("stSearch")?.value || "").trim().toLowerCase();
  const st = document.getElementById("stFilterStage")?.value || "all";
  const gr = (document.getElementById("stFilterGrade")?.value || "").trim().toLowerCase();
  return (window._allStudents || []).filter((s) => {
    const matchStage = st === "all" || s.stage === st;
    const matchGrade = !gr || String(s.grade || "").toLowerCase().includes(gr);
    const matchQ = !q || String(s.full_name || "").toLowerCase().includes(q) || String(s.parent_name || "").toLowerCase().includes(q) || String(s.phone || "").toLowerCase().includes(q) || String(s.id || "").includes(q);
    return matchStage && matchGrade && matchQ;
  });
}

function filterStudentsTable() {
  const container = document.getElementById("studentsTableContainer");
  if (container) container.innerHTML = renderStudentsTableWithActions(getFilteredStudents());
}

// ==========================================================
// SECTION: Teachers
// ==========================================================
function renderTeachersTableWithActions(rows) {
  const t = T();
  if (!rows || !rows.length) return `<p style="color:#64748b;margin:8px 0;">—</p>`;
  const localized = rows.map(localizeRow);
  const headers = Object.keys(localized[0]);
  const thead = `<th>${escapeHtml(t.actionsCol)}</th>` + headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");
  const tbody = rows.map((rawRow, idx) => {
    const locRow = localized[idx];
    const cells = headers.map((h) => `<td>${escapeHtml(locRow[h])}</td>`).join("");
    return `
      <tr>
        <td>
          <button type="button" class="btn-secondary" style="padding:4px 10px;font-size:12px;" onclick="openEditTeacher(${rawRow.id})">${t.editBtn}</button>
          <button type="button" class="btn-danger" style="padding:4px 10px;font-size:12px;margin-inline-start:6px;" onclick="deleteTeacher(${rawRow.id})">${t.deleteBtn}</button>
        </td>
        ${cells}
      </tr>
    `;
  }).join("");
  return `<div class="table-wrap"><table><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table></div>`;
}

async function renderTeachers(area) {
  const t = T();
  const yr = getYear();
  const { data } = await sb.from("teachers").select("*").eq("academic_year", yr).order("id", { ascending: false });
  const rows = data || [];
  window._allTeachers = rows;
  window._teachersArea = area;

  const quickOptions = rows.map((tc) => `<option value="${tc.id}">#${tc.id} — ${escapeHtml(tc.full_name)} (${escapeHtml(tc.specialty || "")})</option>`).join("");

  area.innerHTML = `
    <h2 style="margin-top:0;">${t.teachers} — ${yr}</h2>
    <div class="card-box">
      <h3 style="margin-top:0;">${t.addTeacherBtn}</h3>
      <form id="addTeacherForm">
        <div class="grid-3">
          <div class="field"><label>${t.fullName}</label><input id="tcName" required /></div>
          <div class="field"><label>${t.specialty}</label><input id="tcSpec" /></div>
          <div class="field"><label>${t.phone}</label><input id="tcPhone" /></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>${t.kpiStages}</label><select id="tcStage"><option value="kg">${t.stageKg}</option><option value="primary">${t.stagePri}</option><option value="high">${t.stageHigh}</option></select></div>
          <div class="field"><label>${t.grade}</label><input id="tcGrade" value="All Grades" /></div>
        </div>
        <button type="submit" class="btn-primary">${t.addTeacherBtn}</button>
      </form>
    </div>

    <div class="card-box">
      <h3 style="margin-top:0;">${t.editBtn} / ${t.deleteBtn}</h3>
      <div class="grid-2">
        <div class="field"><label>${t.teachers}</label><select id="quickTeacherSelect">${quickOptions}</select></div>
        <div style="display:flex;align-items:flex-end;gap:8px;margin-bottom:10px;">
          <button type="button" class="btn-primary" onclick="openEditTeacher(document.getElementById('quickTeacherSelect').value)">${t.editBtn}</button>
          <button type="button" class="btn-danger" onclick="deleteTeacher(document.getElementById('quickTeacherSelect').value)">${t.deleteBtn}</button>
        </div>
      </div>
    </div>

    <div id="editTeacherBox" class="card-box hidden"></div>
    <div class="card-box">${renderTeachersTableWithActions(rows)}</div>
  `;

  document.getElementById("addTeacherForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      academic_year: yr,
      full_name: document.getElementById("tcName").value.trim(),
      specialty: document.getElementById("tcSpec").value.trim(),
      phone: document.getElementById("tcPhone").value.trim(),
      stage: document.getElementById("tcStage").value,
      grade: document.getElementById("tcGrade").value.trim()
    };
    if (!payload.full_name) return;
    await sb.from("teachers").insert(payload);
    await logAction("ADD_TEACHER", payload.full_name);
    await renderTeachers(area);
  });
}

function openEditTeacher(teacherId) {
  const t = T();
  const tc = (window._allTeachers || []).find((x) => Number(x.id) === Number(teacherId));
  if (!tc) return;
  const box = document.getElementById("editTeacherBox");
  box.classList.remove("hidden");
  box.innerHTML = `
    <h3 style="margin-top:0;">${t.editBtn} — #${tc.id} (${escapeHtml(tc.full_name)})</h3>
    <form id="editTeacherForm">
      <div class="grid-3">
        <div class="field"><label>${t.fullName}</label><input id="editTcName" value="${escapeHtml(tc.full_name)}" required /></div>
        <div class="field"><label>${t.specialty}</label><input id="editTcSpec" value="${escapeHtml(tc.specialty || "")}" /></div>
        <div class="field"><label>${t.phone}</label><input id="editTcPhone" value="${escapeHtml(tc.phone || "")}" /></div>
      </div>
      <div class="grid-2">
        <div class="field"><label>${t.kpiStages}</label><select id="editTcStage"><option value="kg" ${tc.stage === "kg" ? "selected" : ""}>${t.stageKg}</option><option value="primary" ${tc.stage === "primary" ? "selected" : ""}>${t.stagePri}</option><option value="high" ${tc.stage === "high" ? "selected" : ""}>${t.stageHigh}</option></select></div>
        <div class="field"><label>${t.grade}</label><input id="editTcGrade" value="${escapeHtml(tc.grade || "")}" /></div>
      </div>
      <div style="display:flex;gap:8px;">
        <button type="submit" class="btn-primary">${t.saveChanges}</button>
        <button type="button" class="btn-secondary" onclick="document.getElementById('editTeacherBox').classList.add('hidden')">✕</button>
      </div>
    </form>
  `;
  box.scrollIntoView({ behavior: "smooth", block: "nearest" });

  document.getElementById("editTeacherForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const updated = {
      full_name: document.getElementById("editTcName").value.trim(),
      specialty: document.getElementById("editTcSpec").value.trim(),
      phone: document.getElementById("editTcPhone").value.trim(),
      stage: document.getElementById("editTcStage").value,
      grade: document.getElementById("editTcGrade").value.trim()
    };
    if (!updated.full_name) return;
    await sb.from("teachers").update(updated).eq("id", tc.id);
    await logAction("UPDATE_TEACHER", `#${tc.id} | ${updated.full_name}`);
    await renderTeachers(window._teachersArea || document.getElementById("contentArea"));
  });
}

async function deleteTeacher(teacherId) {
  const t = T();
  if (!confirm(t.confirmDeleteTeacher)) return;
  await sb.from("teachers").delete().eq("id", teacherId);
  await logAction("DELETE_TEACHER", `#${teacherId}`);
  await renderTeachers(window._teachersArea || document.getElementById("contentArea"));
}

// ==========================================================
// SECTION: Parents & Stages & Subjects & Schedule
// ==========================================================
async function renderParents(area) {
  const t = T();
  const yr = getYear();
  const { data } = await sb.from("students").select("id,full_name,parent_name,phone,stage,grade,section,tuition_fee,paid_amount").eq("academic_year", yr);
  const rows = (data || []).map((s) => ({ ...s, remaining: Math.max(0, Number(s.tuition_fee || 0) - Number(s.paid_amount || 0)) }));
  area.innerHTML = `<h2 style="margin-top:0;">${t.parents} — ${yr}</h2><div class="card-box">${renderTable(rows)}</div>`;
}

async function renderStages(area) {
  const t = T();
  const yr = getYear();
  const { data } = await sb.from("students").select("stage").eq("academic_year", yr);
  const list = data || [];
  const rows = ["kg", "primary", "high"].map((st) => ({ stage: st, count: list.filter((x) => x.stage === st).length }));
  area.innerHTML = `<h2 style="margin-top:0;">${t.stages} — ${yr}</h2><div class="card-box">${renderTable(rows)}</div>`;
}

async function renderSubjects(area) {
  const t = T();
  const yr = getYear();
  const { data } = await sb.from("subjects").select("*").eq("academic_year", yr).order("id", { ascending: false });
  area.innerHTML = `
    <h2 style="margin-top:0;">${t.subjects} — ${yr}</h2>
    <div class="card-box">
      <form id="addSubForm" class="grid-4">
        <div class="field"><label>${t.kpiStages}</label><select id="subStage"><option value="kg">${t.stageKg}</option><option value="primary">${t.stagePri}</option><option value="high">${t.stageHigh}</option></select></div>
        <div class="field"><label>${t.grade}</label><input id="subGrade" value="Grade 1" /></div>
        <div class="field"><label>${t.subject}</label><input id="subName" required /></div>
        <div class="field"><label>${t.teachers}</label><input id="subTeacher" /></div>
        <div style="grid-column:1/-1;"><button type="submit" class="btn-primary">+ ${t.subjects}</button></div>
      </form>
    </div>
    <div class="card-box">${renderTable(data || [])}</div>
  `;
  document.getElementById("addSubForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    await sb.from("subjects").insert({
      academic_year: yr,
      stage: document.getElementById("subStage").value,
      grade: document.getElementById("subGrade").value.trim(),
      subject_name: document.getElementById("subName").value.trim(),
      teacher_name: document.getElementById("subTeacher").value.trim()
    });
    renderSubjects(area);
  });
}

async function renderSchedule(area) {
  const t = T();
  const yr = getYear();
  const { data } = await sb.from("schedules").select("*").eq("academic_year", yr).order("id", { ascending: false });
  area.innerHTML = `
    <h2 style="margin-top:0;">${t.schedule} — ${yr}</h2>
    <div class="card-box">
      <form id="addSchForm" class="grid-4">
        <div class="field"><label>${t.day}</label><input id="scDay" value="Sunday" /></div>
        <div class="field"><label>${t.time}</label><input id="scTime" value="08:00 - 08:45" /></div>
        <div class="field"><label>${t.kpiStages}</label><select id="scStage"><option value="kg">${t.stageKg}</option><option value="primary">${t.stagePri}</option><option value="high">${t.stageHigh}</option></select></div>
        <div class="field"><label>${t.grade}</label><input id="scGrade" value="Grade 1" /></div>
        <div class="field"><label>${t.section}</label><input id="scSec" value="A" /></div>
        <div class="field"><label>${t.subject}</label><input id="scSubj" required /></div>
        <div class="field"><label>${t.room}</label><input id="scRoom" value="R-101" /></div>
        <div style="display:flex;align-items:flex-end;"><button type="submit" class="btn-primary">+ ${t.schedule}</button></div>
      </form>
    </div>
    <div class="card-box">${renderTable(data || [])}</div>
  `;
  document.getElementById("addSchForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    await sb.from("schedules").insert({
      academic_year: yr,
      day_name: document.getElementById("scDay").value.trim(),
      time_slot: document.getElementById("scTime").value.trim(),
      stage: document.getElementById("scStage").value,
      grade: document.getElementById("scGrade").value.trim(),
      section: document.getElementById("scSec").value.trim(),
      subject_name: document.getElementById("scSubj").value.trim(),
      room: document.getElementById("scRoom").value.trim()
    });
    renderSchedule(area);
  });
}

// ==========================================================
// SECTION: Attendance & Exams (Search by Name/Phone)
// ==========================================================
async function renderAcademicSection(area, mode) {
  const t = T();
  const yr = getYear();
  const prefix = mode === "attendance" ? "att" : "exm";

  // جلب الطلاب + السجلات + المواد الدراسية
  const [{ data: stData }, { data: acData }, { data: subData }] = await Promise.all([
    sb.from("students").select("id,full_name,phone,stage,grade,section").eq("academic_year", yr).order("id"),
    sb.from("academic_records").select("*").eq("academic_year", yr).order("id", { ascending: false }),
    sb.from("subjects").select("*").eq("academic_year", yr)
  ]);

  const students = stData || [];
  const subjects = subData || [];
  const studentMap = buildStudentLookupMap(students);

  // تحضير قائمة المواد للـ Select
  const subjectOptions = subjects.length 
    ? subjects.map((s) => `<option value="${escapeHtml(s.subject_name)}">${escapeHtml(s.subject_name)} (${escapeHtml(s.grade)})</option>`).join("")
    : `<option value="">لا توجد مواد مسجلة</option>`;

  const enrichedRecords = (acData || []).map((rec) => {
    const st = studentMap.get(Number(rec.student_id)) || {};
    return { ...rec, student_name: st.full_name || `#${rec.student_id}`, phone: st.phone || "", stage: st.stage || "", grade: st.grade || "", _studentObj: st };
  });

  window._acadMode = mode;
  window._acadPrefix = prefix;
  window._acadRecords = enrichedRecords;
  window._acadAllStudents = students;

  const getStudentOptions = (list) => list.length ? list.map((s) => `<option value="${s.id}">#${s.id} — ${escapeHtml(s.full_name)} (${escapeHtml(s.grade)})</option>`).join("") : `<option value="">لا يوجد طلاب مطابقون</option>`;

  area.innerHTML = `
    <h2 style="margin-top:0;">${mode === "attendance" ? t.attendance : t.exams} — ${yr}</h2>
    
    <div class="card-box no-print">
      <h3 style="margin-top:0;">🔍 البحث عن طالب</h3>
      <div class="grid-4">
        <div class="field"><label>${t.fullName}</label><input id="${prefix}SearchQ" placeholder="${t.fullName}" /></div>
        <div class="field"><label>${t.phone}</label><input id="${prefix}SearchPhone" placeholder="${t.phone}" /></div>
        <div class="field"><label>${t.kpiStages}</label><select id="${prefix}SearchStage"><option value="all">${t.allStages}</option><option value="kg">${t.stageKg}</option><option value="primary">${t.stagePri}</option><option value="high">${t.stageHigh}</option></select></div>
        <div class="field"><label>${t.grade}</label><input id="${prefix}SearchGrade" placeholder="${t.grade}" /></div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px;">
        <button type="button" id="${prefix}SearchBtn" class="btn-primary">🔍 بحث</button>
        <button type="button" id="${prefix}ResetBtn" class="btn-secondary">↺ إعادة تعيين</button>
      </div>
    </div>

    <div class="card-box no-print">
      <form id="acadForm" class="grid-4">
        <div class="field"><label>${t.students} (المطابقون للبحث)</label><select id="acStId">${getStudentOptions(students)}</select></div>
        <div class="field"><label>${t.payDate}</label><input type="date" id="acDate" value="${new Date().toISOString().slice(0, 10)}" /></div>
        ${mode === "attendance" 
          ? `<div class="field"><label>${t.attendance}</label><select id="acAtt"><option>${t.present}</option><option>${t.absent}</option><option>${t.late}</option></select></div>` 
          : `<div class="field"><label>${t.subject}</label><select id="acSubj">${subjectOptions}</select></div><div class="field"><label>${t.score}</label><input id="acScore" value="95 / 100" /></div>`
        }
        <div style="grid-column:1/-1;"><button type="submit" class="btn-primary">${t.saveBtn}</button></div>
      </form>
    </div>

    <div id="acadTableContainer" class="card-box"></div>
  `;

  document.getElementById(`${prefix}SearchBtn`).addEventListener("click", applyAcademicSearch);
  document.getElementById(`${prefix}ResetBtn`).addEventListener("click", resetAcademicSearch);
  [`${prefix}SearchQ`, `${prefix}SearchPhone`, `${prefix}SearchGrade`].forEach(id => {
    document.getElementById(id)?.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); applyAcademicSearch(); } });
  });

  document.getElementById("acadForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const student_id = Number(document.getElementById("acStId").value);
    if (!student_id) return alert("الرجاء اختيار طالب من القائمة أولاً");
    const subjValue = mode === "exams" ? document.getElementById("acSubj").value.trim() : "-";
    
    await sb.from("academic_records").insert({
      student_id, academic_year: yr, rec_date: document.getElementById("acDate").value,
      attendance: mode === "attendance" ? document.getElementById("acAtt").value : t.present,
      subject: subjValue,
      score: mode === "exams" ? document.getElementById("acScore").value.trim() : "-",
      created_by: state.user
    });
    await renderAcademicSection(area, mode);
  });

  applyAcademicSearch();
}

function applyAcademicSearch() {
  const prefix = window._acadPrefix || "att";
  const mode = window._acadMode || "attendance";
  const criteria = getSearchCriteria(prefix);

  // 1. تصفية الطلاب للقائمة المنسدلة
  const filteredStudents = (window._acadAllStudents || []).filter((s) => matchesSearchCriteria(s, criteria));
  const selectEl = document.getElementById("acStId");
  if (selectEl) {
    selectEl.innerHTML = filteredStudents.length ? filteredStudents.map((s) => `<option value="${s.id}">#${s.id} — ${escapeHtml(s.full_name)} (${escapeHtml(s.grade)})</option>`).join("") : `<option value="">لا يوجد طلاب مطابقون</option>`;
  }

  // 2. تصفية السجلات السابقة
  const filteredRecords = (window._acadRecords || []).filter((r) => matchesSearchCriteria(r._studentObj, criteria));
  const cleanRows = filteredRecords.map(({ _studentObj, ...rest }) => rest);
  
  // حفظ البيانات المفلترة لاستخدامها في التصدير
  window._currentFilteredAcadRecords = cleanRows;

  const container = document.getElementById("acadTableContainer");
  if (container) {
    const title = mode === "attendance" ? T().attendance : T().exams;
    container.innerHTML = `
      <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; margin-bottom:10px;">
        <h3 style="margin:0;">📑 سجل ${title}</h3>
        <div style="display:flex; gap:8px;">
          <button type="button" class="btn-secondary" onclick="exportToExcel(window._currentFilteredAcadRecords || [], 'legends_${mode}')">📊 تصدير Excel</button>
          <button type="button" class="btn-secondary" onclick="exportToPDF(window._currentFilteredAcadRecords || [], 'سجل ${title}')">📄 تصدير PDF</button>
          <button type="button" class="btn-primary no-print" onclick="window.print()">🖨️ طباعة</button>
        </div>
      </div>
      ${renderTable(cleanRows)}
    `;
  }
}
function resetAcademicSearch() {
  const prefix = window._acadPrefix || "att";
  ["Q", "Phone", "Grade"].forEach((s) => {
    const el = document.getElementById(`${prefix}Search${s}`);
    if (el) el.value = "";
  });
  const stEl = document.getElementById(`${prefix}SearchStage`);
  if (stEl) stEl.value = "all";
  applyAcademicSearch();
}
// ==========================================================
// SECTION: Finance (Search, Export, Print)
// ==========================================================
async function renderFinance(area) {
  const t = T();
  const yr = getYear();
  const [{ data: stData }, { data: payData }, { data: txData }] = await Promise.all([
    sb.from("students").select("*").eq("academic_year", yr).order("id"),
    sb.from("student_payments").select("*").order("id", { ascending: false }),
    sb.from("transactions").select("*").eq("academic_year", yr).order("id", { ascending: false })
  ]);

  const students = stData || [];
  const studentMap = buildStudentLookupMap(students);

  const enrichedPayments = (payData || []).map((p) => {
    const st = studentMap.get(Number(p.student_id)) || {};
    return { ...p, student_name: st.full_name || `#${p.student_id}`, phone: st.phone || "", stage: st.stage || "", grade: st.grade || "", _studentObj: st };
  });

  window._financeStudents = students;
  window._financePayments = enrichedPayments;

  const getStudentOptions = (list) => list.length ? list.map((s) => `<option value="${s.id}">#${s.id} — ${escapeHtml(s.full_name)} (${escapeHtml(s.grade)})</option>`).join("") : `<option value="">لا يوجد طلاب مطابقون</option>`;

  area.innerHTML = `
    <h2 style="margin-top:0;">${t.finance} — ${yr}</h2>

    <div class="card-box">
      <h3 style="margin-top:0;">🔍 البحث عن طالب (لعرض كشف الحساب أو تسجيل دفعة)</h3>
      <div class="grid-3">
        <div class="field"><label>${t.fullName} / ${t.phone}</label><input id="finSearchQ" placeholder="الاسم أو رقم الهاتف..." /></div>
        <div class="field"><label>${t.kpiStages}</label><select id="finSearchStage"><option value="all">${t.allStages}</option><option value="kg">${t.stageKg}</option><option value="primary">${t.stagePri}</option><option value="high">${t.stageHigh}</option></select></div>
        <div style="display:flex;align-items:flex-end;gap:8px;margin-bottom:10px;">
          <button type="button" id="finSearchBtn" class="btn-primary">🔍 بحث</button>
          <button type="button" id="finResetBtn" class="btn-secondary">↺ الكل</button>
        </div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card-box">
        <h3 style="margin-top:0;">${t.payBoxTitle}</h3>
        <form id="payForm">
          <div class="field"><label>${t.students} (المطابقون للبحث)</label><select id="payStId">${getStudentOptions(students)}</select></div>
          <div id="studentFinanceInfo" style="font-size:13px; color:#64748b; margin-bottom:10px; padding:8px; background:#f8fafc; border-radius:8px; border:1px solid #e2e8f0;">يرجى اختيار طالب لعرض تفاصيله.</div>
          
          <div class="field"><label>${t.receiptNo}</label><input id="payReceipt" placeholder="${t.receiptNoPh}" /></div>
          <div class="field"><label>${t.payAmount} (${t.currency})</label><input type="number" id="payAmount" min="0.01" step="any" required /></div>
          <div class="field"><label>${t.payDate}</label><input type="date" id="payDate" value="${new Date().toISOString().slice(0, 10)}" /></div>
          <div class="field"><label>${t.payNote}</label><input id="payNote" value="Installment" /></div>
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
          <div class="field"><label>${t.expenseDesc}</label><input id="expDesc" /></div>
          <button type="submit" class="btn-danger">${t.addExpenseBtn}</button>
        </form>
      </div>
    </div>

    <div id="financeFilteredResults"></div>
  `;

  const updateStudentInfo = () => {
    const sid = Number(document.getElementById("payStId").value);
    const st = students.find((x) => Number(x.id) === sid);
    const infoBox = document.getElementById("studentFinanceInfo");
    if (st && infoBox) {
      const rem = Math.max(0, Number(st.tuition_fee || 0) - Number(st.paid_amount || 0));
      infoBox.innerHTML = `<strong>👤 الطالب:</strong> ${escapeHtml(st.full_name)}<br><strong>💰 الرسوم الكلية:</strong> ${Number(st.tuition_fee).toLocaleString()} ${t.currency}<br><strong>✅ المدفوع:</strong> ${Number(st.paid_amount).toLocaleString()} ${t.currency}<br><strong>⚠️ المتبقي:</strong> <span style="color:#dc2626; font-weight:bold;">${rem.toLocaleString()} ${t.currency}</span>`;
    } else if (infoBox) infoBox.textContent = "يرجى اختيار طالب لعرض تفاصيله.";
  };

  document.getElementById("payStId").addEventListener("change", updateStudentInfo);
  updateStudentInfo();

  document.getElementById("finSearchBtn").addEventListener("click", applyFinanceSearch);
  document.getElementById("finResetBtn").addEventListener("click", () => {
    document.getElementById("finSearchQ").value = "";
    document.getElementById("finSearchStage").value = "all";
    applyFinanceSearch();
  });
  document.getElementById("finSearchQ").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); applyFinanceSearch(); } });

  document.getElementById("payForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const sid = Number(document.getElementById("payStId").value);
    const stRow = students.find((x) => Number(x.id) === sid);
    if (!stRow) return alert("الرجاء البحث واختيار طالب.");
    const amt = Number(document.getElementById("payAmount").value);
    if (!Number.isFinite(amt) || amt <= 0) return alert(t.invalidAmount);
    
    const payDate = document.getElementById("payDate").value;
    const note = document.getElementById("payNote").value.trim();
    const receiptNo = document.getElementById("payReceipt").value.trim() || `REC-${Math.floor(100000 + Math.random() * 900000)}`;

    await sb.from("student_payments").insert({ student_id: sid, receipt_no: receiptNo, amount: amt, pay_date: payDate, note, created_by: state.user });
    const newPaid = Number(stRow.paid_amount || 0) + amt;
    await sb.from("students").update({ paid_amount: newPaid }).eq("id", sid);
    await sb.from("transactions").insert({ academic_year: yr, stage: stRow.stage, t_type: "income", category: "Tuition Payment", receipt_no: receiptNo, amount: amt, description: `${stRow.full_name} — ${note}`, t_date: payDate, student_id: sid, created_by: state.user });
    
    await logAction("RECORD_PAYMENT", `${receiptNo} | ${stRow.full_name} | ${amt}`);
    alert("تم تسجيل الدفعة بنجاح!");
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
    
    await sb.from("transactions").insert({ academic_year: yr, stage, t_type: "expense", category, receipt_no: `EXP-${Math.floor(100000 + Math.random() * 900000)}`, amount: amt, description: desc || category, t_date: expDate, created_by: state.user });
    await logAction("RECORD_EXPENSE", `EXP | ${category} | ${amt}`);
    alert(t.expenseSaved);
    await renderFinance(area);
  });

  applyFinanceSearch();
}

function applyFinanceSearch() {
  const t = T();
  const yr = getYear();
  const criteria = getSearchCriteria("fin");
  
  const filteredStudents = (window._financeStudents || []).filter((s) => matchesSearchCriteria(s, criteria));
  const paySelect = document.getElementById("payStId");
  if (paySelect) {
    paySelect.innerHTML = filteredStudents.length ? filteredStudents.map((s) => `<option value="${s.id}">#${s.id} — ${escapeHtml(s.full_name)} (${escapeHtml(s.grade)})</option>`).join("") : `<option value="">لا يوجد طلاب مطابقون</option>`;
    paySelect.dispatchEvent(new Event('change'));
  }

  const filteredPayments = (window._financePayments || [])
    .filter((p) => matchesSearchCriteria(p._studentObj, criteria))
    .map(({ _studentObj, ...rest }) => rest);

  window._currentFilteredPayments = filteredPayments;

  const container = document.getElementById("financeFilteredResults");
  if (container) {
    container.innerHTML = `
      <div class="card-box">
        <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <h3 style="margin:0;">📑 كشف حساب دفعات الطلاب</h3>
          <div style="display:flex; gap:8px;">
            <button type="button" class="btn-secondary" onclick="exportToExcel(window._currentFilteredPayments || [], 'legends_finance_statement')">📊 تصدير Excel</button>
            <button type="button" class="btn-secondary" onclick="exportToPDF(window._currentFilteredPayments || [], 'كشف حساب الدفعات')">📄 تصدير PDF</button>
            <button type="button" class="btn-primary no-print" onclick="window.print()">🖨️ طباعة</button>
          </div>
        </div>
        ${renderTable(filteredPayments.slice(0, 50))}
      </div>
    `;
  }
}

// ==========================================================
// SECTION: Budget & Reports & Certificates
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
  const summaryRows = [{ academic_year: yr, planned_budget: plannedBudget, actual_income: actualIncome, actual_expense: actualExpense, net_balance: netBalance, variance, notes: latestBudget?.notes || "" }];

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
          <button type="button" class="btn-secondary" onclick="exportToPDF(window._budgetSummaryRows || [], '${t.budget}')">${t.exportPdfBtn}</button>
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
  const y = base.getFullYear(), m = base.getMonth(), d = base.getDate();
  const startOfDay = new Date(y, m, d), endOfDay = new Date(y, m, d, 23, 59, 59, 999);
  const startOfWeek = new Date(y, m, d - startOfDay.getDay()), endOfWeek = new Date(y, m, d - startOfDay.getDay() + 6, 23, 59, 59, 999);
  const startOfMonth = new Date(y, m, 1), endOfMonth = new Date(y, m + 1, 0, 23, 59, 59, 999);
  const startOfYear = new Date(y, 0, 1), endOfYear = new Date(y, 11, 31, 23, 59, 59, 999);
  let from = startOfDay, to = endOfDay;
  if (period === "weekly") { from = startOfWeek; to = endOfWeek; }
  else if (period === "monthly") { from = startOfMonth; to = endOfMonth; }
  else if (period === "yearly") { from = startOfYear; to = endOfYear; }
  return (txs || []).filter((tx) => { if (!tx.t_date) return false; const dt = new Date(String(tx.t_date).slice(0, 10) + "T12:00:00"); return dt >= from && dt <= to; });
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
  const periodTitle = period === "daily" ? t.repDaily : period === "weekly" ? t.repWeekly : period === "monthly" ? t.repMonthly : t.repYearly;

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
  const label = period === "daily" ? t.repDaily : period === "weekly" ? t.repWeekly : period === "monthly" ? t.repMonthly : t.repYearly;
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
    area.innerHTML = `<h2 style="margin-top:0;">${t.certificates}</h2><div class="card-box">لا يوجد طلاب</div>`;
    return;
  }

  window._certAllStudents = students;
  window._certFilteredStudents = students;
  window._certRecords = records;

  area.innerHTML = `
    <h2 style="margin-top:0;">${t.certificates} — ${yr}</h2>
    <div class="card-box">
      <h3 style="margin-top:0;">🔍 البحث عن طالب</h3>
      <div class="grid-4">
        <div class="field"><label>${t.fullName}</label><input id="certSearchQ" placeholder="${t.fullName}" /></div>
        <div class="field"><label>${t.phone}</label><input id="certSearchPhone" placeholder="${t.phone}" /></div>
        <div class="field"><label>${t.kpiStages}</label><select id="certSearchStage"><option value="all">${t.allStages}</option><option value="kg">${t.stageKg}</option><option value="primary">${t.stagePri}</option><option value="high">${t.stageHigh}</option></select></div>
        <div class="field"><label>${t.grade}</label><input id="certSearchGrade" placeholder="${t.grade}" /></div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px;">
        <button type="button" id="certSearchBtn" class="btn-primary">🔍 بحث</button>
        <button type="button" id="certResetBtn" class="btn-secondary">↺ إعادة تعيين</button>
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
  ["certSearchQ", "certSearchPhone", "certSearchGrade"].forEach(id => {
    document.getElementById(id)?.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); applyCertificateSearch(); } });
  });

  applyCertificateSearch();
}

function applyCertificateSearch() {
  const criteria = getSearchCriteria("cert");
  const matches = (window._certAllStudents || []).filter((s) => matchesSearchCriteria(s, criteria));
  window._certFilteredStudents = matches;
  const sel = document.getElementById("certStSel");
  if (!sel) return;

  if (!matches.length) {
    sel.innerHTML = `<option value="">لا يوجد طلاب مطابقون</option>`;
    const prev = document.getElementById("certPreview");
    if (prev) prev.innerHTML = `<div class="card-box">—</div>`;
    return;
  }
  sel.innerHTML = matches.map((s) => `<option value="${s.id}">#${s.id} — ${escapeHtml(s.full_name)} (${escapeHtml(s.grade)}/${escapeHtml(s.section)})</option>`).join("");
  drawCertificate();
}

function resetCertificateSearch() {
  ["Q", "Phone", "Grade"].forEach((s) => { const el = document.getElementById(`certSearch${s}`); if (el) el.value = ""; });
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

  const studentGrades = (window._certRecords || []).filter((r) => Number(r.student_id) === sid && r.subject && r.subject !== "-" && r.score && r.score !== "-");
  
  const gradesRows = studentGrades.length 
    ? studentGrades.map((g) => `
        <tr>
          <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; font-size: 16px;">${escapeHtml(g.subject)}</td>
          <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; font-size: 16px; font-weight: bold; color: #1d4ed8;">${escapeHtml(g.score)}</td>
          <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; font-size: 14px; color: #64748b;">${escapeHtml(g.rec_date || "")}</td>
        </tr>`).join("") 
    : `<tr><td colspan="3" style="padding:20px; color:#64748b; text-align:center;">لا توجد درجات مسجلة</td></tr>`;

  prev.innerHTML = `
    <div id="printableCert" style="background: #fff; width: 100%; max-width: 800px; margin: 0 auto; padding: 40px; border: 8px solid #2563eb; border-radius: 12px; box-shadow: 0 10px 30px rgba(0,0,0,0.1); font-family: 'Cairo', sans-serif;">
      
      <!-- ترويسة الشهادة -->
      <div style="text-align: center; margin-bottom: 30px; border-bottom: 2px dashed #cbd5e1; padding-bottom: 20px;">
        <img src="logo.png" alt="Logo" style="width: 120px; height: 120px; object-fit: contain; margin-bottom: 10px;" onerror="this.style.display='none'"/>
        <h1 style="margin: 0; font-size: 28px; color: #1e293b;">${escapeHtml(t.schoolName)}</h1>
        <p style="margin: 5px 0 0 0; color: #64748b; font-size: 15px;">${escapeHtml(t.schoolSub)}</p>
        <h2 style="margin: 20px 0 0 0; font-size: 22px; color: #2563eb; background: #eff6ff; display: inline-block; padding: 5px 20px; border-radius: 20px;">شهادة درجات الطالب</h2>
      </div>

      <!-- معلومات الطالب -->
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 30px; background: #f8fafc; padding: 20px; border-radius: 10px;">
        <div>
          <p style="margin: 0 0 10px 0; font-size: 16px;"><strong style="color: #475569;">اسم الطالب:</strong> <span style="color: #0f172a; font-weight: bold;">${escapeHtml(s.full_name)}</span></p>
          <p style="margin: 0 0 10px 0; font-size: 16px;"><strong style="color: #475569;">اسم ولي الأمر:</strong> <span style="color: #0f172a;">${escapeHtml(s.parent_name || "—")}</span></p>
        </div>
        <div>
          <p style="margin: 0 0 10px 0; font-size: 16px;"><strong style="color: #475569;">المرحلة / الصف:</strong> <span style="color: #0f172a;">${escapeHtml(stageLabel(s.stage))} — ${escapeHtml(s.grade)} / ${escapeHtml(s.section)}</span></p>
          <p style="margin: 0 0 10px 0; font-size: 16px;"><strong style="color: #475569;">العام الدراسي:</strong> <span style="color: #0f172a;">${escapeHtml(s.academic_year)}</span></p>
        </div>
      </div>

      <!-- جدول الدرجات -->
      <h3 style="text-align: center; font-size: 20px; margin-bottom: 15px; color: #1e293b;">كشف الدرجات</h3>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 40px;">
        <thead>
          <tr style="background: #2563eb; color: white;">
            <th style="padding: 12px; text-align: right; font-size: 16px; border-top-right-radius: 8px;">المادة</th>
            <th style="padding: 12px; text-align: center; font-size: 16px;">الدرجة</th>
            <th style="padding: 12px; text-align: center; font-size: 16px; border-top-left-radius: 8px;">التاريخ</th>
          </tr>
        </thead>
        <tbody>${gradesRows}</tbody>
      </table>

      <!-- التوقيعات -->
      <div style="display: flex; justify-content: space-between; margin-top: 60px; padding-top: 20px;">
        <div style="text-align: center; width: 200px;">
          <p style="margin: 0 0 40px 0; font-size: 16px; font-weight: bold; color: #475569;">إدارة المدرسة</p>
          <p style="margin: 0; border-top: 2px solid #94a3b8; padding-top: 10px; font-size: 14px; color: #64748b;">التوقيع والختم</p>
        </div>
        <div style="text-align: center; width: 200px;">
          <p style="margin: 0 0 40px 0; font-size: 16px; font-weight: bold; color: #475569;">ولي الأمر</p>
          <p style="margin: 0; border-top: 2px solid #94a3b8; padding-top: 10px; font-size: 14px; color: #64748b;">التوقيع</p>
        </div>
      </div>
      
    </div>
  `;
}

// ==========================================================
// SECTION: Users & Backup
// ==========================================================
async function renderUsers(area) {
  const t = T();
  if (state.role !== "admin") {
    area.innerHTML = `<h2 style="margin-top:0;">${t.users}</h2><div class="card-box">Admin only</div>`;
    return;
  }
  const { data } = await sb.from("users").select("username,email,role,created_at").order("username");
  const usersList = data || [];
  const userOptions = usersList.map((u) => `<option value="${escapeHtml(u.username)}">${escapeHtml(u.username)} (${escapeHtml(u.role)}) ${u.email ? "- " + escapeHtml(u.email) : ""}</option>`).join("");

  area.innerHTML = `
    <h2 style="margin-top:0;">${t.users}</h2>
    <div class="card-box">
      <h3 style="margin-top:0;">+ ${t.users}</h3>
      <form id="addUserForm" class="grid-4">
        <div class="field"><label>${t.username}</label><input id="newUName" required /></div>
        <div class="field"><label>${t.email}</label><input type="email" id="newUEmail" placeholder="name@example.com" /></div>
        <div class="field"><label>${t.password}</label><input type="password" id="newUPass" required /></div>
        <div class="field"><label>${t.col_role}</label><select id="newURole"><option value="user">user</option><option value="admin">admin</option></select></div>
        <div style="grid-column:1/-1;"><button type="submit" class="btn-primary">${t.saveBtn}</button></div>
      </form>
    </div>
    <div class="card-box">
      <h3 style="margin-top:0;">إدارة الحساب والنسخ الاحتياطي</h3>
      <div class="grid-3">
        <div class="field"><label>${t.username}</label><select id="permTargetUser" onchange="syncUserEditFields()">${userOptions}</select></div>
        <div class="field"><label>${t.email}</label><input type="email" id="permTargetEmail" placeholder="name@example.com" /></div>
        <div class="field"><label>${t.col_role}</label><select id="permTargetRole"><option value="user">user</option><option value="admin">admin</option></select></div>
      </div>
      <div style="display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-top:6px;">
        <button type="button" class="btn-primary" onclick="updateSelectedUserRole()">${t.changeRoleBtn}</button>
        <button type="button" class="btn-secondary" onclick="updateSelectedUserEmail()">${t.updateEmailBtn}</button>
        <button type="button" class="btn-secondary" onclick="setCustomPasswordForSelectedUser()">${t.setCustomPassBtn}</button>
        <button type="button" class="btn-secondary" onclick="resetSelectedUserPassword()">${t.resetPassBtn}</button>
        <button type="button" class="btn-danger" onclick="deleteSelectedUser()">${t.deleteBtn}</button>
      </div>
      <hr style="border:0;border-top:1px solid #e2e8f0;margin:14px 0;" />
      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
        <button type="button" class="btn-primary" onclick="createYearBackup()">${t.backupBtn}</button>
        <button type="button" class="btn-secondary" onclick="triggerRestoreBackup()">${t.restoreBtn}</button>
        <input type="file" id="restoreBackupInput" accept=".json,application/json" class="hidden" onchange="handleRestoreBackupFile(event)" />
        <button type="button" class="btn-danger" onclick="resetCurrentYearData()">${t.resetDataBtn} (${escapeHtml(getYear())})</button>
      </div>
    </div>
    <div class="card-box">${renderTable(usersList)}</div>
  `;
  window._usersList = usersList;
  window._usersArea = area;
  syncUserEditFields();

  document.getElementById("addUserForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const u = document.getElementById("newUName").value.trim();
    const em = document.getElementById("newUEmail").value.trim();
    const p = document.getElementById("newUPass").value;
    const r = document.getElementById("newURole").value;
    if (!u || !p) return;
    await sb.from("users").insert({ username: u, email: em, password_hash: await sha256Hex(p), role: r });
    await logAction("CREATE_USER", `${u} (${r})`);
    await renderUsers(area);
  });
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
  if (state.role !== "admin") return;
  const uname = document.getElementById("permTargetUser")?.value;
  const newRole = document.getElementById("permTargetRole")?.value;
  if (!uname || !newRole) return;
  await sb.from("users").update({ role: newRole }).eq("username", uname);
  alert(T().userUpdated);
  await renderUsers(window._usersArea);
}
async function updateSelectedUserEmail() {
  if (state.role !== "admin") return;
  const uname = document.getElementById("permTargetUser")?.value;
  const newEmail = document.getElementById("permTargetEmail")?.value.trim();
  if (!uname) return;
  await sb.from("users").update({ email: newEmail }).eq("username", uname);
  alert(T().userEmailUpdated);
  await renderUsers(window._usersArea);
}
async function setCustomPasswordForSelectedUser() {
  if (state.role !== "admin") return;
  const uname = document.getElementById("permTargetUser")?.value;
  const newPass = prompt("أدخل كلمة المرور الجديدة");
  if (!uname || !newPass) return;
  await sb.from("users").update({ password_hash: await sha256Hex(newPass) }).eq("username", uname);
  alert(T().userPassChanged);
}
async function resetSelectedUserPassword() {
  if (state.role !== "admin") return;
  const uname = document.getElementById("permTargetUser")?.value;
  if (!uname) return;
  await sb.from("users").update({ password_hash: await sha256Hex("admin123") }).eq("username", uname);
  alert(T().passwordResetDone);
}
async function deleteSelectedUser() {
  if (state.role !== "admin") return;
  const uname = document.getElementById("permTargetUser")?.value;
  if (uname === "admin") return alert(T().cannotDeleteAdmin);
  if (!uname || !confirm(T().confirmDeleteUser)) return;
  await sb.from("users").delete().eq("username", uname);
  alert(T().userDeleted);
  await renderUsers(window._usersArea);
}

async function createYearBackup() {
  if (state.role !== "admin") return;
  const yr = getYear();
  const [{ data: students }, { data: teachers }, { data: subjects }, { data: schedules }, { data: academic_records }, { data: transactions }, { data: budgets }] = await Promise.all([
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
  const backupPayload = { system: "Legends SMS", academic_year: yr, created_at: new Date().toISOString(), data: { students: students || [], teachers: teachers || [], subjects: subjects || [], schedules: schedules || [], academic_records: academic_records || [], student_payments, transactions: transactions || [], budgets: budgets || [] } };
  const blob = new Blob([JSON.stringify(backupPayload, null, 2)], { type: "application/json;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = `legends_backup_${yr}.json`; a.click(); URL.revokeObjectURL(url);
  alert(T().backupDone);
}

function triggerRestoreBackup() {
  const input = document.getElementById("restoreBackupInput");
  if (input) { input.value = ""; input.click(); }
}

async function handleRestoreBackupFile(event) {
  const t = T();
  const file = event.target?.files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    const d = parsed?.data;
    if (!d || !Array.isArray(d.students)) return alert(t.invalidBackupFile);
    const yr = parsed.academic_year || getYear();
    if (!confirm(`${t.confirmRestoreBackup} (${yr})`)) return;

    const cleanRows = (rows) => (rows || []).map((row) => { const copy = { ...row }; delete copy.id; return copy; });
    const oldIdToNewId = new Map();
    
    if (d.students.length) {
      const oldIds = d.students.map(s => s.id);
      const { data: inserted, error } = await sb.from("students").insert(cleanRows(d.students)).select("id");
      if (error) throw error;
      inserted.forEach((ins, idx) => oldIdToNewId.set(oldIds[idx], ins.id));
    }
    if (d.student_payments?.length) {
      await sb.from("student_payments").insert(d.student_payments.map(p => ({ ...p, id: undefined, student_id: oldIdToNewId.get(p.student_id) || null })).filter(p => p.student_id));
    }
    if (d.teachers?.length) await sb.from("teachers").insert(cleanRows(d.teachers));
    if (d.subjects?.length) await sb.from("subjects").insert(cleanRows(d.subjects));
    if (d.schedules?.length) await sb.from("schedules").insert(cleanRows(d.schedules));
    if (d.academic_records?.length) await sb.from("academic_records").insert(d.academic_records.map(r => ({ ...r, id: undefined, student_id: oldIdToNewId.get(r.student_id) || null })).filter(r => r.student_id));
    if (d.transactions?.length) await sb.from("transactions").insert(d.transactions.map(tx => ({ ...tx, id: undefined, student_id: tx.student_id ? (oldIdToNewId.get(tx.student_id) || null) : null })));
    if (d.budgets?.length) await sb.from("budgets").insert(cleanRows(d.budgets));

    alert(t.restoreDone);
    await refreshCurrentSection();
  } catch (err) { alert(t.invalidBackupFile + ": " + (err?.message || "")); }
}

async function resetCurrentYearData() {
  if (state.role !== "admin") return;
  const t = T();
  const yr = getYear();
  if (!confirm(`${t.confirmResetData} (${yr})`)) return;

  const { data: yrStudents } = await sb.from("students").select("id").eq("academic_year", yr);
  const stIds = (yrStudents || []).map((s) => s.id);
  if (stIds.length > 0) await sb.from("student_payments").delete().in("student_id", stIds);

  await Promise.all([
    sb.from("transactions").delete().eq("academic_year", yr),
    sb.from("academic_records").delete().eq("academic_year", yr),
    sb.from("schedules").delete().eq("academic_year", yr),
    sb.from("subjects").delete().eq("academic_year", yr),
    sb.from("teachers").delete().eq("academic_year", yr),
    sb.from("budgets").delete().eq("academic_year", yr),
    sb.from("students").delete().eq("academic_year", yr)
  ]);
  alert("OK — " + yr);
  await refreshCurrentSection();
}

// ==========================================================
// Export Helpers
// ==========================================================
function exportCsv(rows, filename) {
  if (!rows || !rows.length) return;
  const localized = rows.map(localizeRow);
  const headers = Object.keys(localized[0]);
  const csvLines = [headers.map((h) => `"${String(h).replace(/"/g, '""')}"`).join(","), ...localized.map((r) => headers.map((h) => `"${String(r[h] ?? "").replace(/"/g, '""')}"`).join(","))];
  const blob = new Blob(["\uFEFF" + csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = filename; a.click();
}

function exportToExcel(rows, filenameBase) {
  if (!rows || !rows.length) return;
  const localized = rows.map(localizeRow);
  if (window.XLSX) {
    const wb = window.XLSX.utils.book_new();
    const ws = window.XLSX.utils.json_to_sheet(localized);
    window.XLSX.utils.book_append_sheet(wb, ws, "Data");
    window.XLSX.writeFile(wb, `${filenameBase}.xlsx`);
  } else {
    exportCsv(rows, `${filenameBase}.csv`);
  }
}

function exportToPDF(rows, titleText) {
  if (!rows || !rows.length) return;
  const t = T();
  const localized = rows.map(localizeRow);
  const headers = Object.keys(localized[0]);
  const thHtml = headers.map((h) => `<th style="border:1px solid #cbd5e1;padding:8px;background:#f1f5f9;">${escapeHtml(h)}</th>`).join("");
  const trHtml = localized.map((r) => "<tr>" + headers.map((h) => `<td style="border:1px solid #cbd5e1;padding:7px;">${escapeHtml(r[h])}</td>`).join("") + "</tr>").join("");
  
  const win = window.open("", "_blank");
  if (!win) return window.print();
  win.document.write(`
    <!DOCTYPE html><html lang="${state.lang}" dir="${t.dir}"><head><meta charset="UTF-8" /><title>${escapeHtml(titleText)}</title>
    <style>body { font-family: 'Cairo', Arial, sans-serif; direction: ${t.dir}; padding: 20px; color: #0f172a; } h2 { margin: 0 0 6px 0; } p { margin: 0 0 14px 0; color: #64748b; font-size: 13px; } table { width: 100%; border-collapse: collapse; font-size: 12px; } @media print { button { display: none; } }</style></head>
    <body><button onclick="window.print()" style="margin-bottom:12px;padding:8px 14px;cursor:pointer;">${t.printBtn}</button>
    <h2>${escapeHtml(t.schoolName)} — ${escapeHtml(titleText)}</h2><p>${escapeHtml(t.year)}: ${escapeHtml(getYear())}</p>
    <table><thead><tr>${thHtml}</tr></thead><tbody>${trHtml}</tbody></table></body></html>
  `);
  win.document.close();
}

// Start
document.addEventListener("DOMContentLoaded", () => {
  populateAcademicYears();
  applyLanguage();
  if (window.location.hash && window.location.hash.includes("type=recovery")) {
    showRecoveryResetBox("");
  }
});