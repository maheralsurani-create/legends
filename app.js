// ============================================================================
// Legends School Management System — Safe Application + Supabase Connector (app.js)
// Works safely out-of-the-box with demo data AND supports live Supabase REST queries.
// ============================================================================

(function () {
  "use strict";

  const STORAGE_KEY_URL = "legends_supabase_url";
  const STORAGE_KEY_ANON = "legends_supabase_anon";

  const DEMO_DATA = {
    attendance: [
      { id: 1, name: "لينا ماهر أحمد", phone: "07503358710", stage: "ابتدائي", grade: "الأول", status: "حاضر", date: "2026-12-05" },
      { id: 2, name: "آلان كارزان محمد", phone: "07701122334", stage: "روضة", grade: "تمهيدي", status: "غائب", date: "2026-12-05" },
      { id: 3, name: "سارا دلير علي", phone: "07809988776", stage: "متوسط", grade: "الأول متوسط", status: "حاضر", date: "2026-12-05" }
    ],
    exams: [
      { id: 1, name: "لينا ماهر أحمد", phone: "07503358710", stage: "ابتدائي", grade: "الأول", subject: "الرياضيات", score: "95 / 100" },
      { id: 2, name: "آلان كارزان محمد", phone: "07701122334", stage: "روضة", grade: "تمهيدي", subject: "النشاط", score: "ممتاز" },
      { id: 3, name: "سارا دلير علي", phone: "07809988776", stage: "متوسط", grade: "الأول متوسط", subject: "العلوم", score: "88 / 100" }
    ],
    fees: [
      { id: 1, name: "لينا ماهر أحمد", phone: "07503358710", stage: "ابتدائي", grade: "الأول", receipt: "001", amount: "200000", note: "قسط أول" },
      { id: 2, name: "آلان كارزان محمد", phone: "07701122334", stage: "روضة", grade: "تمهيدي", receipt: "002", amount: "150000", note: "دفعة تسجيل" },
      { id: 3, name: "سارا دلير علي", phone: "07809988776", stage: "متوسط", grade: "الأول متوسط", receipt: "003", amount: "250000", note: "قسط ثاني" }
    ],
    certificates: [
      { id: 1, name: "لينا ماهر أحمد", phone: "07503358710", stage: "ابتدائي", grade: "الأول", certType: "شهادة تفوق", state: "جاهزة" },
      { id: 2, name: "آلان كارزان محمد", phone: "07701122334", stage: "روضة", grade: "تمهيدي", certType: "شهادة تخرج روضة", state: "قيد الطباعة" },
      { id: 3, name: "سارا دلير علي", phone: "07809988776", stage: "متوسط", grade: "الأول متوسط", certType: "شهادة تأييد", state: "مسلمة" }
    ]
  };

  let activeDataset = {
    attendance: DEMO_DATA.attendance.slice(),
    exams: DEMO_DATA.exams.slice(),
    fees: DEMO_DATA.fees.slice(),
    certificates: DEMO_DATA.certificates.slice()
  };

  let isLiveSupabaseMode = false;
  let currentLang = "ar";
  let currentSection = "attendance";
  let isLoggedIn = false;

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

  function updateModeBadge() {
    const dict = getDict();
    setTextById("dbStatusBadge", isLiveSupabaseMode ? dict.modeLive : dict.modeDemo);
  }

  function updateLanguageButtons(lang) {
    const buttons = document.querySelectorAll(".lang-btn");
    buttons.forEach((btn) => {
      const btnLang = btn.getAttribute("data-lang");
      if (btnLang === lang) {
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
    setTextById("loginSubmitBtn", dict.loginSubmitBtn);
    setHtmlById("loginHint", dict.loginHint);

    setTextById("sidebarRoleLabel", dict.sidebarRoleLabel);
    setTextById("navAttendance", dict.navAttendance);
    setTextById("navExams", dict.navExams);
    setTextById("navFees", dict.navFees);
    setTextById("navCertificates", dict.navCertificates);
    setTextById("logoutBtn", dict.logoutBtn);
    setTextById("activeLangBadge", dict.langBadge);
    updateModeBadge();

    setTextById("dbConfigTitle", dict.dbConfigTitle);
    setTextById("toggleDbConfigBtn", dict.toggleDbConfigBtn);
    setTextById("lblSupabaseUrl", dict.lblSupabaseUrl);
    setTextById("lblSupabaseKey", dict.lblSupabaseKey);
    setTextById("btnConnectSupabase", dict.btnConnectSupabase);
    setTextById("btnUseDemoData", dict.btnUseDemoData);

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

    setTextById("panelAttendanceTitle", dict.panelAttendanceTitle);
    setTextById("panelExamsTitle", dict.panelExamsTitle);
    setTextById("panelFeesTitle", dict.panelFeesTitle);
    setTextById("panelCertsTitle", dict.panelCertsTitle);

    const sectionTitleMap = {
      attendance: dict.navAttendance,
      exams: dict.navExams,
      fees: dict.navFees,
      certificates: dict.navCertificates
    };
    setTextById("activeSectionTitle", sectionTitleMap[currentSection] || dict.navAttendance);

    updateLanguageButtons(lang);
    applyCurrentSectionSearch();
  }

  function renderRows(section, rows) {
    const tbodyIdMap = {
      attendance: "attendanceTableBody",
      exams: "examsTableBody",
      fees: "feesTableBody",
      certificates: "certificatesTableBody"
    };
    const tbody = document.getElementById(tbodyIdMap[section]);
    if (!tbody) return;

    const dict = getDict();
    tbody.innerHTML = "";

    if (!Array.isArray(rows) || rows.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 8;
      td.className = "empty-cell";
      td.textContent = dict.noResultsText;
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    rows.forEach((item) => {
      const tr = document.createElement("tr");
      let cells = [];

      if (section === "attendance") {
        cells = [item.id, item.name, item.phone, item.stage, item.grade, item.status, item.date];
      } else if (section === "exams") {
        cells = [item.id, item.name, item.phone, item.stage, item.grade, item.subject, item.score];
      } else if (section === "fees") {
        cells = [item.id, item.name, item.phone, item.stage, item.grade, item.receipt, item.amount, item.note];
      } else if (section === "certificates") {
        cells = [item.id, item.name, item.phone, item.stage, item.grade, item.certType, item.state];
      }

      cells.forEach((val) => {
        const td = document.createElement("td");
        td.textContent = val !== undefined && val !== null ? String(val) : "";
        tr.appendChild(td);
      });

      tbody.appendChild(tr);
    });
  }

  function applyCurrentSectionSearch() {
    const sourceRows = activeDataset[currentSection] || [];
    const nameInput = document.getElementById("searchName");
    const phoneInput = document.getElementById("searchPhone");
    const stageSelect = document.getElementById("searchStage");
    const gradeInput = document.getElementById("searchGrade");

    const qName = normalizeText(nameInput ? nameInput.value : "");
    const qPhone = normalizeText(phoneInput ? phoneInput.value : "");
    const qStage = normalizeText(stageSelect ? stageSelect.value : "");
    const qGrade = normalizeText(gradeInput ? gradeInput.value : "");

    const filtered = sourceRows.filter((row) => {
      const rowName = normalizeText(row.name);
      const rowPhone = normalizeText(row.phone);
      const rowStage = normalizeText(row.stage);
      const rowGrade = normalizeText(row.grade);

      if (qName && !rowName.includes(qName)) return false;
      if (qPhone && !rowPhone.includes(qPhone)) return false;
      if (qStage && !rowStage.includes(qStage)) return false;
      if (qGrade && !rowGrade.includes(qGrade)) return false;
      return true;
    });

    renderRows(currentSection, filtered);
  }

  function resetCurrentSectionSearch() {
    const nameInput = document.getElementById("searchName");
    const phoneInput = document.getElementById("searchPhone");
    const stageSelect = document.getElementById("searchStage");
    const gradeInput = document.getElementById("searchGrade");

    if (nameInput) nameInput.value = "";
    if (phoneInput) phoneInput.value = "";
    if (stageSelect) stageSelect.value = "";
    if (gradeInput) gradeInput.value = "";

    renderRows(currentSection, activeDataset[currentSection] || []);
  }

  function openSection(sectionKey) {
    currentSection = sectionKey;

    const panels = document.querySelectorAll(".section-panel");
    panels.forEach((panel) => {
      if (panel.id === "sec-" + sectionKey) {
        panel.classList.remove("hidden");
      } else {
        panel.classList.add("hidden");
      }
    });

    const navItems = document.querySelectorAll(".nav-item");
    navItems.forEach((item) => {
      if (item.getAttribute("data-section") === sectionKey) {
        item.classList.add("active");
      } else {
        item.classList.remove("active");
      }
    });

    const dict = getDict();
    const sectionTitleMap = {
      attendance: dict.navAttendance,
      exams: dict.navExams,
      fees: dict.navFees,
      certificates: dict.navCertificates
    };
    setTextById("activeSectionTitle", sectionTitleMap[sectionKey] || dict.navAttendance);
    applyCurrentSectionSearch();
  }

  function showAppView(loggedIn) {
    isLoggedIn = Boolean(loggedIn);
    const loginView = document.getElementById("loginView");
    const appView = document.getElementById("appView");

    if (isLoggedIn) {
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

  function toggleDbConfigPanel() {
    const panel = document.getElementById("dbConfigPanel");
    if (!panel) return;
    panel.classList.toggle("hidden");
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
    if (!resp.ok) {
      throw new Error("HTTP " + resp.status + " from " + tableName);
    }
    const data = await resp.json();
    return Array.isArray(data) ? data : [];
  }

  async function connectAndLoadSupabase() {
    const urlInput = document.getElementById("supabaseUrlInput");
    const keyInput = document.getElementById("supabaseAnonKeyInput");
    const supabaseUrl = urlInput ? urlInput.value.trim() : "";
    const anonKey = keyInput ? keyInput.value.trim() : "";

    if (!supabaseUrl || !anonKey) {
      alert("يرجى إدخال Supabase Project URL و Supabase Anon Key أولاً.");
      return;
    }

    try {
      localStorage.setItem(STORAGE_KEY_URL, supabaseUrl);
      localStorage.setItem(STORAGE_KEY_ANON, anonKey);

      const students = await fetchSupabaseTable(supabaseUrl, anonKey, "students").catch(() => []);
      const payments = await fetchSupabaseTable(supabaseUrl, anonKey, "student_payments").catch(() => []);

      if (students.length > 0) {
        activeDataset.attendance = students.map((s, idx) => ({
          id: s.id || idx + 1,
          name: s.full_name || s.name || "",
          phone: s.phone || s.guardian_phone || "",
          stage: s.stage || "",
          grade: s.grade || s.class_name || "",
          status: s.attendance_status || "حاضر",
          date: s.updated_at ? String(s.updated_at).slice(0, 10) : "2026-12-05"
        }));

        activeDataset.exams = students.map((s, idx) => ({
          id: s.id || idx + 1,
          name: s.full_name || s.name || "",
          phone: s.phone || s.guardian_phone || "",
          stage: s.stage || "",
          grade: s.grade || s.class_name || "",
          subject: s.subject || "المعدل العام",
          score: s.grade_score || s.score || "-"
        }));

        activeDataset.certificates = students.map((s, idx) => ({
          id: s.id || idx + 1,
          name: s.full_name || s.name || "",
          phone: s.phone || s.guardian_phone || "",
          stage: s.stage || "",
          grade: s.grade || s.class_name || "",
          certType: s.certificate_type || "شهادة مدرسية",
          state: s.certificate_status || "جاهزة"
        }));
      }

      if (payments.length > 0) {
        activeDataset.fees = payments.map((p, idx) => ({
          id: p.id || idx + 1,
          name: p.student_name || p.name || "",
          phone: p.phone || "",
          stage: p.stage || "",
          grade: p.grade || "",
          receipt: p.receipt_no || p.receipt || String(idx + 1).padStart(3, "0"),
          amount: p.amount || 0,
          note: p.note || p.notes || ""
        }));
      }

      isLiveSupabaseMode = true;
      updateModeBadge();
      applyCurrentSectionSearch();
      alert("تم الاتصال بـ Supabase وتحديث البيانات بنجاح.");
    } catch (err) {
      console.warn("Supabase connection error:", err);
      alert("تعذر جلب البيانات من Supabase. تأكد من الرابط والمفتاح وصلاحيات الجداول.");
    }
  }

  function useDemoDataset() {
    isLiveSupabaseMode = false;
    activeDataset = {
      attendance: DEMO_DATA.attendance.slice(),
      exams: DEMO_DATA.exams.slice(),
      fees: DEMO_DATA.fees.slice(),
      certificates: DEMO_DATA.certificates.slice()
    };
    updateModeBadge();
    applyCurrentSectionSearch();
  }

  function restoreSavedCredentials() {
    const savedUrl = localStorage.getItem(STORAGE_KEY_URL);
    const savedAnon = localStorage.getItem(STORAGE_KEY_ANON);
    const urlInput = document.getElementById("supabaseUrlInput");
    const keyInput = document.getElementById("supabaseAnonKeyInput");
    if (savedUrl && urlInput) urlInput.value = savedUrl;
    if (savedAnon && keyInput) keyInput.value = savedAnon;
  }

  function bindEvents() {
    const loginForm = document.getElementById("loginForm");
    if (loginForm) {
      loginForm.addEventListener("submit", function (e) {
        e.preventDefault();
        showAppView(true);
      });
    }

    ["searchName", "searchPhone", "searchGrade"].forEach((id) => {
      const input = document.getElementById(id);
      if (input) {
        input.addEventListener("keydown", function (e) {
          if (e.key === "Enter") {
            e.preventDefault();
            applyCurrentSectionSearch();
          }
        });
      }
    });

    const stageSelect = document.getElementById("searchStage");
    if (stageSelect) {
      stageSelect.addEventListener("change", function () {
        applyCurrentSectionSearch();
      });
    }
  }

  window.switchLanguage = switchLanguage;
  window.openSection = openSection;
  window.applyCurrentSectionSearch = applyCurrentSectionSearch;
  window.resetCurrentSectionSearch = resetCurrentSectionSearch;
  window.logoutSystem = logoutSystem;
  window.toggleDbConfigPanel = toggleDbConfigPanel;
  window.connectAndLoadSupabase = connectAndLoadSupabase;
  window.useDemoDataset = useDemoDataset;

  document.addEventListener("DOMContentLoaded", function () {
    restoreSavedCredentials();
    bindEvents();
    switchLanguage("ar");
    showAppView(false);
  });
})();
