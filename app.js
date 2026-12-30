/* =========================================================
   補習記錄 — 核心邏輯（純 JS，無依賴）
   資料全部存喺呢部機嘅 localStorage，唔會上傳。
   ========================================================= */

const STORAGE_KEY = "tutordata.v1";

/* ---------- 你舊 Notes 嘅原文（做初始示範數據） ---------- */
const SEED_TEXT = [
  `阿濤 (F6) 中 Maths&M1 兆康 220/hour
22/11 Paper 2 Level Set 1
30/11 M1 DSE2024
1/12 M1 DSE2024
8/12 M1 DSE2023
15/12 Paper 2 Level Set 1
29/12 Paper 2 Level Set 2`,
  `Daniel(F4) 英 Maths&M1 何文田 220/hour
15/11 T4 點的轉換, T6 函數及圖像
24/11 T7 續多項式, C4 微積分
3/12 線上功課 Day168 變分, 線上功課 Day137 三角學(I), C5 微分的應用
10/12 WoDerPaper`,
  `Jack(F6) 中 Maths 屯門 250/hour
16/11 Paper 2 Level Set 1
23/11 Year Mock 24 Set2
30/11 Paper 2 Level Set 1
7/12 School Exam
14/12 Paper 2 Level Set 1
21/12 Paper 2 Level Set 2
28/12 DSE 2026`,
  `Griffin(F5) 中 Maths 屯門 250/hour
28/11 run all topic
8/12 WoDerPaper
14/12 WoDerPaper
22/12 WoDerPaper(log&trigo)
28/12 初中課題`,
  `Adrian(F6) 英 Maths&M1 九龍塘 250/hour
29/10 線上功課 Day125 3D三角學, T12 三角學 (I), T17 三角學 (II)
31/10 all topic
4/11 Paper 2 Level Set 1
7/11 Paper 2 Level Set 2
11/11 Paper 2 Level Set 3
14/11 Year Mock 24 Set2
18/11 M1 DSE2024
21/11 Paper 2 Level Set 4
25/11 M1 DSE2024
28/11 Paper 2 Level Set 5
2/12 Paper 2 Level Set 5
5/12 Year Mock 24 Set1
9/12 M1 DSE2023
12/12 M1 DSE2022
18/12 Paper 2 Level Set 6
19/12 Year Mock 23 Set1
23/12 Year Mock 23 Set1`,
  `Yara(F4) 中 Maths 西營盤 220/hour
18/10 T1 因式分解
19/10 T5 一元二次方程
21/10 功課 (一元二次方程)
25/10 線上功課 Day134
27/10 Wo quiz
2/11 Review UT
6/11 功課 (直線方程)
8/11 功課 (直線方程)
10/11 功課 (直線方程)
17/11 功課 (函數)
20/11 功課 (函數)
29/11 功課 (函數圖像)
2/12 功課 (函數圖像)
16/12 功課 (函數圖像)
20/12 功課 (直線方程)`,
].join("\n\n");

/* ==================== 工具 ==================== */

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}

function pad(n) { return String(n).padStart(2, "0"); }

function isoDate(dt) {
  return dt.getFullYear() + "-" + pad(dt.getMonth() + 1) + "-" + pad(dt.getDate());
}

function todayISO() { return isoDate(new Date()); }

/* DD/MM -> 最近嗰個「唔遲過今日」嘅日期（自動補年份） */
function dateFromDM(d, m) {
  var now = new Date();
  var y = now.getFullYear();
  var dt = new Date(y, m - 1, d);
  if (dt.getTime() > now.getTime()) dt = new Date(y - 1, m - 1, d);
  return isoDate(dt);
}

function fmtDate(iso) {
  if (!iso) return "";
  var p = iso.split("-");
  return p[2] + "/" + p[1] + "/" + p[0];
}

function isOverdue(due) {
  return !!due && due < todayISO();
}

/* ==================== 舊 Notes 解析器 ====================
   格式：第一行標題「名(F6) 中 Maths&M1 屯門 250/hour」
   之後每堂一行「DD/MM 內容」；一行入面用逗號隔開嘅嘢會拆做多個項目。 */
