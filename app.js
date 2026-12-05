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
  "dashboard",
  "students",
  "teachers",
  "parents",
  "stages",
  "subjects",
  "schedule",
  "attendance",
  "exams",
  "finance",
  "budget",
  "reports",
  "certificates",
  "users"
];

function T() {
  return UI_TEXT[state.lang] || UI_TEXT.ar;
}

// ==========================================================
// 1. التوليد التلقائي للسنوات الدراسية (تبدأ من 2025-2026 وتتوسع تلقائياً مع كل عام جديد)
// ==========================================================
function populateAcademicYears() {
  const select = document.getElementById("yearSelect");
  if (!select) return;

  const now = new Date();
  const curYear = now.getFullYear();
  const curMonth = now.getMonth() + 1; // 1..12
  // العام الدراسي يبدأ عادةً من شهر 7 (يوليو) أو 8 (أغسطس) أو 9 (سبتمبر)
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
// 2. تنسيق التاريخ والوقت بصيغة: 5/12/2026 -9:02 م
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
  const period =
    lang === "en"
      ? (isPM ? "PM" : "AM")
      : (isPM ? "م" : "ص");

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
  wrap.innerHTML = "";
  SECTIONS.forEach((sec) => {
    // إظهار تبويب المستخدمين والصلاحيات للأدمن فقط، بينما كل مستخدم لديه زر تغيير كلمة المرور في الشريط العلوي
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
// 3. شاشات تسجيل الدخول واستعادة كلمة المرور عبر البريد الإلكتروني
// ==========================================================
function showLoginBox() {
  document.getElementById("loginBox").classList.remove("hidden");
  document.getElementById("forgotPassBox").classList.add("hidden");
  document.getElementById("recoveryResetBox").classList.add("hidden");
  document.getElementById("loginError").textContent = "";
}

function showForgotPasswordBox() {
  document.getElementById("loginBox").classList.add("hidden");
  document.getElementById("forgotPassBox").classList.remove("hidden");
  document.getElementById("recoveryResetBox").classList.add("hidden");
  document.getElementById("forgotMsg").textContent = "";
}

function showRecoveryResetBox(email) {
  state.recoveryEmail = email || "";
  document.getElementById("appView").classList.add("hidden");
  document.getElementById("loginView").classList.remove("hidden");
  document.getElementById("loginBox").classList.add("hidden");
  document.getElementById("forgotPassBox").classList.add("hidden");
  document.getElementById("recoveryResetBox").classList.remove("hidden");
  document.getElementById("recoveryUserInfo").textContent = email ? `📧 ${email}` : "";
}

// الاستماع لأحداث استعادة كلمة المرور القادمة من رابط البريد الإلكتروني (Supabase Auth)
sb.auth.onAuthStateChange((event, session) => {
  if (event === "PASSWORD_RECOVERY" && session?.user?.email) {
    showRecoveryResetBox(session.user.email);
  }
});

// إرسال رابط استعادة كلمة المرور إلى البريد الإلكتروني
document.getElementById("forgotPassForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const t = T();
  const emailVal = document.getElementById("forgotEmailInput").value.trim();
  const msgEl = document.getElementById("forgotMsg");
  msgEl.style.color = "#64748b";
  msgEl.textContent = "⏳ ...";

  // التحقق من وجود البريد في جدول المستخدمين
  const { data: userMatch } = await sb
    .from("users")
    .select("username, email")
    .ilike("email", emailVal)
    .maybeSingle();

  if (!userMatch) {
    msgEl.style.color = "#dc2626";
    msgEl.textContent = t.emailNotFound;
    return;
  }

  const redirectUrl = window.location.origin + window.location.pathname;
  const { error } = await sb.auth.resetPasswordForEmail(emailVal, {
    redirectTo: redirectUrl
  });

  if (error) {
    msgEl.style.color = "#dc2626";
    msgEl.textContent = error.message;
    return;
  }

  msgEl.style.color = "#059669";
  msgEl.textContent = t.resetLinkSent;
});

// حفظ كلمة المرور الجديدة بعد فتح رابط البريد الإلكتروني
document.getElementById("recoveryResetForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const t = T();
  const p1 = document.getElementById("recNewPass").value;
  const p2 = document.getElementById("recConfirmPass").value;
  const msgEl = document.getElementById("recoveryMsg");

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

  // تحديث كلمة المرور في Supabase Auth إن وجدت جلسة استعادة
  await sb.auth.updateUser({ password: p1 }).catch(() => {});

  // تحديث كلمة المرور في جدول users عبر الدالة الآمنة في قاعدة البيانات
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
  document.getElementById("recNewPass").value = "";
  document.getElementById("recConfirmPass").value = "";
});

// تسجيل الدخول الاعتيادي
document.getElementById("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const t = T();
  const u = document.getElementById("loginUser").value.trim();
  const p = document.getElementById("loginPass").value;
  const errEl = document.getElementById("loginError");
  errEl.textContent = "";

  const hashed = await sha256Hex(p);
  const { data, error } = await sb
    .from("users")
    .select("username, password_hash, role")
    .eq("username", u)
    .maybeSingle();

  if (error || !data || data.password_hash !== hashed) {
    errEl.textContent = t.wrongCreds;
    return;
  }

  state.user = data.username;
  state.role = data.role;
  state.section = "dashboard";
  document.getElementById("loginView").classList.add("hidden");
  document.getElementById("appView").classList.remove("hidden");
  populateAcademicYears();
  applyLanguage();
  renderNav();
  await logAction("LOGIN", "Logged into Legends Web SMS");
  refreshCurrentSection();
});

function logout() {
  state.user = null;
  state.role = null;
  document.getElementById("appView").classList.add("hidden");
  document.getElementById("loginView").classList.remove("hidden");
  showLoginBox();
  document.getElementById("loginPass").value = "";
}

function localizeRow(row) {
  const t = T();
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    const colKey = "col_" + k;
    let val = v === null || v === undefined ? "" : v;
    if (k === "stage") val = stageLabel(val);
    if (k === "created_at" && val !== "") val = formatDateTimeCustom(val, state.lang);
    out[t[colKey] || k] = val;
  }
  return out;
}

function renderTable(rows) {
  if (!rows || rows.length === 0) {
    return `<p style="color:#64748b;margin:8px 0;">—</p>`;
  }
  const localized = rows.map(localizeRow);
  const headers = Object.keys(localized[0]);
  const thead = headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");
  const tbody = localized
    .map(
      (r) =>
        "<tr>" +
        headers.map((h) => `<td>${escapeHtml(r[h])}</td>`).join("") +
        "</tr>"
    )
    .join("");
  return `<div class="table-wrap"><table><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table></div>`;
}

