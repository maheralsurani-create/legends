// ============================================================================
// Legends School Management System — Complete Safe Application (app.js)
// ============================================================================

(function () {
  "use strict";

  const STORAGE_DATA_KEY = "legends_full_state_v1";
  const STORAGE_URL_KEY = "legends_supabase_url";
  const STORAGE_ANON_KEY = "legends_supabase_anon";

  const INITIAL_STATE = {
    students: [
      { id: 1, name: "لينا ماهر أحمد", parent: "ماهر أحمد", phone: "07503358710", stage: "ابتدائي", grade: "الأول" },
      { id: 2, name: "آلان كارزان محمد", parent: "كارزان محمد", phone: "07701122334", stage: "روضة", grade: "تمهيدي" },
      { id: 3, name: "سارا دلير علي", parent: "دلير علي", phone: "07809988776", stage: "متوسط", grade: "الأول متوسط" }
    ],
    teachers: [
      { id: 1, name: "أ. هێمن قادر", role: "معلم رياضيات", phone: "07504411223", stage: "ابتدائي" },
      { id: 2, name: "أ. نورهان كريم", role: "مربية روضة", phone: "07705566778", stage: "روضة" }
    ],
    attendance: [
      { id: 1, name: "لينا ماهر أحمد", phone: "07503358710", stage: "ابتدائي", grade: "الأول", status: "حاضر", date: "2026-12-06" },
      { id: 2, name: "آلان كارزان محمد", phone: "07701122334", stage: "روضة", grade: "تمهيدي", status: "غائب", date: "2026-12-06" },
      { id: 3, name: "سارا دلير علي", phone: "07809988776", stage: "متوسط", grade: "الأول متوسط", status: "حاضر", date: "2026-12-06" }
    ],
    exams: [
      { id: 1, name: "لينا ماهر أحمد", phone: "07503358710", stage: "ابتدائي", grade: "الأول", subject: "الرياضيات", score: "96 / 100" },
      { id: 2, name: "آلان كارزان محمد", phone: "07701122334", stage: "روضة", grade: "تمهيدي", subject: "النشاط", score: "ممتاز" },
      { id: 3, name: "سارا دلير علي", phone: "07809988776", stage: "متوسط", grade: "الأول متوسط", subject: "العلوم", score: "91 / 100" }
    ],
    fees: [
      { id: 1, name: "لينا ماهر أحمد", phone: "07503358710", stage: "ابتدائي", grade: "الأول", receipt: "001", amount: 200000, note: "قسط أول" },
      { id: 2, name: "آلان كارزان محمد", phone: "07701122334", stage: "روضة", grade: "تمهيدي", receipt: "002", amount: 150000, note: "دفعة تسجيل" },
      { id: 3, name: "سارا دلير علي", phone: "07809988776", stage: "متوسط", grade: "الأول متوسط", receipt: "003", amount: 250000, note: "قسط ثاني" }
    ],
    expenses: [
      { id: 1, title: "قرطاسية وملفات دراسية", amount: 120000, date: "2026-12-05", note: "تجهيز الفصل" },
      { id: 2, title: "صيانة ونظافة", amount: 85000, date: "2026-12-06", note: "أسبوعي" }
    ],
    certificates: [
      { id: 1, name: "لينا ماهر أحمد", phone: "07503358710", stage: "ابتدائي", grade: "الأول", certType: "شهادة تفوق", state: "جاهزة" },
      { id: 2, name: "آلان كارزان محمد", phone: "07701122334", stage: "روضة", grade: "تمهيدي", certType: "شهادة تخرج روضة", state: "قيد الطباعة" },
      { id: 3, name: "سارا دلير علي", phone: "07809988776", stage: "متوسط", grade: "الأول متوسط", certType: "شهادة تأييد", state: "مسلمة" }
    ]
  };

  const SEARCH_SECTIONS = ["attendance", "exams", "fees", "certificates"];

  let state = loadInitialState();
  let currentLang = "ar";
  let currentRole = "admin";
  let currentSection = "dashboard";
  let isLiveSupabase = false;

  function cloneState(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function loadInitialState() {
    try {
      const raw = localStorage.getItem(STORAGE_DATA_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          return {
            students: Array.isArray(parsed.students) ? parsed.students : cloneState(INITIAL_STATE.students),
            teachers: Array.isArray(parsed.teachers) ? parsed.teachers : cloneState(INITIAL_STATE.teachers),
            attendance: Array.isArray(parsed.attendance) ? parsed.attendance : cloneState(INITIAL_STATE.attendance),
            exams: Array.isArray(parsed.exams) ? parsed.exams : cloneState(INITIAL_STATE.exams),
            fees: Array.isArray(parsed.fees) ? parsed.fees : cloneState(INITIAL_STATE.fees),
            expenses: Array.isArray(parsed.expenses) ? parsed.expenses : cloneState(INITIAL_STATE.expenses),
            certificates: Array.isArray(parsed.certificates) ? parsed.certificates : cloneState(INITIAL_STATE.certificates)
          };
        }
      }
    } catch (_) {
      // Fallback to default state
    }
    return cloneState(INITIAL_STATE);
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_DATA_KEY, JSON.stringify(state));
    } catch (_) {
      // Ignore storage quota issues
    }
    refreshDashboardAndReports();
  }

  function getDict() {
    if (typeof TRANSLATIONS !== "undefined" && TRANSLATIONS[currentLang]) {
      return TRANSLATIONS[currentLang];
    }
    return TRANSLATIONS.ar;
  }

  function normalizeText(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/[أإآ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/ؤ/g, "و")
      .replace(/ئ/g, "ي")
      .replace(/\s+/g, " ")
      .trim();
  }

  function setTextById(id, text) {
    const el = document.getElementById(id);
    if (el && typeof text === "string") {
      el.textContent = text;
    }
  }

  function setHtmlById(id, html) {
    const el = document.getElementById(id);
    if (el && typeof html === "string") {
      el.innerHTML = html;
    }
  }

  function setPlaceholderById(id, placeholder) {
    const el = document.getElementById(id);
    if (el && typeof placeholder === "string") {
      el.placeholder = placeholder;
    }
  }

  function nextReceiptNumber() {
    const num = (state.fees ? state.fees.length : 0) + 1;
    return String(num).padStart(3, "0");
  }

  function updateBadges() {
    const dict = getDict();
    const roleLabel = (dict.roles && dict.roles[currentRole]) ? dict.roles[currentRole] : dict.roles.admin;
    setTextById("activeLangBadge", dict.langBadge);
    setTextById("dbStatusBadge", isLiveSupabase ? dict.modeLive : dict.modeDemo);
    setTextById("activeRoleBadge", dict.rolePrefix + roleLabel);
    setTextById("sidebarRoleLabel", roleLabel);
  }

  function updateLanguageButtons(lang) {
    document.querySelectorAll(".lang-btn").forEach((btn) => {
      if (btn.getAttribute("data-lang") === lang) {
        btn.classList.add("active");
      } else {
        btn.classList.remove("active");
      }
    });
  }

  function switchLanguage(lang) {
    const dict = (typeof TRANSLATIONS !== "undefined" && TRANSLATIONS[lang]) ? TRANSLATIONS[lang] : TRANSLATIONS.ar;
    currentLang = lang;

    document.documentElement.lang = dict.lang;
    document.documentElement.dir = dict.dir;
    document.body.dir = dict.dir;

    setTextById("loginTitle", dict.loginTitle);
    setTextById("loginSubtitle", dict.loginSubtitle);
    setTextById("lblUsername", dict.lblUsername);
    setTextById("lblPassword", dict.lblPassword);
    setTextById("lblRoleSelect", dict.lblRoleSelect);
    setTextById("loginSubmitBtn", dict.loginSubmitBtn);
    setHtmlById("loginHint", dict.loginHint);

    setTextById("navDashboard", dict.navDashboard);
    setTextById("navStudents", dict.navStudents);
    setTextById("navTeachers", dict.navTeachers);
    setTextById("navAttendance", dict.navAttendance);
    setTextById("navExams", dict.navExams);
    setTextById("navFees", dict.navFees);
    setTextById("navExpenses", dict.navExpenses);
    setTextById("navCertificates", dict.navCertificates);
    setTextById("navReports", dict.navReports);
    setTextById("navSettings", dict.navSettings);
    setTextById("logoutBtn", dict.logoutBtn);

    setTextById("searchBoxTitle", dict.searchBoxTitle);
    setTextById("lblSearchName", dict.lblSearchName);
    setPlaceholderById("searchName", dict.placeholderName);
    setTextById("lblSearchPhone", dict.lblSearchPhone);
    setPlaceholderById("searchPhone", dict.placeholderPhone);
    setTextById("lblSearchStage", dict.lblSearchStage);
    setTextById("optStageAll", dict.optStageAll);
    setTextById("optStageKG", dict.optStageKG);
    setTextById("optStagePrimary", dict.optStagePrimary);
    setTextById("optStageIntermediate", dict.optStageIntermediate);
    setTextById("lblSearchGrade", dict.lblSearchGrade);
    setPlaceholderById("searchGrade", dict.placeholderGrade);
    setTextById("btnSearchExec", dict.btnSearchExec);
    setTextById("btnSearchReset", dict.btnSearchReset);

    setTextById("kpiStudentsLabel", dict.kpiStudentsLabel);
    setTextById("kpiAttendanceLabel", dict.kpiAttendanceLabel);
    setTextById("kpiFeesLabel", dict.kpiFeesLabel);
    setTextById("kpiExpensesLabel", dict.kpiExpensesLabel);

    const sectionNames = {
      dashboard: dict.navDashboard,
      students: dict.navStudents,
      teachers: dict.navTeachers,
      attendance: dict.navAttendance,
      exams: dict.navExams,
      fees: dict.navFees,
      expenses: dict.navExpenses,
      certificates: dict.navCertificates,
      reports: dict.navReports,
      settings: dict.navSettings
    };
    setTextById("activeSectionTitle", sectionNames[currentSection] || dict.navDashboard);

    updateBadges();
    updateLanguageButtons(lang);
    renderAllSections();
  }

  function renderSimpleTable(tbodyId, rows, rowBuilder, colCount) {
    const tbody = document.getElementById(tbodyId);
    if (!tbody) return;
    const dict = getDict();
    tbody.innerHTML = "";

    if (!Array.isArray(rows) || rows.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = colCount;
      td.className = "empty-cell";
      td.textContent = dict.noResultsText;
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    rows.forEach((item) => {
      const tr = document.createElement("tr");
      const cells = rowBuilder(item);
      cells.forEach((cellVal) => {
        const td = document.createElement("td");
        if (cellVal && typeof cellVal === "object" && cellVal.isButton) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "btn btn-danger btn-sm";
          btn.textContent = cellVal.label;
          btn.addEventListener("click", cellVal.onClick);
          td.appendChild(btn);
        } else {
          td.textContent = cellVal !== undefined && cellVal !== null ? String(cellVal) : "";
        }
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
  }

  function renderStudents() {
    renderSimpleTable(
      "studentsTableBody",
      state.students,
      (s) => [
        s.id,
        s.name,
        s.parent,
        s.phone,
        s.stage,
        s.grade,
        {
          isButton: true,
          label: "حذف",
          onClick: () => {
            state.students = state.students.filter((x) => x.id !== s.id);
            saveState();
            renderStudents();
          }
        }
      ],
      7
    );
  }

  function renderTeachers() {
    renderSimpleTable(
      "teachersTableBody",
      state.teachers,
      (t) => [
        t.id,
        t.name,
        t.role,
        t.phone,
        t.stage,
        {
          isButton: true,
          label: "حذف",
          onClick: () => {
            state.teachers = state.teachers.filter((x) => x.id !== t.id);
            saveState();
            renderTeachers();
          }
        }
      ],
      6
    );
  }

  function renderExpenses() {
    renderSimpleTable(
      "expensesTableBody",
      state.expenses,
      (e) => [
        e.id,
        e.title,
        Number(e.amount || 0).toLocaleString(),
        e.date,
        e.note,
        {
          isButton: true,
          label: "حذف",
          onClick: () => {
            state.expenses = state.expenses.filter((x) => x.id !== e.id);
            saveState();
            renderExpenses();
          }
        }
      ],
      6
    );
  }

  function filterSearchSection(rows) {
    const qName = normalizeText(document.getElementById("searchName")?.value);
    const qPhone = normalizeText(document.getElementById("searchPhone")?.value);
    const qStage = normalizeText(document.getElementById("searchStage")?.value);
    const qGrade = normalizeText(document.getElementById("searchGrade")?.value);

    return (rows || []).filter((item) => {
      if (qName && !normalizeText(item.name).includes(qName)) return false;
      if (qPhone && !normalizeText(item.phone).includes(qPhone)) return false;
      if (qStage && !normalizeText(item.stage).includes(qStage)) return false;
      if (qGrade && !normalizeText(item.grade).includes(qGrade)) return false;
      return true;
    });
  }

  function applyCurrentSectionSearch() {
    if (currentSection === "attendance") {
      renderSimpleTable(
        "attendanceTableBody",
        filterSearchSection(state.attendance),
        (a) => [a.id, a.name, a.phone, a.stage, a.grade, a.status, a.date],
        7
      );
    } else if (currentSection === "exams") {
      renderSimpleTable(
        "examsTableBody",
        filterSearchSection(state.exams),
        (e) => [e.id, e.name, e.phone, e.stage, e.grade, e.subject, e.score],
        7
      );
    } else if (currentSection === "fees") {
      renderSimpleTable(
        "feesTableBody",
        filterSearchSection(state.fees),
        (f) => [f.id, f.name, f.phone, f.stage, f.grade, f.receipt, Number(f.amount || 0).toLocaleString(), f.note],
        8
      );
    } else if (currentSection === "certificates") {
      renderSimpleTable(
        "certificatesTableBody",
        filterSearchSection(state.certificates),
        (c) => [c.id, c.name, c.phone, c.stage, c.grade, c.certType, c.state],
        7
      );
    }
  }

  function resetCurrentSectionSearch() {
    const n = document.getElementById("searchName");
    const p = document.getElementById("searchPhone");
    const s = document.getElementById("searchStage");
    const g = document.getElementById("searchGrade");
    if (n) n.value = "";
    if (p) p.value = "";
    if (s) s.value = "";
    if (g) g.value = "";
    applyCurrentSectionSearch();
  }

  function refreshDashboardAndReports() {
    const studentCount = state.students.length;
    const attList = state.attendance;
    const presentCount = attList.filter((x) => normalizeText(x.status).includes("حاضر") || normalizeText(x.status).includes("present")).length;
    const attPct = attList.length > 0 ? Math.round((presentCount / attList.length) * 100) : 0;

    const totalFees = state.fees.reduce((acc, item) => acc + (Number(item.amount) || 0), 0);
    const totalExpenses = state.expenses.reduce((acc, item) => acc + (Number(item.amount) || 0), 0);

    setTextById("kpiStudentsValue", String(studentCount));
    setTextById("kpiAttendanceValue", attPct + "%");
    setTextById("kpiFeesValue", totalFees.toLocaleString());
    setTextById("kpiExpensesValue", totalExpenses.toLocaleString());

    const summaryBox = document.getElementById("reportsSummaryBox");
    if (summaryBox) {
      summaryBox.innerHTML = "";
      const cards = [
        { title: "الطلاب المسجلون", value: studentCount },
        { title: "سجلات الحضور", value: attList.length },
        { title: "سجلات الامتحانات", value: state.exams.length },
        { title: "إجمالي الدفعات", value: totalFees.toLocaleString() },
        { title: "إجمالي المصروفات", value: totalExpenses.toLocaleString() },
        { title: "صافي الرصيد", value: (totalFees - totalExpenses).toLocaleString() }
      ];
      cards.forEach((c) => {
        const div = document.createElement("div");
        div.className = "summary-tile";
        const t = document.createElement("div");
        t.className = "muted-small";
        t.textContent = c.title;
        const v = document.createElement("div");
        v.className = "summary-tile-val";
        v.textContent = String(c.value);
        div.appendChild(t);
        div.appendChild(v);
        summaryBox.appendChild(div);
      });
    }
  }

  function renderAllSections() {
    renderStudents();
    renderTeachers();
    renderExpenses();
    applyCurrentSectionSearch();
    refreshDashboardAndReports();
  }

  function openSection(sectionKey) {
    currentSection = sectionKey;

    document.querySelectorAll(".section-panel").forEach((panel) => {
      if (panel.id === "sec-" + sectionKey) {
        panel.classList.remove("hidden");
      } else {
        panel.classList.add("hidden");
      }
    });

    document.querySelectorAll(".nav-item").forEach((btn) => {
      if (btn.getAttribute("data-section") === sectionKey) {
        btn.classList.add("active");
      } else {
        btn.classList.remove("active");
      }
    });

    const searchCard = document.getElementById("unifiedSearchCard");
    if (searchCard) {
      if (SEARCH_SECTIONS.includes(sectionKey)) {
        searchCard.classList.remove("hidden");
      } else {
        searchCard.classList.add("hidden");
      }
    }

    const dict = getDict();
    const sectionNames = {
      dashboard: dict.navDashboard,
      students: dict.navStudents,
      teachers: dict.navTeachers,
      attendance: dict.navAttendance,
      exams: dict.navExams,
      fees: dict.navFees,
      expenses: dict.navExpenses,
      certificates: dict.navCertificates,
      reports: dict.navReports,
      settings: dict.navSettings
    };
    setTextById("activeSectionTitle", sectionNames[sectionKey] || dict.navDashboard);
    renderAllSections();
  }

  function showAppView(loggedIn) {
    const loginView = document.getElementById("loginView");
    const appView = document.getElementById("appView");
    if (loggedIn) {
      if (loginView) loginView.classList.add("hidden");
      if (appView) appView.classList.remove("hidden");
      openSection(currentSection);
    } else {
      if (appView) appView.classList.add("hidden");
      if (loginView) loginView.classList.remove("hidden");
    }
  }

  function logoutSystem() {
    showAppView(false);
  }

  function downloadCsv(filename, rows) {
    if (!rows || rows.length === 0) return;
    const headers = Object.keys(rows[0]);
    const csvLines = [headers.join(",")];
    rows.forEach((r) => {
      const line = headers.map((h) => {
        const val = String(r[h] ?? "").replace(/"/g, '""');
        return '"' + val + '"';
      }).join(",");
      csvLines.push(line);
    });
    const bom = "﻿";
    const blob = new Blob([bom + csvLines.join("
")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function exportCurrentSectionCsv() {
    if (SEARCH_SECTIONS.includes(currentSection)) {
      downloadCsv("legends_" + currentSection + ".csv", filterSearchSection(state[currentSection] || []));
    }
  }

  function exportAllDataCsv() {
    downloadCsv("legends_students.csv", state.students);
    downloadCsv("legends_fees.csv", state.fees);
  }

  function downloadBackupJson() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "legends_backup_2026.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function restoreBackupJson(event) {
    const file = event?.target?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (e) {
      try {
        const parsed = JSON.parse(String(e.target.result || "{}"));
        if (parsed && typeof parsed === "object") {
          state = {
            students: Array.isArray(parsed.students) ? parsed.students : state.students,
            teachers: Array.isArray(parsed.teachers) ? parsed.teachers : state.teachers,
            attendance: Array.isArray(parsed.attendance) ? parsed.attendance : state.attendance,
            exams: Array.isArray(parsed.exams) ? parsed.exams : state.exams,
            fees: Array.isArray(parsed.fees) ? parsed.fees : state.fees,
            expenses: Array.isArray(parsed.expenses) ? parsed.expenses : state.expenses,
            certificates: Array.isArray(parsed.certificates) ? parsed.certificates : state.certificates
          };
          saveState();
          renderAllSections();
          alert("تمت استعادة النسخة الاحتياطية بنجاح.");
        }
      } catch (_) {
        alert("ملف النسخة الاحتياطية غير صالح.");
      }
    };
    reader.readAsText(file);
  }

  async function fetchSupabaseTable(baseUrl, anonKey, tableName) {
    const cleanUrl = String(baseUrl || "").replace(/\/+$/, "");
    const endpoint = cleanUrl + "/rest/v1/" + encodeURIComponent(tableName) + "?select=*";
    const resp = await fetch(endpoint, {
      method: "GET",
      headers: {
        apikey: anonKey,
        Authorization: "Bearer " + anonKey,
        Accept: "application/json"
      }
    });
    if (!resp.ok) throw new Error("HTTP " + resp.status);
    const json = await resp.json();
    return Array.isArray(json) ? json : [];
  }

  async function connectAndLoadSupabase() {
    const url = document.getElementById("supabaseUrlInput")?.value.trim() || "";
    const key = document.getElementById("supabaseAnonKeyInput")?.value.trim() || "";
    if (!url || !key) {
      alert("يرجى إدخال Supabase Project URL و Supabase Anon Key.");
      return;
    }
    try {
      localStorage.setItem(STORAGE_URL_KEY, url);
      localStorage.setItem(STORAGE_ANON_KEY, key);

      const students = await fetchSupabaseTable(url, key, "students").catch(() => []);
      const payments = await fetchSupabaseTable(url, key, "student_payments").catch(() => []);

      if (students.length > 0) {
        state.students = students.map((s, idx) => ({
          id: s.id || idx + 1,
          name: s.full_name || s.name || "",
          parent: s.guardian_name || s.parent || "",
          phone: s.phone || s.guardian_phone || "",
          stage: s.stage || "",
          grade: s.grade || s.class_name || ""
        }));
      }

      if (payments.length > 0) {
        state.fees = payments.map((p, idx) => ({
          id: p.id || idx + 1,
          name: p.student_name || p.name || "",
          phone: p.phone || "",
          stage: p.stage || "",
          grade: p.grade || "",
          receipt: p.receipt_no || String(idx + 1).padStart(3, "0"),
          amount: Number(p.amount) || 0,
          note: p.note || p.notes || ""
        }));
      }

      isLiveSupabase = true;
      saveState();
      updateBadges();
      renderAllSections();
      alert("تم الاتصال بـ Supabase وتحديث البيانات بنجاح.");
    } catch (_) {
      alert("تعذر جلب البيانات من Supabase. تحقق من الرابط والمفتاح والصلاحيات.");
    }
  }

  function useDemoDataset() {
    isLiveSupabase = false;
    state = cloneState(INITIAL_STATE);
    saveState();
    updateBadges();
    renderAllSections();
  }

  function bindForms() {
    document.getElementById("loginForm")?.addEventListener("submit", function (e) {
      e.preventDefault();
      currentRole = document.getElementById("roleSelect")?.value || "admin";
      updateBadges();
      showAppView(true);
    });

    document.getElementById("addStudentForm")?.addEventListener("submit", function (e) {
      e.preventDefault();
      const name = document.getElementById("stuName")?.value.trim() || "";
      const parent = document.getElementById("stuParent")?.value.trim() || "";
      const phone = document.getElementById("stuPhone")?.value.trim() || "";
      const stage = document.getElementById("stuStage")?.value || "ابتدائي";
      const grade = document.getElementById("stuGrade")?.value.trim() || "";
      if (!name || !phone || !grade) return;
      const nextId = (state.students[state.students.length - 1]?.id || 0) + 1;
      state.students.push({ id: nextId, name, parent, phone, stage, grade });
      saveState();
      renderStudents();
      e.target.reset();
    });

    document.getElementById("addTeacherForm")?.addEventListener("submit", function (e) {
      e.preventDefault();
      const name = document.getElementById("tchName")?.value.trim() || "";
      const role = document.getElementById("tchRole")?.value.trim() || "";
      const phone = document.getElementById("tchPhone")?.value.trim() || "";
      const stage = document.getElementById("tchStage")?.value.trim() || "";
      if (!name || !role || !phone) return;
      const nextId = (state.teachers[state.teachers.length - 1]?.id || 0) + 1;
      state.teachers.push({ id: nextId, name, role, phone, stage });
      saveState();
      renderTeachers();
      e.target.reset();
    });

    document.getElementById("addAttendanceForm")?.addEventListener("submit", function (e) {
      e.preventDefault();
      const name = document.getElementById("attName")?.value.trim() || "";
      const phone = document.getElementById("attPhone")?.value.trim() || "";
      const stage = document.getElementById("attStage")?.value || "ابتدائي";
      const grade = document.getElementById("attGrade")?.value.trim() || "";
      const status = document.getElementById("attStatus")?.value || "حاضر";
      const date = document.getElementById("attDate")?.value || "2026-12-06";
      if (!name || !phone || !grade) return;
      const nextId = (state.attendance[state.attendance.length - 1]?.id || 0) + 1;
      state.attendance.push({ id: nextId, name, phone, stage, grade, status, date });
      saveState();
      applyCurrentSectionSearch();
      e.target.reset();
    });

    document.getElementById("addExamForm")?.addEventListener("submit", function (e) {
      e.preventDefault();
      const name = document.getElementById("exmName")?.value.trim() || "";
      const phone = document.getElementById("exmPhone")?.value.trim() || "";
      const stage = document.getElementById("exmStage")?.value || "ابتدائي";
      const grade = document.getElementById("exmGrade")?.value.trim() || "";
      const subject = document.getElementById("exmSubject")?.value.trim() || "";
      const score = document.getElementById("exmScore")?.value.trim() || "";
      if (!name || !phone || !grade || !subject) return;
      const nextId = (state.exams[state.exams.length - 1]?.id || 0) + 1;
      state.exams.push({ id: nextId, name, phone, stage, grade, subject, score });
      saveState();
      applyCurrentSectionSearch();
      e.target.reset();
    });

    document.getElementById("addFeeForm")?.addEventListener("submit", function (e) {
      e.preventDefault();
      const name = document.getElementById("feeName")?.value.trim() || "";
      const phone = document.getElementById("feePhone")?.value.trim() || "";
      const stage = document.getElementById("feeStage")?.value || "ابتدائي";
      const grade = document.getElementById("feeGrade")?.value.trim() || "";
      const receipt = document.getElementById("feeReceipt")?.value.trim() || nextReceiptNumber();
      const amount = Number(document.getElementById("feeAmount")?.value || 0);
      const note = document.getElementById("feeNote")?.value.trim() || "";
      if (!name || !phone || !grade || !amount) return;
      const nextId = (state.fees[state.fees.length - 1]?.id || 0) + 1;
      state.fees.push({ id: nextId, name, phone, stage, grade, receipt, amount, note });
      saveState();
      applyCurrentSectionSearch();
      e.target.reset();
    });

    document.getElementById("addExpenseForm")?.addEventListener("submit", function (e) {
      e.preventDefault();
      const title = document.getElementById("expTitle")?.value.trim() || "";
      const amount = Number(document.getElementById("expAmount")?.value || 0);
      const date = document.getElementById("expDate")?.value || "2026-12-06";
      const note = document.getElementById("expNote")?.value.trim() || "";
      if (!title || !amount) return;
      const nextId = (state.expenses[state.expenses.length - 1]?.id || 0) + 1;
      state.expenses.push({ id: nextId, title, amount, date, note });
      saveState();
      renderExpenses();
      e.target.reset();
    });

    document.getElementById("addCertForm")?.addEventListener("submit", function (e) {
      e.preventDefault();
      const name = document.getElementById("crtName")?.value.trim() || "";
      const phone = document.getElementById("crtPhone")?.value.trim() || "";
      const stage = document.getElementById("crtStage")?.value || "ابتدائي";
      const grade = document.getElementById("crtGrade")?.value.trim() || "";
      const certType = document.getElementById("crtType")?.value.trim() || "";
      const certState = document.getElementById("crtState")?.value || "جاهزة";
      if (!name || !phone || !grade || !certType) return;
      const nextId = (state.certificates[state.certificates.length - 1]?.id || 0) + 1;
      state.certificates.push({ id: nextId, name, phone, stage, grade, certType, state: certState });
      saveState();
      applyCurrentSectionSearch();
      e.target.reset();
    });

    ["searchName", "searchPhone", "searchGrade"].forEach((id) => {
      document.getElementById(id)?.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          applyCurrentSectionSearch();
        }
      });
    });

    document.getElementById("searchStage")?.addEventListener("change", function () {
      applyCurrentSectionSearch();
    });
  }

  function restoreCredentials() {
    const u = document.getElementById("supabaseUrlInput");
    const k = document.getElementById("supabaseAnonKeyInput");
    const savedUrl = localStorage.getItem(STORAGE_URL_KEY);
    const savedKey = localStorage.getItem(STORAGE_ANON_KEY);
    if (u && savedUrl) u.value = savedUrl;
    if (k && savedKey) k.value = savedKey;
  }

  window.switchLanguage = switchLanguage;
  window.openSection = openSection;
  window.applyCurrentSectionSearch = applyCurrentSectionSearch;
  window.resetCurrentSectionSearch = resetCurrentSectionSearch;
  window.exportCurrentSectionCsv = exportCurrentSectionCsv;
  window.exportAllDataCsv = exportAllDataCsv;
  window.downloadBackupJson = downloadBackupJson;
  window.restoreBackupJson = restoreBackupJson;
  window.connectAndLoadSupabase = connectAndLoadSupabase;
  window.useDemoDataset = useDemoDataset;
  window.logoutSystem = logoutSystem;

  document.addEventListener("DOMContentLoaded", function () {
    restoreCredentials();
    bindForms();
    switchLanguage("ar");
    showAppView(false);
  });
})();