function parseNotes(text) {
  var students = [], lessons = [];
  var blocks = String(text).replace(/\r/g, "").split(/\n\s*\n+/);
  blocks.forEach(function (block) {
    var lines = block.split("\n").map(function (l) { return l.trim(); }).filter(Boolean);
    if (!lines.length) return;
    var tm = lines[0].match(/^(.+?)\s*\(\s*(F\d)\s*\)\s*(中|英)\s*(Maths(?:&M1)?)\s*(.+?)\s+(\d+)\s*\/\s*hour\s*$/i);
    if (!tm) { console.warn("認唔到標題：", lines[0]); return; }
    var student = {
      id: uid(),
      name: tm[1].trim(),
      form: tm[2].toUpperCase(),
      paper: tm[3] === "中" ? "中文卷" : "英文卷",
      subject: tm[4],
      location: tm[5].trim(),
      rate: parseInt(tm[6], 10),
    };
    students.push(student);
    lines.slice(1).forEach(function (line) {
      var lm = line.match(/^(\d{1,2})\s*\/\s*(\d{1,2})\s+(.+)$/);
      if (!lm) { console.warn("認唔到行：", line); return; }
      var items = lm[3].split(/[，,]\s*/).map(function (s) { return s.trim(); }).filter(Boolean);
      lessons.push({
        id: uid(),
        studentId: student.id,
        date: dateFromDM(parseInt(lm[1], 10), parseInt(lm[2], 10)),
        items: items,
      });
    });
  });
  return { students: students, lessons: lessons, prints: [] };
}

/* ==================== 儲存 ==================== */

function loadData() {
  try {
    var raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      var d = JSON.parse(raw);
      if (d && Array.isArray(d.students)) return d;
    }
  } catch (e) { console.warn(e); }
  var seeded = parseNotes(SEED_TEXT);
  seeded._freshSeed = true;
  saveData(seeded);
  return seeded;
}

/* 偵測「純示範數據」：同種子一模一樣（6 學生、54 堂、冇待印）。
   用嚟保護雲端資料：本地一旦係示範數據，就唔准覆蓋雲端。 */
function looksLikeSeed(d) {
  if (!d) return false;
  if ((d.prints || []).length !== 0) return false;
  if (!Array.isArray(d.students) || d.students.length !== 6) return false;
  if (!Array.isArray(d.lessons) || d.lessons.length !== 54) return false;
  var names = d.students.map(function (s) { return s.name; }).sort().join(",");
  return names === "Adrian,Daniel,Griffin,Jack,Yara,阿濤";
}

/* 本地數據係咪「未經用戶編輯」：
   - 新種子（_freshSeed === true）
   - 或者舊版本生成、冇編輯記錄（_freshSeed 唔存在）但內容同種子一模一樣 */
function isFreshData() {
  if (DB._freshSeed === true) return true;
  if (DB._freshSeed !== false && looksLikeSeed(DB)) return true;
  return false;
}

function saveData(d, userEdit) {
  var target = d || DB;
  if (userEdit) target._freshSeed = false;
  target.savedAt = Date.now();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(target));
  } catch (e) { console.warn(e); }
  schedulePush();
}

var DB = null;
if (typeof localStorage !== "undefined") {
  DB = loadData();
} else {
  DB = { students: [], lessons: [], prints: [] };
}

/* ==================== GitHub 雲端同步 ==================== */

var SYNC_KEY = "tutordata.sync";