function exportCsv(rows, filename) {
  if (!rows || !rows.length) return;
  const localized = rows.map(localizeRow);
  const headers = Object.keys(localized[0]);
  const csvLines = [
    headers.map((h) => `"${String(h).replace(/"/g, '""')}"`).join(","),
    ...localized.map((r) =>
      headers.map((h) => `"${String(r[h] ?? "").replace(/"/g, '""')}"`).join(",")
    )
  ];
const blob = new Blob(["\uFEFF" + csvLines.join("\n")], {
    type: "text/csv;charset=utf-8;"
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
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

  const thHtml = headers
    .map((h) => `<th style="border:1px solid #cbd5e1;padding:8px;background:#f1f5f9;">${escapeHtml(h)}</th>`)
    .join("");

  const trHtml = localized
    .map(
      (r) =>
        "<tr>" +
        headers
          .map((h) => `<td style="border:1px solid #cbd5e1;padding:7px;">${escapeHtml(r[h])}</td>`)
          .join("") +
        "</tr>"
    )
    .join("");

  const win = window.open("", "_blank");
  if (!win) {
    window.print();
    return;
  }

  win.document.write(`
    <!DOCTYPE html>
    <html lang="${state.lang}" dir="${t.dir}">
    <head>
      <meta charset="UTF-8" />
      <title>${escapeHtml(titleText)}</title>
      <style>
        body { font-family: 'Cairo', Arial, sans-serif; direction: ${t.dir}; padding: 20px; color: #0f172a; }
        h2 { margin: 0 0 6px 0; }
        p { margin: 0 0 14px 0; color: #64748b; font-size: 13px; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        @media print { button { display: none; } }
      </style>
    </head>
    <body>
      <button onclick="window.print()" style="margin-bottom:12px;padding:8px 14px;cursor:pointer;">${t.printBtn}</button>
      <h2>${escapeHtml(t.schoolName)} — ${escapeHtml(titleText)}</h2>
      <p>${escapeHtml(t.year)}: ${escapeHtml(getYear())}</p>
      <table>
        <thead><tr>${thHtml}</tr></thead>
        <tbody>${trHtml}</tbody>
      </table>
    </body>
    </html>
  `);
  win.document.close();
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function refreshCurrentSection() {
  const area = document.getElementById("contentArea");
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
// 4. صفحة حسابي وتغيير كلمة المرور / البريد الإلكتروني لأي مستخدم أو أدمن
// ==========================================================
async function renderMyAccount(area) {
  const t = T();
  const { data: me } = await sb
    .from("users")
    .select("username, email, role, created_at")
    .eq("username", state.user)
    .maybeSingle();

  area.innerHTML = `
    <h2 style="margin-top:0;">${t.myAccount} — (${escapeHtml(state.user)})</h2>

    <div class="grid-2">
      <div class="card-box">
        <h3 style="margin-top:0;">${t.changeMyPassBtn}</h3>
        <form id="selfChangePassForm">
          <div class="field">
            <label>${t.currentPassword}</label>
            <input type="password" id="selfCurPass" required />
          </div>
          <div class="field">
            <label>${t.newPassword}</label>
            <input type="password" id="selfNewPass" required minlength="4" />
          </div>
          <div class="field">
            <label>${t.recConfirmPass}</label>
            <input type="password" id="selfConfPass" required minlength="4" />
          </div>
          <button type="submit" class="btn-primary">${t.saveBtn}</button>
        </form>
      </div>

      <div class="card-box">
        <h3 style="margin-top:0;">${t.email}</h3>
        <p style="font-size:13px;color:#64748b;margin-top:0;">${t.forgotDesc}</p>
        <form id="selfUpdateEmailForm">
          <div class="field">
            <label>${t.email}</label>
            <input type="email" id="selfEmailInput" value="${escapeHtml(me?.email || "")}" placeholder="name@example.com" required />
          </div>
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

    if (newP !== confP) {
      alert(t.passMismatch);
      return;
    }

    const curHash = await sha256Hex(curP);
    const { data: checkUser } = await sb
      .from("users")
      .select("password_hash")
      .eq("username", state.user)
      .maybeSingle();

    if (!checkUser || checkUser.password_hash !== curHash) {
      alert(t.wrongCurrentPass);
      return;
    }

    const newHash = await sha256Hex(newP);
    const { error } = await sb
      .from("users")
      .update({ password_hash: newHash })
      .eq("username", state.user);

    if (error) {
      alert("Error: " + error.message);
      return;
    }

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

    const { error } = await sb
      .from("users")
      .update({ email: newEmail })
      .eq("username", state.user);

    if (error) {
      alert("Error: " + error.message);
      return;
    }

    // تسجيل البريد في Supabase Auth لتمكين إرسال رسائل استعادة كلمة المرور مستقبلاً
    await sb.auth.signUp({
      email: newEmail,
      password: "LegendsAuthSync#2026!"
    }).catch(() => {});

    await logAction("UPDATE_OWN_EMAIL", `${state.user} -> ${newEmail}`);
    alert(t.userEmailUpdated);
  });
}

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

function renderStudentsTableWithActions(rows) {
  const t = T();
  if (!rows || !rows.length) {
    return `<p style="color:#64748b;margin:8px 0;">—</p>`;
  }

  const localized = rows.map(localizeRow);
  const headers = Object.keys(localized[0]);

  const thead =
    `<th>${escapeHtml(t.actionsCol)}</th>` +
    headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");

  const tbody = rows
    .map((rawRow, idx) => {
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
    })
    .join("");

  return `<div class="table-wrap"><table><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table></div>`;
}

async function renderStudents(area) {
  const t = T();
  const yr = getYear();
  const { data, error } = await sb
    .from("students")
    .select("*")
    .eq("academic_year", yr)
    .order("id", { ascending: false });

  if (error) {
    console.error("Load students error:", error);
    alert("Error loading students: " + error.message);
  }

  const students = (data || []).map((s) => ({
    ...s,
    remaining: Math.max(0, Number(s.tuition_fee || 0) - Number(s.paid_amount || 0))
  }));

  window._allStudents = students;
  window._studentsArea = area;

  const quickOptions = students
    .map((s) => `<option value="${s.id}">#${s.id} — ${escapeHtml(s.full_name)} (${escapeHtml(s.grade)}/${escapeHtml(s.section)})</option>`)
    .join("");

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
          <div class="field">
            <label>${t.kpiStages}</label>
            <select id="stStage">
              <option value="kg">${t.stageKg}</option>
              <option value="primary">${t.stagePri}</option>
              <option value="high">${t.stageHigh}</option>
            </select>
          </div>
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
        <div class="field">
          <label>${t.students}</label>
          <select id="quickStudentSelect">${quickOptions}</select>
        </div>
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
        <div class="field">
          <label>${t.kpiStages}</label>
          <select id="stFilterStage" onchange="filterStudentsTable()">
            <option value="all">${t.allStages}</option>
            <option value="kg">${t.stageKg}</option>
            <option value="primary">${t.stagePri}</option>
            <option value="high">${t.stageHigh}</option>
          </select>
        </div>
        <div class="field"><label>${t.grade}</label><input id="stFilterGrade" oninput="filterStudentsTable()" placeholder="${t.grade}" /></div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <button type="button" class="btn-secondary" onclick="exportToExcel(getFilteredStudents(), 'legends_students_${yr}')">${t.exportExcelBtn}</button>
        <button type="button" class="btn-secondary" onclick="exportToPDF(getFilteredStudents(), '${t.students}')">${t.exportPdfBtn}</button>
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

    const { error: insErr } = await sb.from("students").insert(payload);
    if (insErr) {
      console.error("Add student error:", insErr);
      alert("Add failed: " + insErr.message);
      return;
    }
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
        <div class="field">
          <label>${t.kpiStages}</label>
          <select id="editStStage">
            <option value="kg" ${s.stage === "kg" ? "selected" : ""}>${t.stageKg}</option>
            <option value="primary" ${s.stage === "primary" ? "selected" : ""}>${t.stagePri}</option>
            <option value="high" ${s.stage === "high" ? "selected" : ""}>${t.stageHigh}</option>
          </select>
        </div>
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

    const { error: updErr } = await sb.from("students").update(updated).eq("id", s.id);
    if (updErr) {
      console.error("Update student error:", updErr);
      alert("Update failed: " + updErr.message);
      return;
    }
    await logAction("UPDATE_STUDENT", `#${s.id} | ${updated.full_name}`);
    alert(t.studentUpdated);
    await renderStudents(window._studentsArea || document.getElementById("contentArea"));
  });
}

async function deleteStudent(studentId) {
  const t = T();
  if (!confirm(t.confirmDeleteStudent)) return;

  const { error: delErr } = await sb.from("students").delete().eq("id", studentId);
  if (delErr) {
    console.error("Delete student error:", delErr);
    alert("Delete failed: " + delErr.message);
    return;
  }
  await logAction("DELETE_STUDENT", `#${studentId}`);
  alert(t.studentDeleted);
  await renderStudents(window._studentsArea || document.getElementById("contentArea"));
}

function getFilteredStudents() {
  const q = (document.getElementById("stSearch")?.value || "").trim().toLowerCase();
  const st = document.getElementById("stFilterStage")?.value || "all";
  const gr = (document.getElementById("stFilterGrade")?.value || "").trim().toLowerCase();
  return (window._allStudents || []).filter((s) => {
    const matchStage = st === "all" || s.stage === st;
    const matchGrade = !gr || String(s.grade || "").toLowerCase().includes(gr);
    const matchQ =
      !q ||
      String(s.full_name || "").toLowerCase().includes(q) ||
      String(s.parent_name || "").toLowerCase().includes(q) ||
      String(s.phone || "").toLowerCase().includes(q) ||
      String(s.id || "").includes(q);
    return matchStage && matchGrade && matchQ;
  });
}

function filterStudentsTable() {
  document.getElementById("studentsTableContainer").innerHTML =
    renderStudentsTableWithActions(getFilteredStudents());
}

function renderTeachersTableWithActions(rows) {
  const t = T();
  if (!rows || !rows.length) {
    return `<p style="color:#64748b;margin:8px 0;">—</p>`;
  }

  const localized = rows.map(localizeRow);
  const headers = Object.keys(localized[0]);

  const thead =
    `<th>${escapeHtml(t.actionsCol)}</th>` +
    headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");

  const tbody = rows
    .map((rawRow, idx) => {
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
    })
    .join("");

  return `<div class="table-wrap"><table><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table></div>`;
}

async function renderTeachers(area) {
  const t = T();
  const yr = getYear();
  const { data, error } = await sb
    .from("teachers")
    .select("*")
    .eq("academic_year", yr)
    .order("id", { ascending: false });

  if (error) {
    console.error("Load teachers error:", error);
  }
  const rows = data || [];
  window._allTeachers = rows;
  window._teachersArea = area;

  const quickOptions = rows
    .map((tc) => `<option value="${tc.id}">#${tc.id} — ${escapeHtml(tc.full_name)} (${escapeHtml(tc.specialty || "")})</option>`)
    .join("");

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
          <div class="field">
            <label>${t.kpiStages}</label>
            <select id="tcStage">
              <option value="kg">${t.stageKg}</option>
              <option value="primary">${t.stagePri}</option>
              <option value="high">${t.stageHigh}</option>
            </select>
          </div>
          <div class="field"><label>${t.grade}</label><input id="tcGrade" value="All Grades" /></div>
        </div>
        <button type="submit" class="btn-primary">${t.addTeacherBtn}</button>
      </form>
    </div>

    <div class="card-box">
      <h3 style="margin-top:0;">${t.editBtn} / ${t.deleteBtn}</h3>
      <div class="grid-2">
        <div class="field">
          <label>${t.teachers}</label>
          <select id="quickTeacherSelect">${quickOptions}</select>
        </div>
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

    const { error: insErr } = await sb.from("teachers").insert(payload);
    if (insErr) {
      alert("Add teacher failed: " + insErr.message);
      return;
    }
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
        <div class="field">
          <label>${t.kpiStages}</label>
          <select id="editTcStage">
            <option value="kg" ${tc.stage === "kg" ? "selected" : ""}>${t.stageKg}</option>
            <option value="primary" ${tc.stage === "primary" ? "selected" : ""}>${t.stagePri}</option>
            <option value="high" ${tc.stage === "high" ? "selected" : ""}>${t.stageHigh}</option>
          </select>
        </div>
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

    const { error: updErr } = await sb.from("teachers").update(updated).eq("id", tc.id);
    if (updErr) {
      alert("Update teacher failed: " + updErr.message);
      return;
    }
    await logAction("UPDATE_TEACHER", `#${tc.id} | ${updated.full_name}`);
    alert(t.teacherUpdated);
    await renderTeachers(window._teachersArea || document.getElementById("contentArea"));
  });
}

async function deleteTeacher(teacherId) {
  const t = T();
  if (!confirm(t.confirmDeleteTeacher)) return;

  const { error: delErr } = await sb.from("teachers").delete().eq("id", teacherId);
  if (delErr) {
    alert("Delete teacher failed: " + delErr.message);
    return;
  }
  await logAction("DELETE_TEACHER", `#${teacherId}`);
  alert(t.teacherDeleted);
  await renderTeachers(window._teachersArea || document.getElementById("contentArea"));
}

async function renderParents(area) {
  const t = T();
  const yr = getYear();
  const { data } = await sb.from("students").select("id,full_name,parent_name,phone,stage,grade,section,tuition_fee,paid_amount").eq("academic_year", yr);
  const rows = (data || []).map((s) => ({
    ...s,
    remaining: Math.max(0, Number(s.tuition_fee || 0) - Number(s.paid_amount || 0))
  }));
  area.innerHTML = `<h2 style="margin-top:0;">${t.parents} — ${yr}</h2><div class="card-box">${renderTable(rows)}</div>`;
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
        <div class="field">
          <label>${t.kpiStages}</label>
          <select id="subStage">
            <option value="kg">${t.stageKg}</option>
            <option value="primary">${t.stagePri}</option>
            <option value="high">${t.stageHigh}</option>
          </select>
        </div>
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
        <div class="field">
          <label>${t.kpiStages}</label>
          <select id="scStage">
            <option value="kg">${t.stageKg}</option>
            <option value="primary">${t.stagePri}</option>
            <option value="high">${t.stageHigh}</option>
          </select>
        </div>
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

async function renderAcademicSection(area, mode) {
  const t = T();
  const yr = getYear();
  const [{ data: stData }, { data: acData }] = await Promise.all([
    sb.from("students").select("id,full_name,grade,section").eq("academic_year", yr),
    sb.from("academic_records").select("*").eq("academic_year", yr).order("id", { ascending: false })
  ]);
  const students = stData || [];
  const optionsHtml = students
    .map((s) => `<option value="${s.id}">#${s.id} — ${escapeHtml(s.full_name)} (${escapeHtml(s.grade)}/${escapeHtml(s.section)})</option>`)
    .join("");

  area.innerHTML = `
    <h2 style="margin-top:0;">${mode === "attendance" ? t.attendance : t.exams} — ${yr}</h2>
    <div class="card-box">
      <form id="acadForm" class="grid-4">
        <div class="field"><label>${t.students}</label><select id="acStId">${optionsHtml}</select></div>
        <div class="field"><label>${t.payDate}</label><input type="date" id="acDate" value="${new Date().toISOString().slice(0, 10)}" /></div>
        ${
          mode === "attendance"
            ? `<div class="field"><label>${t.attendance}</label><select id="acAtt"><option>${t.present}</option><option>${t.absent}</option><option>${t.late}</option></select></div>`
            : `<div class="field"><label>${t.subject}</label><input id="acSubj" value="Mathematics" /></div><div class="field"><label>${t.score}</label><input id="acScore" value="95 / 100" /></div>`
        }
        <div style="grid-column:1/-1;"><button type="submit" class="btn-primary">${t.saveBtn}</button></div>
      </form>
    </div>
    <div class="card-box">${renderTable(acData || [])}</div>
  `;

  document.getElementById("acadForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const student_id = Number(document.getElementById("acStId").value);
    if (!student_id) return;
    await sb.from("academic_records").insert({
      student_id,
      academic_year: yr,
      rec_date: document.getElementById("acDate").value,
      attendance: mode === "attendance" ? document.getElementById("acAtt").value : t.present,
      subject: mode === "exams" ? document.getElementById("acSubj").value.trim() : "-",
      score: mode === "exams" ? document.getElementById("acScore").value.trim() : "-",
      created_by: state.user
    });
    renderAcademicSection(area, mode);
  });
}