function getSyncCfg() {
  try {
    var raw = localStorage.getItem(SYNC_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) { return {}; }
}

function saveSyncCfg(cfg) {
  try {
    localStorage.setItem(SYNC_KEY, JSON.stringify(cfg || {}));
  } catch (e) { console.warn(e); }
}

function syncEnabled() {
  var cfg = getSyncCfg();
  return !!(cfg.owner && cfg.repo && cfg.token);
}

/* Unicode 安全嘅 base64 */
function b64encode(str) {
  var bytes = new TextEncoder().encode(str);
  var bin = "";
  for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function b64decode(b64) {
  var bin = atob(b64);
  var bytes = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function apiUrl(cfg, path) {
  return "https://api.github.com/repos/" + encodeURIComponent(cfg.owner) + "/" + encodeURIComponent(cfg.repo) + path;
}

function authHeaders(cfg) {
  return {
    Authorization: "Bearer " + cfg.token,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

function fmtTime(ts) {
  var d = new Date(ts);
  return pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
}

function setSyncStatus(msg, ok) {
  var el = typeof document !== "undefined" ? document.getElementById("sync-status") : null;
  if (el) {
    el.textContent = msg;
    el.className = "sync-status" + (ok === true ? " ok" : ok === false ? " bad" : "");
  }
  var cfg = getSyncCfg();
  if (ok === false) cfg.lastError = msg;
  else delete cfg.lastError;
  saveSyncCfg(cfg);
}

function statusText(cfg) {
  if (cfg.lastError) return cfg.lastError;
  if (cfg.lastSyncAt) return "✅ 上次同步 " + fmtTime(cfg.lastSyncAt);
  return syncEnabled() ? "設定好咗，開 app 會自動同步（或撳「立即同步」）" : "未設定";
}

var pushing = false;
var pushTimer = null;

function schedulePush() {
  if (!syncEnabled()) return;
  /* 保護：本地只係示範／種子數據嗰陣，唔准自動推上雲端覆蓋真實資料 */
  if (isFreshData()) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(function () { syncPush(); }, 1500);
}

async function fetchRemote(cfg) {
  var res = await fetch(apiUrl(cfg, "/contents/data.json"), { headers: authHeaders(cfg) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("讀取失敗 (" + res.status + ")");
  var j = await res.json();
  cfg.lastSha = j.sha;
  var data = JSON.parse(b64decode(j.content));
  if (!data || !Array.isArray(data.students)) throw new Error("雲端資料格式唔啱");
  return data;
}

async function syncPull() {
  var cfg = getSyncCfg();
  if (!syncEnabled()) {
    setSyncStatus("未設定同步（喺設定頁填 GitHub 資料）", null);
    return;
  }
  try {
    var remote = await fetchRemote(cfg);
    if (remote) {
      var remoteAt = remote.savedAt || 0;
      var localAt = DB.savedAt || 0;
      /* 本地係種子／示範數據（例如刪咗主畫面捷徑令 iOS 清咗本地資料），
         一定以雲端為準，攞返真實資料 */
      if (isFreshData() || remoteAt > localAt) {
        DB = remote;
        DB._freshSeed = false;
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(DB)); } catch (e) {}
        if (typeof document !== "undefined") render();
      }
    }
    cfg.lastSyncAt = Date.now();
    saveSyncCfg(cfg);
    setSyncStatus("✅ 已同步 " + fmtTime(cfg.lastSyncAt), true);
    if (!remote && !isFreshData()) {
      await syncPush();
    } else if (remote && !isFreshData() && (remote.savedAt || 0) <= (DB.savedAt || 0)) {
      await syncPush();
    }
  } catch (e) {
    setSyncStatus("❌ " + e.message + "（本機資料冇影響）", false);
  }
}

async function syncPush() {
  if (pushing) return;
  var cfg = getSyncCfg();
  if (!syncEnabled()) return;
  pushing = true;
  setSyncStatus("同步緊…", null);
  try {
    var payload = {
      message: "update " + todayISO(),
      content: b64encode(JSON.stringify(DB)),
    };
    if (cfg.lastSha) payload.sha = cfg.lastSha;
    var res = await fetch(apiUrl(cfg, "/contents/data.json"), {
      method: "PUT",
      headers: Object.assign(authHeaders(cfg), { "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    });
    if (res.status === 409) {
      /* 雲端俾另一部機改咗：攞最新 → 合併（同 id 以雲端為準）→ 再推 */
      var remote = await fetchRemote(cfg);
      if (remote) {
        mergeData(remote);
        payload = { message: "merge " + todayISO(), content: b64encode(JSON.stringify(DB)), sha: cfg.lastSha };
        var res2 = await fetch(apiUrl(cfg, "/contents/data.json"), {
          method: "PUT",
          headers: Object.assign(authHeaders(cfg), { "Content-Type": "application/json" }),
          body: JSON.stringify(payload),
        });
        if (!res2.ok) throw new Error("推送失敗 (" + res2.status + ")");
        cfg.lastSha = (await res2.json()).content.sha;
      }
    } else if (!res.ok) {
      throw new Error("推送失敗 (" + res.status + ")");
    } else {
      cfg.lastSha = (await res.json()).content.sha;
    }
    cfg.lastSyncAt = Date.now();
    saveSyncCfg(cfg);
    setSyncStatus("✅ 已同步 " + fmtTime(cfg.lastSyncAt), true);
  } catch (e) {
    setSyncStatus("❌ " + e.message + "（資料已存本機，有網會再試）", false);
  } finally {
    pushing = false;
  }
}

function mergeData(remote) {
  var merged = {
    students: union(DB.students, remote.students),
    lessons: union(DB.lessons, remote.lessons),
    prints: union(DB.prints, remote.prints),
    savedAt: Date.now(),
    _freshSeed: false,
  };
  DB = merged;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(DB)); } catch (e) {}
}

function union(localList, remoteList) {
  var map = {};
  (localList || []).concat(remoteList || []).forEach(function (x) { map[x.id] = x; });
  return Object.keys(map).map(function (k) { return map[k]; });
}

function readSyncForm() {
  var cfg = getSyncCfg();
  ["owner", "repo", "token"].forEach(function (k) {
    var el = document.getElementById("sync-" + k);
    if (el) {
      var v = el.value.trim();
      if (v) cfg[k] = v; else delete cfg[k];
    }
  });
  saveSyncCfg(cfg);
}

async function testConnection() {
  readSyncForm();
  var cfg = getSyncCfg();
  if (!syncEnabled()) { setSyncStatus("❌ 填齊用戶名、repo 名同 token 先", false); return; }
  setSyncStatus("測試緊…", null);
  try {
    var res = await fetch(apiUrl(cfg, ""), { headers: authHeaders(cfg) });
    if (!res.ok) throw new Error("連唔到 repo (" + res.status + ")");
    setSyncStatus("✅ 連到！repo 存在，可以同步", true);
  } catch (e) {
    setSyncStatus("❌ " + e.message, false);
  }
}

function manualSync() {
  readSyncForm();
  syncPull();
}

/* ==================== 查詢幫手 ==================== */

function studentById(id) {
  return DB.students.find(function (s) { return s.id === id; });
}

function lessonsOf(sid) {
  return DB.lessons
    .filter(function (l) { return l.studentId === sid; })
    .sort(function (a, b) { return a.date < b.date ? 1 : -1; });
}

function printsOf(sid, status) {
  return DB.prints.filter(function (p) { return p.studentId === sid && p.status === status; });
}

function allPrints(status) {
  return DB.prints.filter(function (p) { return p.status === status; });
}

/* ==================== 頁面狀態 ==================== */

var state = { view: "students", studentId: null, printTab: "todo" };

function goTab(v) { state.view = v; state.studentId = null; render(); }
function goStudent(id) { state.view = "student"; state.studentId = id; render(); }
function goBack() { state.view = "students"; state.studentId = null; render(); }
function setPrintTab(t) { state.printTab = t; render(); }

/* ==================== 畫面 ==================== */

function render() {
  var app = document.getElementById("app");
  if (state.view === "students") app.innerHTML = viewStudents();
  else if (state.view === "student") app.innerHTML = viewStudent();
  else if (state.view === "lesson") app.innerHTML = viewLesson();
  else if (state.view === "prints") app.innerHTML = viewPrints();
  else if (state.view === "settings") app.innerHTML = viewSettings();
  renderTabbar();
  window.scrollTo(0, 0);
}

function renderTabbar() {
  var tb = document.getElementById("tabbar");
  var inStudents = state.view === "students" || state.view === "student" || state.view === "lesson";
  tb.innerHTML =
    '<button class="' + (inStudents ? "on" : "") + '" onclick="goTab(\'students\')">👨‍🎓 學生</button>' +
    '<button class="' + (state.view === "prints" ? "on" : "") + '" onclick="goTab(\'prints\')">🖨️ 待印</button>' +
    '<button class="' + (state.view === "settings" ? "on" : "") + '" onclick="goTab(\'settings\')">⚙️ 設定</button>';
}

/* ---------- 學生名單（首頁） ---------- */

function viewStudents() {
  var rows = DB.students.map(function (s) {
    var n = DB.lessons.filter(function (l) { return l.studentId === s.id; }).length;
    var todo = DB.prints.filter(function (p) { return p.studentId === s.id && p.status === "todo"; }).length;
    var badge = todo ? ' <span class="badge">' + todo + ' 待印</span>' : "";
    return (
      '<button class="card student-card" onclick="goStudent(\'' + s.id + '\')">' +
        '<div class="sc-name">' + esc(s.name) + ' <span class="sc-form">' + esc(s.form) + "</span></div>" +
        '<div class="sc-sub">' + esc(s.paper) + " · " + esc(s.subject) + " · " + esc(s.location) + "</div>" +
        '<div class="sc-meta">$' + esc(s.rate) + "/hr · " + n + " 堂" + badge + "</div>" +
      "</button>"
    );
  }).join("");
  return (
    '<header class="topbar"><h1>補習記錄</h1><button class="btn" onclick="showStudentForm()">＋學生</button></header>' +
    '<main class="page">' +
      (DB.students.length ? rows : '<p class="empty">未有學生。撳右上角「＋學生」加第一個。</p>') +
    "</main>"
  );
}

/* ---------- 學生詳情 ---------- */

function viewStudent() {
  var s = studentById(state.studentId);
  if (!s) { goBack(); return ""; }
  var lessons = lessonsOf(s.id);
  var todo = printsOf(s.id, "todo");

  var lessonHtml = lessons.map(function (l) {
    var items = l.items.length
      ? '<ul class="l-items">' + l.items.map(function (i) { return "<li>" + esc(i) + "</li>"; }).join("") + "</ul>"
      : '<div class="muted">（只記低咗要 print 嘅嘢）</div>';
    return (
      '<div class="card">' +
        '<div class="l-head"><span class="l-date">' + fmtDate(l.date) + '</span>' +
        '<button class="link-btn" onclick="delLesson(\'' + l.id + '\')">刪</button></div>' +
        items +
      "</div>"
    );
  }).join("");

  var todoHtml = todo.map(function (p) {
    return (
      '<div class="print-row">' +
        '<button class="tick" onclick="markPrinted(\'' + p.id + '\')" aria-label="print咗">✓</button>' +
        '<div class="pr-info">' +
          '<div class="pr-name">' + esc(p.name) + "</div>" +
          (p.due ? '<div class="pr-due' + (isOverdue(p.due) ? " overdue" : "") + '">期限 ' + fmtDate(p.due) + "</div>" : "") +
        "</div>" +
        '<button class="link-btn" onclick="delPrint(\'' + p.id + '\')">刪</button>' +
      "</div>"
    );
  }).join("");

  return (
    '<header class="topbar">' +
      '<button class="btn" onclick="goBack()">‹ 學生</button>' +
      '<h1>' + esc(s.name) + "</h1>" +
      '<button class="btn" onclick="showStudentForm(\'' + s.id + '\')">編輯</button>' +
    "</header>" +
    '<main class="page">' +
      '<div class="card info-card">' +
        "<div>" + esc(s.form) + " · " + esc(s.paper) + " · " + esc(s.subject) + "</div>" +
        "<div>" + esc(s.location) + " · $" + esc(s.rate) + "/hr</div>" +
      "</div>" +
      '<button class="btn primary big" onclick="showLessonForm()">＋ 記堂</button>' +
      (todo.length ? '<h2>待印（' + todo.length + "）</h2>" + todoHtml : "") +
      '<h2>堂紀錄（' + lessons.length + "）</h2>" +
      (lessons.length ? lessonHtml : '<p class="empty">未有堂紀錄。撳「＋記堂」。</p>') +
    "</main>"
  );
}

/* ---------- 記堂 ---------- */

function showLessonForm() {
  state.view = "lesson";
  render();
}

function viewLesson() {
  var s = studentById(state.studentId);
  if (!s) { goBack(); return ""; }
  return (
    '<header class="topbar"><button class="btn" onclick="goBack()">‹</button><h1>記堂 · ' + esc(s.name) + "</h1></header>" +
    '<main class="page">' +
      '<label>日期' +
        '<input type="date" id="lesson-date" value="' + todayISO() + '">' +
      "</label>" +
      "<h2>今堂教咗／做咗啲乜</h2>" +
      '<div id="done-rows">' +
        '<input type="text" data-kind="done" placeholder="例如：Paper 2 Level Set 1">' +
      "</div>" +
      '<button class="btn small" onclick="addRow(\'done\')">＋ 加多一行</button>' +
      "<h2>要 print 啲乜（會自動入待印清單）</h2>" +
      '<div id="print-rows"></div>' +
      '<button class="btn small" onclick="addRow(\'print\')">＋ 加多一件</button>' +
      '<button class="btn primary big" onclick="saveLesson()">儲存</button>' +
    "</main>"
  );
}

function addRow(kind) {
  var box = document.getElementById(kind === "done" ? "done-rows" : "print-rows");
  var input = document.createElement("input");
  input.type = "text";
  input.setAttribute("data-kind", kind);
  input.placeholder = kind === "done" ? "例如：M1 DSE2023" : "例如：2019 卷一 Q1-10";
  box.appendChild(input);
}

function saveLesson() {
  var s = studentById(state.studentId);
  var date = document.getElementById("lesson-date").value;
  if (!date) { alert("請揀日期"); return; }
  var items = [];
  var prints = [];
  document.querySelectorAll('input[data-kind="done"]').forEach(function (i) {
    var v = i.value.trim();
    if (v) items.push(v);
  });
  document.querySelectorAll('input[data-kind="print"]').forEach(function (i) {
    var v = i.value.trim();
    if (v) prints.push(v);
  });
  if (!items.length && !prints.length) { alert("起碼寫一樣嘢先儲存啦"); return; }
  DB.lessons.push({ id: uid(), studentId: s.id, date: date, items: items });
  prints.forEach(function (name) {
    DB.prints.push({ id: uid(), studentId: s.id, name: name, due: "", status: "todo", createdAt: Date.now() });
  });
  saveData(null, true);
  goStudent(s.id);
}

/* ---------- 待印清單 ---------- */

function viewPrints() {
  var tab = state.printTab === "done" ? "done" : "todo";
  var todo = allPrints("todo").sort(function (a, b) {
    return (a.due || "9999") < (b.due || "9999") ? -1 : (a.due || "9999") > (b.due || "9999") ? 1 : a.createdAt - b.createdAt;
  });
  var done = allPrints("done").sort(function (a, b) { return (b.doneAt || 0) - (a.doneAt || 0); });

  function row(p) {
    var st = studentById(p.studentId);
    var dueHtml = p.status === "todo"
      ? '<input type="date" class="due-input" value="' + esc(p.due || "") + '" onchange="setDue(\'' + p.id + '\', this.value)" aria-label="期限">'
      : '<span class="pr-done-note">已印 ' + (p.doneAt ? fmtDate(isoDate(new Date(p.doneAt))) : "") + "</span>";
    return (
      '<div class="card print-row">' +
        (p.status === "todo"
          ? '<button class="tick" onclick="markPrinted(\'' + p.id + '\')" aria-label="print咗，剔走">✓</button>'
          : '<button class="tick undone" onclick="unmarkPrinted(\'' + p.id + '\')" aria-label="擺返未印">↩</button>') +
        '<div class="pr-info">' +
          '<div class="pr-name">' + esc(p.name) + "</div>" +
          '<div class="pr-sub">' + esc(st ? st.name : "？") +
            (p.due && p.status === "todo" ? ' · 期限 ' + fmtDate(p.due) + (isOverdue(p.due) ? " ⚠️" : "") : "") +
          "</div>" +
          dueHtml +
        "</div>" +
        '<button class="link-btn" onclick="delPrint(\'' + p.id + '\')">刪</button>' +
      "</div>"
    );
  }

  var list = tab === "todo" ? todo : done;
  return (
    '<header class="topbar"><h1>待印清單</h1><button class="btn" onclick="showPrintForm()">＋加嘢</button></header>' +
    '<main class="page">' +
      '<div class="tabs">' +
        '<button class="' + (tab === "todo" ? "on" : "") + '" onclick="setPrintTab(\'todo\')">未印（' + todo.length + "）</button>" +
        '<button class="' + (tab === "done" ? "on" : "") + '" onclick="setPrintTab(\'done\')">已印（' + done.length + "）</button>" +
      "</div>" +
      (list.length
        ? list.map(row).join("")
        : '<p class="empty">' + (tab === "todo" ? "冇未印嘅嘢 👍" : "未有已印紀錄") + "</p>") +
    "</main>"
  );
}

function markPrinted(id) {
  var p = DB.prints.find(function (x) { return x.id === id; });
  if (p) { p.status = "done"; p.doneAt = Date.now(); saveData(null, true); render(); }
}

function unmarkPrinted(id) {
  var p = DB.prints.find(function (x) { return x.id === id; });
  if (p) { p.status = "todo"; p.doneAt = null; saveData(null, true); render(); }
}

function setDue(id, val) {
  var p = DB.prints.find(function (x) { return x.id === id; });
  if (p) { p.due = val; saveData(null, true); }
}

function delPrint(id) {
  if (!confirm("刪走呢項待印嘢？")) return;
  DB.prints = DB.prints.filter(function (x) { return x.id !== id; });
  saveData(null, true); render();
}

function delLesson(id) {
  if (!confirm("刪走呢堂紀錄？")) return;
  DB.lessons = DB.lessons.filter(function (x) { return x.id !== id; });
  saveData(null, true); render();
}

/* ---------- 學生表單（新增／編輯） ---------- */

function showStudentForm(id) {
  var s = id ? studentById(id) : null;
  openModal(
    "<h2>" + (s ? "編輯學生" : "新增學生") + "</h2>" +
    "<label>名<input id=\"sf-name\" value=\"" + (s ? esc(s.name) : "") + "\"></label>" +
    "<label>年級<select id=\"sf-form\">" +
      ["F4", "F5", "F6"].map(function (f) {
        return "<option" + (s && s.form === f ? " selected" : "") + ">" + f + "</option>";
      }).join("") +
    "</select></label>" +
    "<label>卷別<select id=\"sf-paper\">" +
      ["中文卷", "英文卷"].map(function (p) {
        return "<option" + (s && s.paper === p ? " selected" : "") + ">" + p + "</option>";
      }).join("") +
    "</select></label>" +
    "<label>科目<input id=\"sf-subject\" list=\"subject-list\" value=\"" + (s ? esc(s.subject) : "") + "\">" +
      '<datalist id="subject-list"><option>Maths</option><option>Maths&M1</option></datalist>' +
    "</label>" +
    "<label>地點<input id=\"sf-loc\" value=\"" + (s ? esc(s.location) : "") + "\"></label>" +
    "<label>時薪（$/hr）<input id=\"sf-rate\" type=\"number\" inputmode=\"numeric\" value=\"" + (s ? esc(s.rate) : "") + "\"></label>" +
    '<div class="modal-actions">' +
      '<button class="btn" onclick="closeModal()">取消</button>' +
      '<button class="btn primary" onclick="saveStudentForm(\'' + (s ? s.id : "") + '\')">儲存</button>' +
    "</div>" +
    (s ? '<button class="btn danger full" onclick="delStudent(\'' + s.id + '\')">刪除呢個學生</button>' : "")
  );
}

function fieldVal(id) {
  var el = document.getElementById(id);
  return el ? el.value.trim() : "";
}

function saveStudentForm(id) {
  var name = fieldVal("sf-name");
  if (!name) { alert("要填名呀"); return; }
  var data = {
    name: name,
    form: fieldVal("sf-form") || "F6",
    paper: fieldVal("sf-paper") || "中文卷",
    subject: fieldVal("sf-subject") || "Maths",
    location: fieldVal("sf-loc"),
    rate: parseFloat(fieldVal("sf-rate")) || 0,
  };
  if (id) {
    Object.assign(studentById(id), data);
  } else {
    DB.students.push(Object.assign({ id: uid() }, data));
  }
  saveData(null, true);
  closeModal();
  render();
}

function delStudent(id) {
  if (!confirm("刪走呢個學生同佢所有堂紀錄、待印嘢？")) return;
  DB.students = DB.students.filter(function (s) { return s.id !== id; });
  DB.lessons = DB.lessons.filter(function (l) { return l.studentId !== id; });
  DB.prints = DB.prints.filter(function (p) { return p.studentId !== id; });
  saveData(null, true);
  closeModal();
  goTab("students");
}

/* ---------- 待印：手動加嘢 ---------- */

function showPrintForm() {
  var opts = DB.students.map(function (s) {
    return '<option value="' + s.id + '">' + esc(s.name) + "</option>";
  }).join("");
  openModal(
    "<h2>加待印嘢</h2>" +
    "<label>邊個學生<select id=\"pf-student\">" +
      (opts || '<option value="">（未有學生，去「學生」度加先）</option>') +
    "</select></label>" +
    '<label>要 print 啲乜<input id="pf-name" placeholder="例如：2019 卷一 Q1-10"></label>' +
    '<label>期限（可留空）<input type="date" id="pf-due"></label>' +
    '<div class="modal-actions">' +
      '<button class="btn" onclick="closeModal()">取消</button>' +
      '<button class="btn primary" onclick="savePrintForm()">加入</button>' +
    "</div>"
  );
}

function savePrintForm() {
  var sid = fieldVal("pf-student");
  var name = fieldVal("pf-name");
  var due = document.getElementById("pf-due").value;
  if (!sid || !name) { alert("要揀學生同寫低要 print 乜"); return; }
  DB.prints.push({ id: uid(), studentId: sid, name: name, due: due, status: "todo", createdAt: Date.now() });
  saveData(null, true);
  closeModal();
  render();
}

/* ---------- 設定 ---------- */

function viewSettings() {
  var cfg = getSyncCfg();
  return (
    '<header class="topbar"><h1>設定</h1></header>' +
    '<main class="page">' +
      "<h2>雲端同步（GitHub）</h2>" +
      '<p class="hint">每次儲存自動上傳去你個私人 repo，開 app 自動攞返最新。第一次：填下面三格 →「測試連線」→「立即同步」。</p>' +
      '<label>GitHub 用戶名<input id="sync-owner" value="' + esc(cfg.owner || "") + '" onchange="readSyncForm()" autocomplete="username" placeholder="你個 GitHub 用戶名"></label>' +
      '<label>資料 repo 名<input id="sync-repo" value="' + esc(cfg.repo || "") + '" onchange="readSyncForm()" placeholder="例如 tutor-data"></label>' +
      '<label>Token（淨係授權呢個 repo）<input id="sync-token" type="password" value="' + esc(cfg.token || "") + '" onchange="readSyncForm()" autocomplete="off" placeholder="ghp_..."></label>' +
      '<div class="modal-actions">' +
        '<button class="btn" onclick="testConnection()">測試連線</button>' +
        '<button class="btn primary" onclick="manualSync()">立即同步</button>' +
      "</div>" +
      '<div id="sync-status" class="sync-status' + (cfg.lastError ? " bad" : cfg.lastSyncAt ? " ok" : "") + '">' + esc(statusText(cfg)) + "</div>" +
      "<h2>搬舊資料</h2>" +
      '<p class="hint">將你舊 Notes 內容成段貼入（第一行標題＋下面每堂一行），一撳就變返學生＋堂紀錄。</p>' +
      '<button class="btn big" onclick="showImportNotes()">貼舊 Notes 資料</button>' +
      "<h2>其他</h2>" +
      '<button class="btn danger big" onclick="clearAll()">清空全部資料</button>' +
      '<p class="hint">版本 2.0 · 資料會自動同步去你 GitHub 嘅私人 repo，出面睇唔到。</p>' +
    "</main>"
  );
}

/* ---------- 舊 Notes 匯入 ---------- */

var pendingImport = null;

function showImportNotes() {
  openModal(
    "<h2>貼舊 Notes 資料</h2>" +
    '<textarea id="import-notes-text" rows="9" placeholder="格式：第一行係標題（例：名(F6) 中 Maths 屯門 250/hour），下面每堂一行「DD/MM 內容」。可以一次過貼幾個學生（中間空一行）。"></textarea>' +
    '<div class="modal-actions">' +
      '<button class="btn" onclick="closeModal()">取消</button>' +
      '<button class="btn primary" onclick="doImportNotes()">預覽</button>' +
    "</div>"
  );
}

function doImportNotes() {
  var text = document.getElementById("import-notes-text").value.trim();
  if (!text) { alert("冇貼嘢喎"); return; }
  var parsed = parseNotes(text);
  if (!parsed.students.length) {
    alert("認唔到任何學生。檢查下第一行係咪似「名(F6) 中 Maths 屯門 250/hour」");
    return;
  }
  pendingImport = parsed;
  openModal(
    "<h2>確認匯入</h2>" +
    "<p>認到 <b>" + parsed.students.length + "</b> 個學生、<b>" + parsed.lessons.length + "</b> 堂紀錄。加入之後可以自己改／刪。</p>" +
    '<div class="modal-actions">' +
      '<button class="btn" onclick="closeModal()">取消</button>' +
      '<button class="btn primary" onclick="confirmImportNotes()">確定加入</button>' +
    "</div>"
  );
}

function confirmImportNotes() {
  if (!pendingImport) return;
  DB.students = DB.students.concat(pendingImport.students);
  DB.lessons = DB.lessons.concat(pendingImport.lessons);
  pendingImport = null;
  saveData(null, true);
  closeModal();
  render();
  alert("匯入完成 ✅");
}

/* ---------- 清空 ---------- */

function clearAll() {
  if (!confirm("確定清空全部資料？清空之後會同步埋上雲端。")) return;
  if (!confirm("再確認一次：真係要清空？")) return;
  DB = { students: [], lessons: [], prints: [] };
  saveData(null, true);
  render();
}

/* ---------- Modal ---------- */

function openModal(html) {
  var m = document.getElementById("modal");
  m.innerHTML = '<div class="modal-mask" onclick="if(event.target===this)closeModal()"><div class="modal-card">' + html + "</div></div>";
  m.style.display = "block";
}

function closeModal() {
  document.getElementById("modal").style.display = "none";
}

/* ---------- 啟動 ---------- */

if (typeof window !== "undefined" && window.document) {
  document.addEventListener("DOMContentLoaded", function () {
    render();
    syncPull();
  });
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") syncPull();
  });
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(function () { /* 非 https 環境會失敗，冇所謂 */ });
  }
}

/* ---------- 測試用匯出（Node 環境） ---------- */
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    parseNotes: parseNotes, dateFromDM: dateFromDM, isoDate: isoDate, fmtDate: fmtDate, SEED_TEXT: SEED_TEXT,
    getSyncCfg: getSyncCfg, saveSyncCfg: saveSyncCfg, syncEnabled: syncEnabled,
    looksLikeSeed: looksLikeSeed, isFreshData: isFreshData,
    b64encode: b64encode, b64decode: b64decode,
    fetchRemote: fetchRemote, syncPull: syncPull, syncPush: syncPush, mergeData: mergeData, union: union,
  };
}