async function renderFinance(area) {
  const t = T();
  const yr = getYear();
  const [{ data: stData }, { data: payData }, { data: txData }] = await Promise.all([
    sb.from("students").select("*").eq("academic_year", yr).order("id"),
    sb.from("student_payments").select("*").order("id", { ascending: false }),
    sb.from("transactions").select("*").eq("academic_year", yr).order("id", { ascending: false })
  ]);

  const students = stData || [];
  const txs = txData || [];
  const stOptions = students
    .map((s) => `<option value="${s.id}">#${s.id} — ${escapeHtml(s.full_name)}</option>`)
    .join("");

  area.innerHTML = `
    <h2 style="margin-top:0;">${t.finance} — ${yr}</h2>
    <div class="grid-2">
      <div class="card-box">
        <h3 style="margin-top:0;">${t.payBoxTitle}</h3>
        <form id="payForm">
          <div class="field"><label>${t.students}</label><select id="payStId">${stOptions}</select></div>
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
          <div class="field">
            <label>${t.kpiStages}</label>
            <select id="expStage">
              <option value="all">${t.allStages}</option>
              <option value="kg">${t.stageKg}</option>
              <option value="primary">${t.stagePri}</option>
              <option value="high">${t.stageHigh}</option>
            </select>
          </div>
          <div class="field"><label>${t.txCategory}</label><input id="expCategory" placeholder="${t.expenseCategoryPh}" required /></div>
          <div class="field"><label>${t.expenseAmount} (${t.currency})</label><input type="number" id="expAmount" min="0.01" step="any" required /></div>
          <div class="field"><label>${t.expenseDate}</label><input type="date" id="expDate" value="${new Date().toISOString().slice(0, 10)}" /></div>
          <div class="field"><label>${t.expenseDesc}</label><input id="expDesc" /></div>
          <button type="submit" class="btn-danger">${t.addExpenseBtn}</button>
        </form>
      </div>
    </div>

    <div class="card-box">
      <h3 style="margin-top:0;">${t.col_receipt_no}</h3>
      ${renderTable((payData || []).slice(0, 15))}
    </div>

    <div class="card-box">
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
        <h3 style="margin:0;">${t.reports}</h3>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn-secondary" onclick='exportToExcel(${JSON.stringify(txs)}, "legends_finance_${yr}")'>${t.exportExcelBtn}</button>
          <button type="button" class="btn-secondary" onclick='exportToPDF(${JSON.stringify(txs)}, "${t.finance}")'>${t.exportPdfBtn}</button>
        </div>
      </div>
      ${renderTable(txs)}
    </div>
  `;

  document.getElementById("payForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const sid = Number(document.getElementById("payStId").value);
    const stRow = students.find((x) => Number(x.id) === sid);
    if (!stRow) {
      alert("Select a student first");
      return;
    }

    const rawAmt = String(document.getElementById("payAmount").value || "").replace(/,/g, "").trim();
    const amt = Number(rawAmt);
    if (!Number.isFinite(amt) || amt <= 0) {
      alert(t.invalidAmount);
      return;
    }

    const payDate = document.getElementById("payDate").value;
    const note = document.getElementById("payNote").value.trim();
    const rawRcpt = document.getElementById("payReceipt").value.trim();
    const receiptNo = rawRcpt || `REC-${Math.floor(100000 + Math.random() * 900000)}`;

    const { error: payErr } = await sb.from("student_payments").insert({
      student_id: sid,
      receipt_no: receiptNo,
      amount: amt,
      pay_date: payDate,
      note,
      created_by: state.user
    });

    if (payErr) {
      console.error("Payment insert error:", payErr);
      alert("Payment failed: " + payErr.message);
      return;
    }

    const newPaid = Number(stRow.paid_amount || 0) + amt;
    const { error: stUpdErr } = await sb.from("students").update({ paid_amount: newPaid }).eq("id", sid);
    if (stUpdErr) {
      console.error("Student paid_amount error:", stUpdErr);
      alert("Student balance update failed: " + stUpdErr.message);
      return;
    }

    const { error: txErr } = await sb.from("transactions").insert({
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

    if (txErr) {
      console.error("Transaction insert error:", txErr);
    }

    await logAction("RECORD_PAYMENT", `${receiptNo} | ${stRow.full_name} | ${amt}`);

    const remAfter = Math.max(0, Number(stRow.tuition_fee || 0) - newPaid);
    document.getElementById("receiptBox").innerHTML = `
      <div class="receipt-card">
        <h4 style="margin-top:0;">${t.schoolName}</h4>
        <p><strong>${t.receiptNo}:</strong> ${escapeHtml(receiptNo)} | <strong>${t.payDate}:</strong> ${escapeHtml(payDate)}</p>
        <p><strong>${t.fullName}:</strong> ${escapeHtml(stRow.full_name)} (${escapeHtml(stRow.grade)} / ${escapeHtml(stRow.section)})</p>
        <p><strong>${t.payAmount}:</strong> ${amt.toLocaleString()} ${t.currency}</p>
        <p><strong>${t.kpiRem}:</strong> ${remAfter.toLocaleString()} ${t.currency}</p>
        <p><strong>${t.payNote}:</strong> ${escapeHtml(note)}</p>
        <button type="button" class="btn-secondary no-print" onclick="window.print()">${t.printBtn}</button>
      </div>
    `;
  });

  document.getElementById("expenseForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const category = document.getElementById("expCategory").value.trim();
    const rawAmt = String(document.getElementById("expAmount").value || "").replace(/,/g, "").trim();
    const amt = Number(rawAmt);
    const expDate = document.getElementById("expDate").value;
    const desc = document.getElementById("expDesc").value.trim();
    const stage = document.getElementById("expStage").value;

    if (!category || !Number.isFinite(amt) || amt <= 0) {
      alert(t.invalidAmount);
      return;
    }

    const receiptNo = `EXP-${Math.floor(100000 + Math.random() * 900000)}`;
    const { error: expErr } = await sb.from("transactions").insert({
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

    if (expErr) {
      console.error("Expense insert error:", expErr);
      alert("Expense failed: " + expErr.message);
      return;
    }

    await logAction("RECORD_EXPENSE", `${receiptNo} | ${category} | ${amt}`);
    alert(t.expenseSaved);
    await renderFinance(area);
  });
}

async function renderBudget(area) {
  const t = T();
  const yr = getYear();

  const [{ data: txData }, { data: budData }] = await Promise.all([
    sb.from("transactions").select("*").eq("academic_year", yr),
    sb.from("budgets").select("*").eq("academic_year", yr).order("id", { ascending: false })
  ]);

  const txs = txData || [];
  const budgets = budData || [];

  const actualIncome = txs
    .filter((x) => x.t_type === "income")
    .reduce((s, x) => s + Number(x.amount || 0), 0);
  const actualExpense = txs
    .filter((x) => x.t_type !== "income")
    .reduce((s, x) => s + Number(x.amount || 0), 0);
  const netBalance = actualIncome - actualExpense;

  const latestBudget = budgets[0] || null;
  const plannedBudget = latestBudget ? Number(latestBudget.planned_amount || 0) : 0;
  const variance = actualIncome - plannedBudget;
  const achievementPct =
    plannedBudget > 0 ? Math.round((actualIncome / plannedBudget) * 1000) / 10 : 0;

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

  area.innerHTML = `
    <h2 style="margin-top:0;">${t.budget} — ${yr}</h2>

    <div class="kpi-grid">
      <div class="kpi-card" style="background:linear-gradient(135deg,#1d4ed8,#2563eb);">
        <div class="kpi-title">${t.budgetTarget}</div>
        <div class="kpi-val">${plannedBudget.toLocaleString()}</div>
        <div class="kpi-sub">${t.currency}</div>
      </div>
      <div class="kpi-card" style="background:linear-gradient(135deg,#15803d,#22c55e);">
        <div class="kpi-title">${t.budgetActualIncome}</div>
        <div class="kpi-val">${actualIncome.toLocaleString()}</div>
        <div class="kpi-sub">${t.budgetAchievement}: ${achievementPct}%</div>
      </div>
      <div class="kpi-card" style="background:linear-gradient(135deg,#b45309,#f59e0b);">
        <div class="kpi-title">${t.budgetActualExpense}</div>
        <div class="kpi-val">${actualExpense.toLocaleString()}</div>
        <div class="kpi-sub">${t.currency}</div>
      </div>
      <div class="kpi-card" style="background:linear-gradient(135deg,#6d28d9,#8b5cf6);">
        <div class="kpi-title">${t.kpiNet}</div>
        <div class="kpi-val">${netBalance.toLocaleString()}</div>
        <div class="kpi-sub">${t.budgetVariance}: ${variance.toLocaleString()} ${t.currency}</div>
      </div>
    </div>

    <div class="card-box">
      <h3 style="margin-top:0;">${t.budgetTarget} (${yr})</h3>
      <form id="budgetForm" class="grid-3">
        <div class="field">
          <label>${t.budgetTarget} (${t.currency})</label>
          <input type="number" id="budPlanned" min="0" step="any" value="${plannedBudget}" required />
        </div>
        <div class="field">
          <label>${t.budgetNotes}</label>
          <input id="budNotes" value="${escapeHtml(latestBudget?.notes || "")}" />
        </div>
        <div style="display:flex;align-items:flex-end;margin-bottom:10px;gap:8px;flex-wrap:wrap;">
          <button type="submit" class="btn-primary">${t.saveBtn}</button>
          <button type="button" class="btn-secondary" onclick='exportToExcel(${JSON.stringify(summaryRows)}, "legends_budget_${yr}")'>${t.exportExcelBtn}</button>
          <button type="button" class="btn-secondary" onclick='exportToPDF(${JSON.stringify(summaryRows)}, "${t.budget}")'>${t.exportPdfBtn}</button>
        </div>
      </form>
    </div>

    <div class="card-box">
      <h3 style="margin-top:0;">${t.budget}</h3>
      ${renderTable(summaryRows)}
    </div>
  `;

  document.getElementById("budgetForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const planned_amount = Number(document.getElementById("budPlanned").value || 0);
    const notes = document.getElementById("budNotes").value.trim();

    if (latestBudget && latestBudget.id) {
      const { error } = await sb
        .from("budgets")
        .update({ planned_amount, notes, updated_by: state.user })
        .eq("id", latestBudget.id);
      if (error) {
        alert("Budget save failed: " + error.message);
        return;
      }
    } else {
      const { error } = await sb.from("budgets").insert({
        academic_year: yr,
        planned_amount,
        notes,
        created_by: state.user
      });
      if (error) {
        alert("Budget save failed: " + error.message);
        return;
      }
    }

    await logAction("SAVE_BUDGET", `${yr} | ${planned_amount}`);
    alert(t.budgetSaved);
    await renderBudget(area);
  });
}

function filterTransactionsByPeriod(txs, period, refDateStr) {
  const base = refDateStr ? new Date(refDateStr + "T00:00:00") : new Date();
  const y = base.getFullYear();
  const m = base.getMonth();
  const d = base.getDate();

  const startOfDay = new Date(y, m, d);
  const endOfDay = new Date(y, m, d, 23, 59, 59, 999);

  const dayOfWeek = startOfDay.getDay();
  const startOfWeek = new Date(y, m, d - dayOfWeek);
  const endOfWeek = new Date(y, m, d - dayOfWeek + 6, 23, 59, 59, 999);

  const startOfMonth = new Date(y, m, 1);
  const endOfMonth = new Date(y, m + 1, 0, 23, 59, 59, 999);

  const startOfYear = new Date(y, 0, 1);
  const endOfYear = new Date(y, 11, 31, 23, 59, 59, 999);

  let from = startOfDay;
  let to = endOfDay;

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
  const { data: txData } = await sb
    .from("transactions")
    .select("*")
    .eq("academic_year", yr)
    .order("t_date", { ascending: false });

  window._reportAllTxs = txData || [];
  const todayStr = new Date().toISOString().slice(0, 10);

  area.innerHTML = `
    <h2 style="margin-top:0;">${t.reports} — ${yr}</h2>
    <div class="card-box">
      <div class="grid-3">
        <div class="field">
          <label>${t.repPeriodLabel}</label>
          <select id="repPeriod" onchange="updateReportView()">
            <option value="daily">${t.repDaily}</option>
            <option value="weekly">${t.repWeekly}</option>
            <option value="monthly" selected>${t.repMonthly}</option>
            <option value="yearly">${t.repYearly}</option>
          </select>
        </div>
        <div class="field">
          <label>${t.repDateLabel}</label>
          <input type="date" id="repRefDate" value="${todayStr}" onchange="updateReportView()" />
        </div>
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

  const income = filtered
    .filter((x) => x.t_type === "income")
    .reduce((s, x) => s + Number(x.amount || 0), 0);
  const expense = filtered
    .filter((x) => x.t_type !== "income")
    .reduce((s, x) => s + Number(x.amount || 0), 0);
  const net = income - expense;

  const periodTitle =
    period === "daily"
      ? t.repDaily
      : period === "weekly"
      ? t.repWeekly
      : period === "monthly"
      ? t.repMonthly
      : t.repYearly;

  document.getElementById("reportSummaryKpis").innerHTML = `
    <div class="kpi-card" style="background:linear-gradient(135deg,#15803d,#22c55e);">
      <div class="kpi-title">${t.kpiIncome}</div>
      <div class="kpi-val">${income.toLocaleString()}</div>
      <div class="kpi-sub">${periodTitle} (${yr})</div>
    </div>
    <div class="kpi-card" style="background:linear-gradient(135deg,#b45309,#f59e0b);">
      <div class="kpi-title">${t.kpiExpense}</div>
      <div class="kpi-val">${expense.toLocaleString()}</div>
      <div class="kpi-sub">${periodTitle} (${yr})</div>
    </div>
    <div class="kpi-card" style="background:linear-gradient(135deg,#1d4ed8,#2563eb);">
      <div class="kpi-title">${t.kpiNet}</div>
      <div class="kpi-val">${net.toLocaleString()}</div>
      <div class="kpi-sub">${t.currency}</div>
    </div>
    <div class="kpi-card" style="background:linear-gradient(135deg,#6d28d9,#8b5cf6);">
      <div class="kpi-title">${t.repTxCount}</div>
      <div class="kpi-val">${filtered.length.toLocaleString()}</div>
      <div class="kpi-sub">${refDate}</div>
    </div>
  `;

  document.getElementById("reportTableBox").innerHTML = `
    <h3 style="margin-top:0;">${escapeHtml(periodTitle)} — ${escapeHtml(refDate)}</h3>
    ${renderTable(filtered)}
  `;
}

function exportCurrentReportExcel() {
  const period = document.getElementById("repPeriod")?.value || "monthly";
  exportToExcel(window._reportFilteredTxs || [], `legends_report_${period}_${getYear()}`);
}

function exportCurrentReportPDF() {
  const t = T();
  const period = document.getElementById("repPeriod")?.value || "monthly";
  const label =
    period === "daily"
      ? t.repDaily
      : period === "weekly"
      ? t.repWeekly
      : period === "monthly"
      ? t.repMonthly
      : t.repYearly;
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
    area.innerHTML = `<h2 style="margin-top:0;">${t.certificates}</h2><div class="card-box">—</div>`;
    return;
  }

  const opts = students
    .map((s) => `<option value="${s.id}">#${s.id} — ${escapeHtml(s.full_name)} (${escapeHtml(s.grade)}/${escapeHtml(s.section)})</option>`)
    .join("");

  area.innerHTML = `
    <h2 style="margin-top:0;">${t.certificates} — ${yr}</h2>
    <div class="card-box no-print">
      <div class="field"><label>${t.students}</label><select id="certStSel" onchange="drawCertificate()">${opts}</select></div>
      <button type="button" class="btn-secondary" onclick="window.print()">${t.printBtn}</button>
    </div>
    <div id="certPreview"></div>
  `;

  window._certStudents = students;
  window._certRecords = records;
  drawCertificate();
}

function drawCertificate() {
  const t = T();
  const sid = Number(document.getElementById("certStSel")?.value);
  const s = (window._certStudents || []).find((x) => Number(x.id) === sid);
  if (!s) return;

  const studentGrades = (window._certRecords || []).filter(
    (r) =>
      Number(r.student_id) === sid &&
      r.subject &&
      r.subject !== "-" &&
      r.score &&
      r.score !== "-"
  );

  const gradesRows = studentGrades.length
    ? studentGrades
        .map(
          (g) => `
          <tr>
            <td>${escapeHtml(g.subject)}</td>
            <td>${escapeHtml(g.score)}</td>
            <td>${escapeHtml(g.rec_date || "")}</td>
          </tr>
        `
        )
        .join("")
    : `<tr><td colspan="3" style="color:#64748b;">—</td></tr>`;

  document.getElementById("certPreview").innerHTML = `
    <div class="cert-card">
      <h3 style="margin-top:0;">${t.schoolName}</h3>
      <p style="color:#64748b;">${t.schoolSub}</p>
      <hr />
      <p><strong>${t.fullName}:</strong> ${escapeHtml(s.full_name)}</p>
      <p><strong>${t.year}:</strong> ${escapeHtml(s.academic_year)} | <strong>${t.kpiStages}:</strong> ${escapeHtml(stageLabel(s.stage))} — ${escapeHtml(s.grade)} / ${escapeHtml(s.section)}</p>
      <p><strong>${t.parentName}:</strong> ${escapeHtml(s.parent_name)} | <strong>${t.phone}:</strong> ${escapeHtml(s.phone)}</p>
      <h4 style="margin:14px 0 6px 0;">${t.exams}</h4>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>${escapeHtml(t.subject)}</th>
              <th>${escapeHtml(t.score)}</th>
              <th>${escapeHtml(t.payDate)}</th>
            </tr>
          </thead>
          <tbody>${gradesRows}</tbody>
        </table>
      </div>
    </div>
  `;
}

// ==========================================================
// 5. إدارة المستخدمين والصلاحيات وتغيير كلمة المرور والإيميل
// ==========================================================
async function renderUsers(area) {
  const t = T();
  if (state.role !== "admin") {
    area.innerHTML = `<h2 style="margin-top:0;">${t.users}</h2><div class="card-box">Admin only</div>`;
    return;
  }

  const { data, error } = await sb.from("users").select("username,email,role,created_at").order("username");
  if (error) {
    console.error("Load users error:", error);
  }
  const usersList = data || [];
  const userOptions = usersList
    .map((u) => `<option value="${escapeHtml(u.username)}">${escapeHtml(u.username)} (${escapeHtml(u.role)}) ${u.email ? "- " + escapeHtml(u.email) : ""}</option>`)
    .join("");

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
      <h3 style="margin-top:0;">${t.changeRoleBtn} & ${t.setCustomPassBtn}</h3>
      <div class="grid-3">
        <div class="field">
          <label>${t.username}</label>
          <select id="permTargetUser" onchange="syncUserEditFields()">${userOptions}</select>
        </div>
        <div class="field">
          <label>${t.email}</label>
          <input type="email" id="permTargetEmail" placeholder="name@example.com" />
        </div>
        <div class="field">
          <label>${t.col_role}</label>
          <select id="permTargetRole">
            <option value="user">user</option>
            <option value="admin">admin</option>
          </select>
        </div>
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
    const { error: insErr } = await sb.from("users").insert({
      username: u,
      email: em,
      password_hash: await sha256Hex(p),
      role: r
    });
    if (insErr) {
      alert("Error creating user: " + insErr.message);
      return;
    }
    if (em) {
      await sb.auth.signUp({
        email: em,
        password: "LegendsAuthSync#2026!"
      }).catch(() => {});
    }
    await logAction("CREATE_USER", `${u} (${r})`);
    await renderUsers(area);
  });
}

function syncUserEditFields() {
  const uname = document.getElementById("permTargetUser")?.value;
  const found = (window._usersList || []).find((x) => x.username === uname);
  const roleEl = document.getElementById("permTargetRole");
  const emailEl = document.getElementById("permTargetEmail");
  if (found && roleEl) roleEl.value = found.role;
  if (found && emailEl) emailEl.value = found.email || "";
}

async function updateSelectedUserRole() {
  const t = T();
  const uname = document.getElementById("permTargetUser")?.value;
  const newRole = document.getElementById("permTargetRole")?.value;
  if (!uname || !newRole) return;

  const { error } = await sb.from("users").update({ role: newRole }).eq("username", uname);
  if (error) {
    alert("Role update failed: " + error.message);
    return;
  }
  await logAction("UPDATE_USER_ROLE", `${uname} -> ${newRole}`);
  alert(t.userUpdated);
  await renderUsers(window._usersArea || document.getElementById("contentArea"));
}

async function updateSelectedUserEmail() {
  const t = T();
  const uname = document.getElementById("permTargetUser")?.value;
  const newEmail = document.getElementById("permTargetEmail")?.value.trim();
  if (!uname) return;

  const { error } = await sb.from("users").update({ email: newEmail }).eq("username", uname);
  if (error) {
    alert("Email update failed: " + error.message);
    return;
  }
  if (newEmail) {
    await sb.auth.signUp({
      email: newEmail,
      password: "LegendsAuthSync#2026!"
    }).catch(() => {});
  }
  await logAction("UPDATE_USER_EMAIL", `${uname} -> ${newEmail}`);
  alert(t.userEmailUpdated);
  await renderUsers(window._usersArea || document.getElementById("contentArea"));
}

async function setCustomPasswordForSelectedUser() {
  const t = T();
  const uname = document.getElementById("permTargetUser")?.value;
  if (!uname) return;

  const newPass = prompt(`${t.enterNewPassPrompt} (${uname})`);
  if (!newPass || !newPass.trim()) return;

  const passHash = await sha256Hex(newPass.trim());
  const { error } = await sb
    .from("users")
    .update({ password_hash: passHash })
    .eq("username", uname);

  if (error) {
    alert("Password update failed: " + error.message);
    return;
  }
  await logAction("SET_CUSTOM_USER_PASSWORD", uname);
  alert(t.userPassChanged);
}

async function resetSelectedUserPassword() {
  const t = T();
  const uname = document.getElementById("permTargetUser")?.value;
  if (!uname) return;

  const defaultPassHash = await sha256Hex("admin123");
  const { error } = await sb
    .from("users")
    .update({ password_hash: defaultPassHash })
    .eq("username", uname);

  if (error) {
    alert("Password reset failed: " + error.message);
    return;
  }
  await logAction("RESET_USER_PASSWORD", uname);
  alert(t.passwordResetDone);
}

async function deleteSelectedUser() {
  const t = T();
  const uname = document.getElementById("permTargetUser")?.value;
  if (!uname) return;
  if (uname === "admin") {
    alert(t.cannotDeleteAdmin);
    return;
  }
  if (!confirm(t.confirmDeleteUser)) return;

  const { error } = await sb.from("users").delete().eq("username", uname);
  if (error) {
    alert("Delete user failed: " + error.message);
    return;
  }
  await logAction("DELETE_USER", uname);
  alert(t.userDeleted);
  await renderUsers(window._usersArea || document.getElementById("contentArea"));
}

async function createYearBackup() {
  const t = T();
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
    const { data: payRows } = await sb
      .from("student_payments")
      .select("*")
      .in("student_id", studentIds);
    student_payments = payRows || [];
  }

  const backupPayload = {
    system: "Legends School & Kindergarten",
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

  const blob = new Blob([JSON.stringify(backupPayload, null, 2)], {
    type: "application/json;charset=utf-8;"
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `legends_backup_${yr}_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);

  await logAction("CREATE_BACKUP", yr);
  alert(t.backupDone);
}

function triggerRestoreBackup() {
  const input = document.getElementById("restoreBackupInput");
  if (input) {
    input.value = "";
    input.click();
  }
}

async function handleRestoreBackupFile(event) {
  const t = T();
  const file = event.target?.files?.[0];
  if (!file) return;

  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const d = parsed?.data;

    if (!d || !Array.isArray(d.students)) {
      alert(t.invalidBackupFile);
      return;
    }

    const yr = parsed.academic_year || getYear();
    if (!confirm(`${t.confirmRestoreBackup} (${yr})`)) return;

    const cleanRows = (rows) =>
      (rows || []).map((row) => {
        const copy = { ...row };
        delete copy.id;
        return copy;
      });

    if (d.students.length) {
      const { error } = await sb.from("students").insert(cleanRows(d.students));
      if (error) throw error;
    }
    if (Array.isArray(d.teachers) && d.teachers.length) {
      const { error } = await sb.from("teachers").insert(cleanRows(d.teachers));
      if (error) throw error;
    }
    if (Array.isArray(d.subjects) && d.subjects.length) {
      const { error } = await sb.from("subjects").insert(cleanRows(d.subjects));
      if (error) throw error;
    }
    if (Array.isArray(d.schedules) && d.schedules.length) {
      const { error } = await sb.from("schedules").insert(cleanRows(d.schedules));
      if (error) throw error;
    }
    if (Array.isArray(d.academic_records) && d.academic_records.length) {
      const { error } = await sb.from("academic_records").insert(cleanRows(d.academic_records));
      if (error) throw error;
    }
    if (Array.isArray(d.student_payments) && d.student_payments.length) {
      const { error } = await sb.from("student_payments").insert(cleanRows(d.student_payments));
      if (error) throw error;
    }
    if (Array.isArray(d.transactions) && d.transactions.length) {
      const { error } = await sb.from("transactions").insert(cleanRows(d.transactions));
      if (error) throw error;
    }
    if (Array.isArray(d.budgets) && d.budgets.length) {
      const { error } = await sb.from("budgets").insert(cleanRows(d.budgets));
      if (error) throw error;
    }

    await logAction("RESTORE_BACKUP", `${yr} (${file.name})`);
    alert(t.restoreDone);
    await refreshCurrentSection();
  } catch (err) {
    console.error("Restore error:", err);
    alert(t.invalidBackupFile + ": " + (err?.message || ""));
  }
}

async function resetCurrentYearData() {
  const t = T();
  const yr = getYear();
  if (!confirm(`${t.confirmResetData} (${yr})`)) return;

  const { data: yrStudents } = await sb.from("students").select("id").eq("academic_year", yr);
  const stIds = (yrStudents || []).map((s) => s.id);

  if (stIds.length > 0) {
    await sb.from("student_payments").delete().in("student_id", stIds);
  }

  const results = await Promise.all([
    sb.from("transactions").delete().eq("academic_year", yr),
    sb.from("academic_records").delete().eq("academic_year", yr),
    sb.from("schedules").delete().eq("academic_year", yr),
    sb.from("subjects").delete().eq("academic_year", yr),
    sb.from("teachers").delete().eq("academic_year", yr),
    sb.from("budgets").delete().eq("academic_year", yr),
    sb.from("students").delete().eq("academic_year", yr),
    sb.from("audit_log").delete().neq("id", 0),
    sb.from("users").delete().neq("role", "admin")
  ]);

  const hasErr = results.some((r) => r.error);
  if (hasErr) {
    alert("Reset completed with errors; check console.");
    console.error("Reset errors:", results.map((r) => r.error).filter(Boolean));
  } else {
    alert("OK — " + yr);
  }
  await refreshCurrentSection();
}

// التهيئة الأولية عند فتح الصفحة
populateAcademicYears();
applyLanguage();
if (window.location.hash && window.location.hash.includes("type=recovery")) {
  showRecoveryResetBox("");
}
/* ============================================================================
   نظام البحث الموحّد (اسم الطالب، رقم الهاتف، المرحلة، الصف)
   الأقسام المشمولة:
   1. الحضور والغياب (attendance)
   2. الامتحانات والدرجات (exams)
   3. الرسوم والدفعات (fees)
   4. الشهادات (certificates)
   ============================================================================ */

(function () {
  "use strict";

  const UNIFIED_SEARCH_SECTIONS = [
    {
      key: "attendance",
      selectors: [
        "#attendanceSection",
        "#attendance-section",
        "#attendanceTab",
        "#attendance-tab",
        "[data-section='attendance']",
        "[data-tab='attendance']",
        "#attendance"
      ]
    },
    {
      key: "exams",
      selectors: [
        "#examsSection",
        "#exams-section",
        "#gradesSection",
        "#grades-section",
        "#examsTab",
        "#gradesTab",
        "[data-section='exams']",
        "[data-section='grades']",
        "[data-tab='exams']",
        "[data-tab='grades']",
        "#exams",
        "#grades"
      ]
    },
    {
      key: "fees",
      selectors: [
        "#feesSection",
        "#fees-section",
        "#paymentsSection",
        "#payments-section",
        "#feesTab",
        "#paymentsTab",
        "[data-section='fees']",
        "[data-section='payments']",
        "[data-tab='fees']",
        "[data-tab='payments']",
        "#fees",
        "#payments"
      ]
    },
    {
      key: "certificates",
      selectors: [
        "#certificatesSection",
        "#certificates-section",
        "#certificatesTab",
        "[data-section='certificates']",
        "[data-tab='certificates']",
        "#certificates"
      ]
    }
  ];

  const sectionState = {
    attendance: { query: "", stage: "all", className: "all" },
    exams: { query: "", stage: "all", className: "all" },
    fees: { query: "", stage: "all", className: "all" },
    certificates: { query: "", stage: "all", className: "all" }
  };

  function safeStr(val) {
    return val === null || val === undefined ? "" : String(val).trim();
  }

  function escapeHtml(str) {
    return safeStr(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function resolveStudentObject(item) {
    if (!item || typeof item !== "object") return {};
    if (item.student && typeof item.student === "object") return item.student;
    if (item.students && typeof item.students === "object") return item.students;

    const allStudents = Array.isArray(window.students) ? window.students : [];
    const sid = item.student_id || item.studentId || item.sid || null;
    const sname = safeStr(item.student_name || item.studentName || item.full_name || "").toLowerCase();

    if (sid !== null && sid !== undefined && sid !== "") {
      const foundById = allStudents.find((s) => String(s.id) === String(sid) || String(s.student_id) === String(sid));
      if (foundById) return foundById;
    }

    if (sname) {
      const foundByName = allStudents.find((s) =>
        safeStr(s.full_name || s.name || s.student_name).toLowerCase() === sname
      );
      if (foundByName) return foundByName;
    }

    return item;
  }

  function extractRecordFields(item) {
    const rec = item && typeof item === "object" ? item : {};
    const stu = resolveStudentObject(rec);

    const studentName = safeStr(
      rec.student_name ||
      rec.studentName ||
      rec.full_name ||
      stu.full_name ||
      stu.name ||
      stu.student_name ||
      ""
    );

    const phone = safeStr(
      rec.phone ||
      rec.parent_phone ||
      rec.guardian_phone ||
      rec.mobile ||
      rec.tel ||
      stu.phone ||
      stu.parent_phone ||
      stu.guardian_phone ||
      stu.mobile ||
      ""
    );

    const stage = safeStr(
      rec.stage ||
      rec.level ||
      rec.grade_level ||
      rec.stage_name ||
      stu.stage ||
      stu.level ||
      stu.grade_level ||
      stu.stage_name ||
      ""
    );

    const className = safeStr(
      rec.class_name ||
      rec.className ||
      rec.class ||
      rec.grade ||
      rec.section_name ||
      rec.classroom ||
      stu.class_name ||
      stu.class ||
      stu.grade ||
      stu.section_name ||
      stu.classroom ||
      ""
    );

    return { studentName, phone, stage, className };
  }

  function matchesRecord(item, filters) {
    const f = filters || {};
    const q = safeStr(f.query).toLowerCase();
    const stg = safeStr(f.stage).toLowerCase();
    const cls = safeStr(f.className).toLowerCase();

    const fields = extractRecordFields(item);
    const recStage = fields.stage.toLowerCase();
    const recClass = fields.className.toLowerCase();
    const recName = fields.studentName.toLowerCase();
    const recPhone = fields.phone.toLowerCase();

    if (stg && stg !== "all" && recStage !== stg) {
      return false;
    }

    if (cls && cls !== "all" && recClass !== cls) {
      return false;
    }

    if (!q) {
      return true;
    }

    return (
      recName.includes(q) ||
      recPhone.includes(q) ||
      recStage.includes(q) ||
      recClass.includes(q)
    );
  }

  function filterSectionData(records, sectionKey) {
    const list = Array.isArray(records) ? records : [];
    const filters = sectionState[sectionKey] || { query: "", stage: "all", className: "all" };
    return list.filter((item) => matchesRecord(item, filters));
  }

  function getSectionSourceArray(sectionKey) {
    if (sectionKey === "attendance") {
      return Array.isArray(window.attendanceRecords)
        ? window.attendanceRecords
        : Array.isArray(window.attendance)
        ? window.attendance
        : [];
    }
    if (sectionKey === "exams") {
      return Array.isArray(window.examGradesRecords)
        ? window.examGradesRecords
        : Array.isArray(window.grades)
        ? window.grades
        : Array.isArray(window.exams)
        ? window.exams
        : [];
    }
    if (sectionKey === "fees") {
      return Array.isArray(window.feePaymentsRecords)
        ? window.feePaymentsRecords
        : Array.isArray(window.payments)
        ? window.payments
        : Array.isArray(window.fees)
        ? window.fees
        : [];
    }
    if (sectionKey === "certificates") {
      return Array.isArray(window.certificatesRecords)
        ? window.certificatesRecords
        : Array.isArray(window.certificates)
        ? window.certificates
        : [];
    }
    return [];
  }

  function callSectionRenderIfExists(sectionKey, filteredData) {
    if (sectionKey === "attendance" && typeof window.renderAttendance === "function") {
      window.renderAttendance(filteredData);
      return true;
    }
    if (sectionKey === "exams") {
      if (typeof window.renderGradesOrExams === "function") {
        window.renderGradesOrExams(filteredData);
        return true;
      }
      if (typeof window.renderGrades === "function") {
        window.renderGrades(filteredData);
        return true;
      }
      if (typeof window.renderExams === "function") {
        window.renderExams(filteredData);
        return true;
      }
    }
    if (sectionKey === "fees") {
      if (typeof window.renderFeesAndPayments === "function") {
        window.renderFeesAndPayments(filteredData);
        return true;
      }
      if (typeof window.renderPayments === "function") {
        window.renderPayments(filteredData);
        return true;
      }
      if (typeof window.renderFees === "function") {
        window.renderFees(filteredData);
        return true;
      }
    }
    if (sectionKey === "certificates" && typeof window.renderCertificates === "function") {
      window.renderCertificates(filteredData);
      return true;
    }
    return false;
  }

  function filterDomRowsFallback(containerEl, filters) {
    if (!containerEl) return;
    const q = safeStr(filters.query).toLowerCase();
    const stg = safeStr(filters.stage).toLowerCase();
    const cls = safeStr(filters.className).toLowerCase();

    const rows = containerEl.querySelectorAll("table tbody tr");
    rows.forEach((tr) => {
      if (tr.closest(".unified-search-bar")) return;
      const rowText = safeStr(tr.textContent).toLowerCase();
      const matchQ = !q || rowText.includes(q);
      const matchStg = !stg || stg === "all" || rowText.includes(stg);
      const matchCls = !cls || cls === "all" || rowText.includes(cls);
      tr.style.display = matchQ && matchStg && matchCls ? "" : "none";
    });
  }

  function populateFilterDropdowns(studentsArray) {
    const stagesSet = new Set();
    const classesSet = new Set();

    const sourceList = Array.isArray(studentsArray) && studentsArray.length
      ? studentsArray
      : Array.isArray(window.students)
      ? window.students
      : [];

    sourceList.forEach((stu) => {
      const f = extractRecordFields(stu);
      if (f.stage) stagesSet.add(f.stage);
      if (f.className) classesSet.add(f.className);
    });

    ["attendance", "exams", "fees", "certificates"].forEach((secKey) => {
      const src = getSectionSourceArray(secKey);
      src.forEach((rec) => {
        const f = extractRecordFields(rec);
        if (f.stage) stagesSet.add(f.stage);
        if (f.className) classesSet.add(f.className);
      });
    });

    const stages = Array.from(stagesSet).sort((a, b) => a.localeCompare(b, "ar"));
    const classes = Array.from(classesSet).sort((a, b) => a.localeCompare(b, "ar"));

    document.querySelectorAll('.unified-search-bar select[data-role="stage"]').forEach((selectEl) => {
      const currentVal = selectEl.value;
      const optionsHtml =
        '<option value="all">كل المراحل</option>' +
        stages.map((st) => `<option value="${escapeHtml(st)}">${escapeHtml(st)}</option>`).join("");
      selectEl.innerHTML = optionsHtml;
      if (stages.includes(currentVal)) {
        selectEl.value = currentVal;
      }
    });

    document.querySelectorAll('.unified-search-bar select[data-role="class"]').forEach((selectEl) => {
      const currentVal = selectEl.value;
      const optionsHtml =
        '<option value="all">كل الصفوف</option>' +
        classes.map((cl) => `<option value="${escapeHtml(cl)}">${escapeHtml(cl)}</option>`).join("");
      selectEl.innerHTML = optionsHtml;
      if (classes.includes(currentVal)) {
        selectEl.value = currentVal;
      }
    });
  }

  function applySearchForSection(sectionKey, containerEl) {
    const currentFilters = sectionState[sectionKey] || { query: "", stage: "all", className: "all" };
    const sourceData = getSectionSourceArray(sectionKey);
    const filteredData = sourceData.filter((item) => matchesRecord(item, currentFilters));

    const renderedViaFn = callSectionRenderIfExists(sectionKey, filteredData);
    if (!renderedViaFn || sourceData.length === 0) {
      filterDomRowsFallback(containerEl, currentFilters);
    }
  }

  function buildSearchBarElement(sectionKey, containerEl) {
    const barId = "unified-search-bar-" + sectionKey;
    if (containerEl.querySelector("#" + barId)) {
      return;
    }

    const bar = document.createElement("div");
    bar.id = barId;
    bar.className = "unified-search-bar";
    bar.setAttribute("dir", "rtl");
    bar.style.cssText = [
      "display:flex",
      "flex-wrap:wrap",
      "gap:8px",
      "align-items:center",
      "margin:10px 0 14px 0",
      "padding:10px 12px",
      "background:#f8fafc",
      "border:1px solid #cbd5e1",
      "border-radius:8px"
    ].join(";");

    bar.innerHTML = [
      '<input type="text" data-role="query" placeholder="بحث باسم الطالب أو رقم الهاتف..." ',
      'style="flex:1 1 200px;min-width:180px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:6px;background:#ffffff;color:#0f172a;" />',
      '<select data-role="stage" ',
      'style="padding:8px 10px;border:1px solid #cbd5e1;border-radius:6px;background:#ffffff;color:#0f172a;">',
      '<option value="all">كل المراحل</option>',
      "</select>",
      '<select data-role="class" ',
      'style="padding:8px 10px;border:1px solid #cbd5e1;border-radius:6px;background:#ffffff;color:#0f172a;">',
      '<option value="all">كل الصفوف</option>',
      "</select>",
      '<button type="button" data-role="search-btn" ',
      'style="padding:8px 16px;border:none;border-radius:6px;background:#2563eb;color:#ffffff;font-weight:600;cursor:pointer;">',
      "بحث",
      "</button>",
      '<button type="button" data-role="reset-btn" ',
      'style="padding:8px 12px;border:1px solid #cbd5e1;border-radius:6px;background:#ffffff;color:#334155;cursor:pointer;">',
      "إعادة تعيين",
      "</button>"
    ].join("");

    containerEl.insertBefore(bar, containerEl.firstChild);

    const inputQuery = bar.querySelector('[data-role="query"]');
    const selectStage = bar.querySelector('[data-role="stage"]');
    const selectClass = bar.querySelector('[data-role="class"]');
    const btnSearch = bar.querySelector('[data-role="search-btn"]');
    const btnReset = bar.querySelector('[data-role="reset-btn"]');

    const runSearch = function () {
      sectionState[sectionKey] = {
        query: safeStr(inputQuery.value),
        stage: safeStr(selectStage.value) || "all",
        className: safeStr(selectClass.value) || "all"
      };
      applySearchForSection(sectionKey, containerEl);
    };

    if (btnSearch) {
      btnSearch.addEventListener("click", runSearch);
    }

    if (inputQuery) {
      inputQuery.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter") {
          ev.preventDefault();
          runSearch();
        }
      });
    }

    if (selectStage) {
      selectStage.addEventListener("change", runSearch);
    }

    if (selectClass) {
      selectClass.addEventListener("change", runSearch);
    }

    if (btnReset) {
      btnReset.addEventListener("click", function () {
        if (inputQuery) inputQuery.value = "";
        if (selectStage) selectStage.value = "all";
        if (selectClass) selectClass.value = "all";
        runSearch();
      });
    }
  }

  function findSectionElement(selectors) {
    for (let i = 0; i < selectors.length; i += 1) {
      const el = document.querySelector(selectors[i]);
      if (el) return el;
    }
    return null;
  }

  function initUnifiedSearchSystem() {
    UNIFIED_SEARCH_SECTIONS.forEach((sec) => {
      const targetEl = findSectionElement(sec.selectors);
      if (targetEl) {
        buildSearchBarElement(sec.key, targetEl);
      }
    });
    populateFilterDropdowns();
  }

  // إتاحة الدوال على window لاستدعائها بسهولة عند تحديث البيانات
  window.initUnifiedSearchSystem = initUnifiedSearchSystem;
  window.populateFilterDropdowns = populateFilterDropdowns;
  window.filterSectionData = filterSectionData;
  window.matchesStudentSearch = matchesRecord;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initUnifiedSearchSystem);
  } else {
    initUnifiedSearchSystem();
  }
})();
