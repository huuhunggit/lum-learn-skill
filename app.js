/* LỤM LEARN SKILL PWA v4.0 — Gmail OTP → Smart Classifier → 2-Way Skill Sync */
const CFG_KEY = "lum_learn_skill_cfg_v3";
const QUEUE_KEY = "lum_learn_skill_queue_v3";
const SHARE_DB = "lum-learn-skill-share-db";
const SHARE_STORE = "shares";

const state = {
  cfg: {
    webhookUrl: "",
    token: "",
    ownerName: "",
    email: "",
    workspaceName: "",
    workspaceFolderId: "",
    workspaceFolderUrl: "",
    spreadsheetUrl: "",
    role: "",
    aiTargets: ["antigravity"],
    joinCode: "",
    allowSelfSignup: true
  },
  pendingFolders: [],
  selectedFolderMode: "existing", // "existing" | "create"
  selectedFolderId: "",
  selectedFolderName: "",
  obAiTargets: new Set(["antigravity", "codex"]),
  settingsAiTargets: new Set(["antigravity"]),
  mediaType: "VIDEO",
  subCategory: "tiktok_reels_shorts",
  skillTags: new Set(["#hook-title"]),
  rating: 4,
  attachedFile: null,
  vaultFilterMedia: "ALL",
  vaultStage: "ALL",
  lastVaultSyncAt: 0,
  isSyncingVault: false,
  vaultItems: [],
  deferredInstallPrompt: null
};

const $ = (id) => document.getElementById(id);
const escapeHtml = (s) => String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const normalizeStatus = (s) => String(s || "").trim().toUpperCase();
const parseList = (val) => {
  if (Array.isArray(val)) return val.map((x) => String(x || "").trim()).filter(Boolean);
  return String(val || "").split(",").map((x) => x.trim()).filter(Boolean);
};

function diagnoseErr(err) {
  const clf = globalThis.LUM_SMART_CLASSIFIER;
  if (clf && typeof clf.diagnoseError === "function") {
    return clf.diagnoseError(err);
  }
  const msg = String((err && (err.message || err.error)) || err || "Lỗi không xác định").trim();
  return {
    short_reason: msg.slice(0, 140),
    fix_hint: "Kiểm tra lại kết nối và bấm Thử lại.",
    retryable: true
  };
}

function loadCfg() {
  const pkg = globalThis.LUM_DEFAULT_CONFIG || {};
  try {
    const raw = localStorage.getItem(CFG_KEY) || localStorage.getItem("lum_learn_skill_cfg_v2");
    if (raw) {
      const parsed = JSON.parse(raw);
      state.cfg = { ...state.cfg, ...parsed };
      if (!Array.isArray(state.cfg.aiTargets) || !state.cfg.aiTargets.length) state.cfg.aiTargets = ["antigravity"];
    }
  } catch (_) {}
  if (!state.cfg.webhookUrl && pkg.webhookUrl) state.cfg.webhookUrl = pkg.webhookUrl;
  if (!state.cfg.joinCode && pkg.defaultJoinCode) state.cfg.joinCode = pkg.defaultJoinCode;
  state.settingsAiTargets = new Set(state.cfg.aiTargets || ["antigravity"]);
}

function saveCfg() {
  state.cfg.aiTargets = Array.from(state.settingsAiTargets);
  localStorage.setItem(CFG_KEY, JSON.stringify(state.cfg));
  syncUi();
}

function isReady() {
  return Boolean(state.cfg.webhookUrl && state.cfg.token);
}

function setStatus(el, html, cls = "") { if (!el) return; el.className = `status-msg ${cls}`; el.innerHTML = html; }
function showToast(msg) { const t = $("setupToast"); if (!t) return; t.textContent = msg; t.classList.remove("hidden"); setTimeout(() => t.classList.add("hidden"), 5500); }

function syncUi() {
  const ready = isReady();
  $("headerTitle").textContent = (ready && state.cfg.workspaceName) ? state.cfg.workspaceName : "LỤM LEARN SKILL";
  $("userSubtitle").textContent = ready
    ? `${state.cfg.email || state.cfg.ownerName || "Thành viên"} • ${state.cfg.role || "CONNECTED"}`
    : "Đăng nhập Gmail để bắt đầu";
  const badges = $("headerAiBadges");
  if (ready && state.cfg.aiTargets && state.cfg.aiTargets.length) {
    badges.innerHTML = state.cfg.aiTargets.map((id) => `<span class="ai-pill">${escapeHtml(LUM_TAXONOMY.aiLabel(id))}</span>`).join("");
    badges.classList.remove("hidden");
  } else {
    badges.classList.add("hidden");
  }
  $("bottomNav").classList.toggle("hidden", !ready);

  if ($("advUrl") && !$("advUrl").value) $("advUrl").value = state.cfg.webhookUrl || "";
  $("wsCardName").textContent = state.cfg.workspaceName || "Workspace";
  $("wsRoleBadge").textContent = state.cfg.role || "USER";
  $("wsCardOwner").textContent = `${state.cfg.ownerName || "-"} ${state.cfg.email ? "• " + state.cfg.email : ""}`;
  $("renameWsInput").value = state.cfg.workspaceName || "";
  const dl = $("wsDriveLink");
  if (state.cfg.workspaceFolderUrl) { dl.href = state.cfg.workspaceFolderUrl; dl.classList.remove("hidden"); } else dl.classList.add("hidden");
  const sl = $("wsSheetLink");
  if (state.cfg.spreadsheetUrl && state.cfg.role === "ADMIN") { sl.href = state.cfg.spreadsheetUrl; sl.classList.remove("hidden"); } else sl.classList.add("hidden");

  updateWorkspaceFilterOptions();
  renderAiGrid("settingsAiGrid", state.settingsAiTargets);
}

function updateWorkspaceFilterOptions() {
  const fWs = $("filterWorkspace");
  if (!fWs) return;
  const wss = Array.from(new Set(state.vaultItems.map((i) => i.workspace_name).filter(Boolean)));
  const cur = fWs.value || "ALL";
  fWs.innerHTML = `<option value="ALL">Mọi Workspace</option>` + wss.map((w) => `<option value="${escapeHtml(w)}" ${w === cur ? "selected" : ""}>${escapeHtml(w)}</option>`).join("");
  const multiWs = wss.length > 1;
  fWs.classList.toggle("hidden", !multiWs);
  if (!multiWs) fWs.value = "ALL";
}

function renderAiGrid(containerId, targetSet) {
  const box = $(containerId);
  if (!box) return;
  box.innerHTML = "";
  for (const ai of LUM_TAXONOMY.ai_targets) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `ai-card ${targetSet.has(ai.id) ? "active" : ""}`;
    btn.innerHTML = `<strong>${ai.icon} ${escapeHtml(ai.label_vi)}</strong><span>${escapeHtml(ai.desc)}</span>`;
    btn.onclick = () => {
      if (targetSet.has(ai.id) && targetSet.size > 1) targetSet.delete(ai.id);
      else targetSet.add(ai.id);
      renderAiGrid(containerId, targetSet);
    };
    box.appendChild(btn);
  }
}

function showOnboardingStep(stepNum, allowCancel = false) {
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  $("view-onboarding").classList.remove("hidden");
  $("view-onboarding").classList.add("active");
  $("bottomNav").classList.toggle("hidden", !allowCancel);
  $("obCancelBtn").classList.toggle("hidden", !allowCancel);
  document.querySelectorAll(".ob-step").forEach((s) => s.classList.remove("active"));
  $(`ob-step-${stepNum}`).classList.add("active");
  document.querySelectorAll(".s-dot").forEach((d) => {
    const n = Number(d.dataset.step);
    d.classList.toggle("active", n === stepNum);
    d.classList.toggle("done", n < stepNum);
  });
  setStatus($("obStatus"), "");
}

function finishToApp(viewName = "capture") {
  $("view-onboarding").classList.remove("active");
  $("view-onboarding").classList.add("hidden");
  $("bottomNav").classList.remove("hidden");
  switchView(viewName);
}

function renderDriveFolders(folders) {
  const box = $("driveFolderList");
  if (!folders || !folders.length) {
    box.innerHTML = `<div class="empty-state">Chưa có thư mục Workspace nào — bấm nút tạo mới bên dưới!</div>`;
    $("createWsForm").classList.remove("hidden");
    return;
  }
  box.innerHTML = folders.map((f) => `
    <button type="button" class="folder-item ${f.is_current ? "current" : ""}" data-fid="${escapeHtml(f.id)}" data-fname="${escapeHtml(f.name)}">
      <span class="folder-name">📁 ${escapeHtml(f.name)}</span>
      <span class="folder-tag">${f.is_current ? "Đang dùng / Có sẵn" : "Chọn dùng"}</span>
    </button>
  `).join("");
  box.querySelectorAll(".folder-item").forEach((btn) => {
    btn.onclick = () => {
      state.selectedFolderMode = "existing";
      state.selectedFolderId = btn.dataset.fid;
      state.selectedFolderName = btn.dataset.fname;
      $("obDisplayName").value = state.cfg.ownerName || "";
      renderAiGrid("obAiGrid", state.obAiTargets);
      showOnboardingStep(3, isReady());
    };
  });
}

async function postJson(webhookUrl, bodyObj) {
  if (!webhookUrl) throw new Error("Thiếu Webhook URL.");
  const resp = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    redirect: "follow",
    body: JSON.stringify(bodyObj)
  });
  const txt = await resp.text();
  let data;
  try { data = JSON.parse(txt); } catch (_) { throw new Error(`Phản hồi không hợp lệ (HTTP ${resp.status}).`); }
  if (!data.ok) {
    const err = new Error(data.message || data.error || "Lỗi server");
    err.code = data.error;
    throw err;
  }
  return data;
}

async function apiPost(payload) {
  if (!state.cfg.webhookUrl || !state.cfg.token) throw new Error("Chưa đăng nhập.");
  return postJson(state.cfg.webhookUrl, { ...payload, token: state.cfg.token });
}

/* ---------- Queue & Share Target ---------- */
function loadQueue() { try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]"); } catch (_) { return []; } }
function saveQueue(q) { localStorage.setItem(QUEUE_KEY, JSON.stringify(q.slice(-40))); updateQueueBadges(); }
function updateQueueBadges() {
  const c = loadQueue().length;
  const badge = $("offlineBadge");
  if (badge) {
    badge.textContent = `${c} chờ`;
    badge.classList.toggle("hidden", c === 0);
  }
  renderQueueSection();
}

function renderQueueSection() {
  const box = $("queueSection");
  if (!box) return;
  const q = loadQueue();
  if (!q.length) {
    box.innerHTML = "";
    box.classList.add("hidden");
    return;
  }
  box.classList.remove("hidden");
  const headHtml = `
    <div class="queue-head">
      <span>⚠️ ${q.length} mục chờ gửi lại</span>
      ${q.length > 1 ? `<button type="button" class="btn-mini btn-retry-all">🔄 Gửi lại tất cả</button>` : ""}
    </div>
  `;
  const cardsHtml = q.map((it, idx) => {
    const p = it.payload || {};
    const title = p.title || p.url || "(Không tiêu đề)";
    const timeStr = it.at ? new Date(it.at).toLocaleString("vi-VN", { hour12: false, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" }) : "";
    const reason = it.errorReason || "Chưa gửi được tới máy chủ Google";
    const hint = it.fixHint || "Kiểm tra kết nối mạng và bấm Gửi lại.";
    return `
      <div class="queue-card" data-qidx="${idx}">
        <div class="queue-card-top">
          <div class="queue-title">${escapeHtml(title)}</div>
          ${timeStr ? `<span class="queue-time">${escapeHtml(timeStr)}</span>` : ""}
        </div>
        ${p.url ? `<div class="queue-url">${escapeHtml(p.url)}</div>` : ""}
        <div class="queue-reason"><strong>Lý do:</strong> ${escapeHtml(reason)}</div>
        <div class="queue-hint">💡 ${escapeHtml(hint)}</div>
        <div class="queue-actions">
          <button type="button" class="btn-mini btn-retry-one" data-idx="${idx}">🔄 Gửi lại</button>
          <button type="button" class="btn-mini-danger btn-del-one" data-idx="${idx}">🗑️ Xóa</button>
        </div>
      </div>
    `;
  }).join("");
  box.innerHTML = headHtml + cardsHtml;

  const retryAllBtn = box.querySelector(".btn-retry-all");
  if (retryAllBtn) {
    retryAllBtn.onclick = async () => {
      retryAllBtn.disabled = true;
      retryAllBtn.textContent = "Đang gửi...";
      const cur = loadQueue(), rem = [];
      let ok = 0;
      for (const it of cur) {
        try {
          await apiPost(it.payload);
          ok++;
        } catch (err) {
          const d = diagnoseErr(err);
          rem.push({ ...it, at: Date.now(), errorReason: d.short_reason, fixHint: d.fix_hint });
        }
      }
      saveQueue(rem);
      showToast(rem.length ? `Đã gửi lại ${ok} mục, còn ${rem.length} mục lỗi.` : `✅ Đã gửi lại thành công ${ok} mục!`);
      if (ok) fetchVault(true);
    };
  }

  box.querySelectorAll(".btn-retry-one").forEach((btn) => {
    btn.onclick = async () => {
      const idx = Number(btn.dataset.idx);
      const cur = loadQueue();
      const target = cur[idx];
      if (!target) return;
      btn.disabled = true;
      btn.textContent = "Đang gửi...";
      try {
        await apiPost(target.payload);
        cur.splice(idx, 1);
        saveQueue(cur);
        showToast("✅ Đã gửi lại mục thành công!");
        fetchVault(true);
      } catch (err) {
        const d = diagnoseErr(err);
        cur[idx] = { ...target, at: Date.now(), errorReason: d.short_reason, fixHint: d.fix_hint };
        saveQueue(cur);
        showToast(`⚠️ ${d.short_reason}`);
      }
    };
  });

  box.querySelectorAll(".btn-del-one").forEach((btn) => {
    btn.onclick = () => {
      const idx = Number(btn.dataset.idx);
      const cur = loadQueue();
      if (idx < 0 || idx >= cur.length) return;
      cur.splice(idx, 1);
      saveQueue(cur);
      showToast("Đã xóa mục khỏi hàng chờ.");
    };
  });
}

function readAndClearSharedPayload() {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(SHARE_DB, 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(SHARE_STORE)) req.result.createObjectStore(SHARE_STORE, { keyPath: "id" }); };
      req.onerror = () => resolve(null);
      req.onsuccess = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SHARE_STORE)) return resolve(null);
        const tx = db.transaction(SHARE_STORE, "readwrite"), st = tx.objectStore(SHARE_STORE);
        const g = st.get("latest");
        g.onsuccess = () => { const v = g.result || null; if (v) st.delete("latest"); resolve(v); };
        g.onerror = () => resolve(null);
      };
    } catch (_) { resolve(null); }
  });
}

async function blobToBase64Raw(blob) {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(bin);
}
async function compressImageBlob(blob, maxDim = 1600, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const img = new Image(), url = URL.createObjectURL(blob);
    img.onload = () => {
      let w = img.naturalWidth, h = img.naturalHeight;
      if (w > maxDim || h > maxDim) { const s = maxDim / Math.max(w, h); w = Math.round(w * s); h = Math.round(h * s); }
      const c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d").drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      c.toBlob((out) => (out ? resolve(out) : reject(new Error("Compress fail"))), "image/jpeg", quality);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Invalid image")); };
    img.src = url;
  });
}
async function attachMediaFile(fileOrBlob, nameHint = "capture") {
  const rawMime = fileOrBlob.type || "application/octet-stream";
  let blob = fileOrBlob, name = fileOrBlob.name || nameHint, mime = rawMime;
  if (rawMime.startsWith("image/")) {
    try { blob = await compressImageBlob(fileOrBlob); mime = "image/jpeg"; name = name.replace(/\.[^.]+$/, "") + ".jpg"; } catch (_) {}
    state.mediaType = "IMAGE"; state.subCategory = "ai_reference"; state.skillTags = new Set(["#design-layout"]);
  } else if (rawMime.startsWith("audio/")) { state.mediaType = "AUDIO"; state.subCategory = "music_bgm"; state.skillTags = new Set(["#sound-sfx"]); }
  else if (rawMime.startsWith("video/")) { state.mediaType = "VIDEO"; state.subCategory = "social_viral"; state.skillTags = new Set(["#editing-pacing"]); }
  state.attachedFile = { name, mime, size: blob.size, base64: await blobToBase64Raw(blob), previewUrl: mime.startsWith("image/") ? URL.createObjectURL(blob) : "" };
  const box = $("mediaPreview"), clr = $("clearFileBtn");
  box.innerHTML = `${state.attachedFile.previewUrl ? `<img src="${state.attachedFile.previewUrl}" alt="preview"/>` : ""}<div>📎 <strong>${escapeHtml(name)}</strong> (${Math.round(blob.size / 1024)} KB)</div>`;
  box.classList.remove("hidden"); clr.classList.remove("hidden");
  renderCapturePickers();
}

/* ---------- Capture UI & Voice ---------- */
function renderCapturePickers() {
  const tg = $("captureTypeGrid"); tg.innerHTML = "";
  for (const mt of LUM_TAXONOMY.media_types) {
    const b = document.createElement("button"); b.type = "button"; b.className = `type-btn ${state.mediaType === mt.id ? "active" : ""}`;
    b.innerHTML = `<span>${mt.icon}</span><span>${mt.label_vi}</span>`;
    b.onclick = () => { state.mediaType = mt.id; state.subCategory = (LUM_TAXONOMY.sub_categories[mt.id][0] || {}).id || ""; renderCapturePickers(); };
    tg.appendChild(b);
  }
  const sel = $("captureSubSelect");
  sel.innerHTML = (LUM_TAXONOMY.sub_categories[state.mediaType] || []).map((s) => `<option value="${s.id}" ${s.id === state.subCategory ? "selected" : ""}>${escapeHtml(s.label_vi)}</option>`).join("");
  sel.onchange = () => { state.subCategory = sel.value; };
  const cg = $("captureTagGrid"); cg.innerHTML = "";
  for (const tag of LUM_TAXONOMY.skill_tags) {
    const c = document.createElement("button"); c.type = "button"; c.className = `chip ${state.skillTags.has(tag.id) ? "active" : ""}`;
    c.textContent = tag.label_vi;
    c.onclick = () => { if (state.skillTags.has(tag.id)) state.skillTags.delete(tag.id); else state.skillTags.add(tag.id); renderCapturePickers(); };
    cg.appendChild(c);
  }
  const stars = $("captureStars"); stars.innerHTML = "";
  for (let i = 1; i <= 5; i++) {
    const s = document.createElement("button"); s.type = "button"; s.className = `star ${i <= state.rating ? "active" : ""}`; s.textContent = "★";
    s.onclick = () => { state.rating = i; renderCapturePickers(); };
    stars.appendChild(s);
  }
}

function autoClassifyFromInputs() {
  const url = $("urlInput").value.trim(), title = $("titleInput").value.trim(), text = $("textInput").value.trim();
  $("detectedSource").textContent = LUM_TAXONOMY.detectSource(url);
  if (!state.attachedFile && (url || text)) {
    const clf = globalThis.LUM_SMART_CLASSIFIER;
    const g = (clf && typeof clf.classifyContent === "function")
      ? clf.classifyContent({ url, title, text })
      : LUM_TAXONOMY.guessClassification(url, title, text);
    if (!title && g.title) $("titleInput").value = g.title;
    state.mediaType = String(g.media_type || state.mediaType).toUpperCase();
    state.subCategory = String(g.sub_category || state.subCategory).toLowerCase();
    state.skillTags = new Set(Array.isArray(g.skill_tags) && g.skill_tags.length ? g.skill_tags : ["#hook-title"]);
    renderCapturePickers();
  }
}

function setupVoiceNote() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, btn = $("voiceBtn");
  if (!SR) { btn.classList.add("hidden"); return; }
  btn.onclick = () => {
    const rec = new SR(); rec.lang = "vi-VN"; rec.interimResults = false; btn.classList.add("recording"); btn.textContent = "● Đang nghe...";
    rec.onresult = (e) => { const cur = $("noteInput").value.trim(); $("noteInput").value = cur ? `${cur} ${e.results[0][0].transcript}` : e.results[0][0].transcript; };
    rec.onend = () => { btn.classList.remove("recording"); btn.textContent = "🎤 Nói 3s"; };
    rec.start();
  };
}

function detectDevice() { return /iPhone|iPad|iPod/i.test(navigator.userAgent) ? "iPhone-PWA" : (/Android/i.test(navigator.userAgent) ? "Android-PWA" : "Web-PWA"); }

async function handleSave() {
  const btn = $("saveBtn"), st = $("captureStatus");
  const url = $("urlInput").value.trim(), title = $("titleInput").value.trim(), text = $("textInput").value.trim(), note = $("noteInput").value.trim();
  if (!url && !title && !text && !note && !state.attachedFile) return setStatus(st, "Hãy dán link, nhập chữ hoặc chọn file.", "err");
  let finalTitle = title;
  if (!finalTitle) {
    if (!state.attachedFile && (url || text)) {
      const clf = globalThis.LUM_SMART_CLASSIFIER;
      if (clf && typeof clf.classifyContent === "function") {
        const g = clf.classifyContent({ url, title, text });
        finalTitle = g.title || "";
      }
    }
    if (!finalTitle) finalTitle = text.slice(0, 90) || note.slice(0, 90) || (state.attachedFile ? state.attachedFile.name : "");
  }
  const payload = {
    action: "capture", device: detectDevice(), url,
    title: finalTitle,
    text: text.slice(0, 480), full_text: text, user_note: note,
    media_type: state.mediaType, sub_category: $("captureSubSelect").value,
    skill_tags: Array.from(state.skillTags), rating: state.rating, ai_targets: Array.from(state.settingsAiTargets)
  };
  if (state.attachedFile) { payload.file_base64 = state.attachedFile.base64; payload.file_mime = state.attachedFile.mime; payload.file_name = state.attachedFile.name; }
  btn.disabled = true; btn.textContent = "Đang lưu vào Drive..."; setStatus(st, "");
  try {
    const res = await apiPost(payload);
    setStatus(st, `✅ Đã lưu <strong>${escapeHtml(res.id)}</strong>${res.duplicate ? " (đã cập nhật)" : ""}${res.drive_file_url ? ` — <a href="${escapeHtml(res.drive_file_url)}" target="_blank">Mở Drive</a>` : ""}`, "ok");
    $("urlInput").value = ""; $("titleInput").value = ""; $("noteInput").value = ""; $("textInput").value = ""; $("fileInput").value = "";
    state.attachedFile = null; $("mediaPreview").classList.add("hidden"); $("clearFileBtn").classList.add("hidden"); $("sharedNotice").classList.add("hidden");
    fetchVault(true);
  } catch (err) {
    const d = diagnoseErr(err);
    const q = loadQueue();
    q.push({ payload, at: Date.now(), errorReason: d.short_reason, fixHint: d.fix_hint });
    saveQueue(q);
    setStatus(st, `⚠️ ${escapeHtml(d.short_reason)}.<br><span class="muted-sm">💡 ${escapeHtml(d.fix_hint)} (Đã lưu hàng chờ ở Kho &amp; Lịch sử)</span>`, "err");
  } finally { btn.disabled = false; btn.textContent = "⚡ Lưu vào Workspace"; }
}

/* ---------- Vault Gallery ---------- */
function syncStageCards() {
  document.querySelectorAll(".stat-box[data-stage]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.stage === state.vaultStage);
  });
}

function initVaultFilters() {
  const pills = $("vaultTypePills");
  pills.innerHTML = [{ id: "ALL", label_vi: "Tất cả", icon: "✨" }, ...LUM_TAXONOMY.media_types]
    .map((m) => `<button type="button" class="pill ${state.vaultFilterMedia === m.id ? "active" : ""}" data-m="${m.id}">${m.icon} ${m.label_vi}</button>`).join("");
  pills.querySelectorAll(".pill").forEach((b) => {
    b.onclick = () => {
      state.vaultFilterMedia = b.dataset.m;
      initVaultFilters();
      populateFilterSubs();
      renderVaultList();
    };
  });
  $("filterTag").innerHTML = `<option value="ALL">Mọi kỹ năng</option>` + LUM_TAXONOMY.skill_tags.map((t) => `<option value="${t.id}">${escapeHtml(t.label_vi)}</option>`).join("");
  syncStageCards();
}

function populateFilterSubs() {
  let list = [];
  const fSubEl = $("filterSub");
  const prev = fSubEl ? fSubEl.value : "ALL";
  if (state.vaultFilterMedia === "ALL") Object.keys(LUM_TAXONOMY.sub_categories).forEach((k) => { list = list.concat(LUM_TAXONOMY.sub_categories[k]); });
  else list = LUM_TAXONOMY.sub_categories[state.vaultFilterMedia] || [];
  fSubEl.innerHTML = `<option value="ALL">Mọi thể loại con</option>` + list.map((s) => `<option value="${s.id}" ${s.id === prev ? "selected" : ""}>${escapeHtml(s.label_vi)}</option>`).join("");
}

function renderPipelineSteps(status) {
  const st = normalizeStatus(status);
  let level = 1;
  if (st === "ANALYZED") level = 2;
  else if (st === "DISTILLED_TO_SKILL") level = 3;
  const cls = (n) => {
    if (level === 3 && n === 3) return "p-step done distilled";
    if (n < level) return "p-step done";
    if (n === level) return "p-step done current";
    return "p-step";
  };
  return `<div class="pipeline-steps" aria-label="Tiến trình nạp Skill">
    <span class="${cls(1)}">① Đã lưu</span>
    <span class="p-arrow">→</span>
    <span class="${cls(2)}">② Phân tích</span>
    <span class="p-arrow">→</span>
    <span class="${cls(3)}">③ Vào Skill</span>
  </div>`;
}

async function fetchVault(silent = false) {
  if (!isReady() || state.isSyncingVault) return;
  const isSilent = silent === true;
  state.isSyncingVault = true;
  const box = $("vaultList"), syncEl = $("vaultSyncStatus");
  if (!isSilent || !state.vaultItems.length) box.innerHTML = `<div class="empty-state">Đang tải dữ liệu...</div>`;
  if (syncEl) syncEl.textContent = "🔄 Đang đồng bộ 2 chiều với Kho & Skill...";
  try {
    const res = await apiPost({ action: "list", limit: 150 });
    state.vaultItems = res.items || [];
    state.lastVaultSyncAt = Date.now();
    if (res.user) {
      Object.assign(state.cfg, {
        ownerName: res.user.owner_name, email: res.user.email || state.cfg.email, workspaceName: res.user.workspace_name,
        role: res.user.role, workspaceFolderId: res.user.workspace_folder_id || state.cfg.workspaceFolderId,
        workspaceFolderUrl: res.user.workspace_folder_url || "", spreadsheetUrl: res.user.spreadsheet_url || state.cfg.spreadsheetUrl,
        ...(res.user.ai_targets ? { aiTargets: res.user.ai_targets } : {})
      });
      if (res.user.ai_targets) state.settingsAiTargets = new Set(res.user.ai_targets);
      if (res.admin_config) { state.cfg.joinCode = res.admin_config.join_code; state.cfg.allowSelfSignup = res.admin_config.allow_self_signup; }
      saveCfg();
    } else {
      updateWorkspaceFilterOptions();
    }
    $("stTotal").textContent = state.vaultItems.length;
    $("stInbox").textContent = state.vaultItems.filter((i) => { const s = normalizeStatus(i.status); return !s || s === "INBOX" || s === "MEDIA_READY"; }).length;
    $("stAnalyzed").textContent = state.vaultItems.filter((i) => normalizeStatus(i.status) === "ANALYZED").length;
    $("stDistilled").textContent = state.vaultItems.filter((i) => normalizeStatus(i.status) === "DISTILLED_TO_SKILL").length;
    const ts = new Date(state.lastVaultSyncAt).toLocaleTimeString("vi-VN", { hour12: false });
    if (syncEl) syncEl.textContent = `✅ Đã đồng bộ lúc ${ts}`;
    renderVaultList();
  } catch (err) {
    const d = diagnoseErr(err);
    if (syncEl) syncEl.textContent = `⚠️ Lỗi đồng bộ: ${d.short_reason}`;
    if (!isSilent || !state.vaultItems.length) {
      box.innerHTML = `<div class="empty-state">❌ ${escapeHtml(d.short_reason)}<div class="muted-sm" style="margin-top:6px">💡 ${escapeHtml(d.fix_hint)}</div></div>`;
    }
  } finally {
    state.isSyncingVault = false;
  }
}

function renderVaultList() {
  const box = $("vaultList");
  const q = (($("vaultSearch") && $("vaultSearch").value) || "").trim().toLowerCase();
  const fSub = ($("filterSub") && $("filterSub").value) || "ALL";
  const fTag = ($("filterTag") && $("filterTag").value) || "ALL";
  const fWsEl = $("filterWorkspace");
  const fWs = (fWsEl && !fWsEl.classList.contains("hidden") && fWsEl.value) || "ALL";

  const list = state.vaultItems.filter((it) => {
    const mt = String(it.media_type || "").trim().toUpperCase();
    const sub = String(it.sub_category || "").trim().toLowerCase();
    const st = normalizeStatus(it.status);

    if (state.vaultFilterMedia !== "ALL" && mt !== String(state.vaultFilterMedia).toUpperCase()) return false;
    if (fSub !== "ALL" && sub !== fSub.toLowerCase()) return false;
    if (fTag !== "ALL" && String(it.skill_tags || "").toLowerCase().indexOf(fTag.toLowerCase()) === -1) return false;
    if (state.vaultStage === "PENDING" && !(!st || st === "INBOX" || st === "MEDIA_READY")) return false;
    if (state.vaultStage === "ANALYZED" && st !== "ANALYZED") return false;
    if (state.vaultStage === "DISTILLED" && st !== "DISTILLED_TO_SKILL") return false;
    if (fWs !== "ALL" && it.workspace_name !== fWs) return false;
    if (q && !`${it.id} ${it.title} ${it.user_note} ${it.text_excerpt} ${it.url} ${it.skill_tags} ${it.workspace_name} ${it.target_skill || ""}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const sumEl = $("vaultFilterSummary");
  if (sumEl) {
    sumEl.textContent = state.vaultItems.length ? `Hiện ${list.length}/${state.vaultItems.length} mục` : "";
  }

  if (!list.length) {
    box.innerHTML = `<div class="empty-state">Chưa có mục nào khớp bộ lọc.</div>`;
    return;
  }

  box.innerHTML = list.map((it) => {
    const st = normalizeStatus(it.status);
    const mtDisplay = String(it.media_type || "TEXT").trim().toUpperCase();
    const subId = String(it.sub_category || "").trim().toLowerCase();
    const subDisplay = subId ? LUM_TAXONOMY.subLabel(mtDisplay, subId) : "";
    const tagChips = parseList(it.skill_tags).map((t) => `<span class="v-tag-chip">${escapeHtml(t)}</span>`).join("");

    let skillBlock = "";
    if (st === "DISTILLED_TO_SKILL") {
      const aiIds = parseList(it.ai_targets);
      const effectiveAis = aiIds.length ? aiIds : (state.cfg.aiTargets || []);
      const aiPills = effectiveAis.map((id) => `<span class="ai-pill">${escapeHtml(LUM_TAXONOMY.aiLabel(id))}</span>`).join("");
      skillBlock = `<div class="skill-sync-row">
        <span class="skill-sync-pill">⚡ Đã đồng bộ Skill: ${escapeHtml(it.target_skill || "Skill cá nhân")}</span>
        ${aiPills ? `<div class="ai-badges inline">${aiPills}</div>` : ""}
      </div>`;
    } else if (!st || st === "INBOX" || st === "MEDIA_READY") {
      skillBlock = `<div class="pending-sync-pill">📥 Đã lưu — Tự động chờ nạp Skill</div>`;
    }

    return `
    <article class="v-card ${st === "DISTILLED_TO_SKILL" ? "is-distilled" : ""}">
      <div class="v-head"><span><strong>${escapeHtml(it.id)}</strong> • ${escapeHtml(it.source)} • ${escapeHtml(it.workspace_name)}</span><span>${escapeHtml((it.created_at || "").slice(0, 16))}</span></div>
      <div class="v-title">${escapeHtml(it.title || "(Không tiêu đề)")}</div>
      ${renderPipelineSteps(st)}
      ${skillBlock}
      ${it.user_note ? `<div class="v-note">💡 ${escapeHtml(it.user_note)}</div>` : ""}
      ${it.text_excerpt ? `<div class="v-excerpt">${escapeHtml(it.text_excerpt.slice(0, 170))}${it.text_excerpt.length > 170 ? "…" : ""}</div>` : ""}
      <div class="v-meta">
        <span class="status-badge ${escapeHtml(st || "INBOX")}">${escapeHtml(LUM_TAXONOMY.statuses[st] || st || "Mới lưu")}</span>
        <span class="tag-badge">${escapeHtml(mtDisplay)}${subDisplay ? ` / ${escapeHtml(subDisplay)}` : ""}</span>
        ${tagChips}
      </div>
      <div class="v-foot">
        <div class="v-links">
          ${it.url ? `<a href="${escapeHtml(it.url)}" target="_blank">Nguồn ↗</a>` : ""}
          ${it.drive_file_url ? `<a href="${escapeHtml(it.drive_file_url)}" target="_blank">Drive ↗</a>` : ""}
          ${it.insight_card_url ? `<a href="${escapeHtml(it.insight_card_url)}" target="_blank">Insight ↗</a>` : ""}
        </div>
        <div class="stars">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="star sm ${n <= (it.rating || 0) ? "active" : ""}" data-id="${escapeHtml(it.id)}" data-rate="${n}">★</button>`).join("")}</div>
      </div>
    </article>`;
  }).join("");

  box.querySelectorAll(".star[data-id]").forEach((btn) => {
    btn.onclick = async () => {
      try {
        await apiPost({ action: "update", id: btn.dataset.id, rating: Number(btn.dataset.rate) });
        const t = state.vaultItems.find((x) => x.id === btn.dataset.id);
        if (t) t.rating = Number(btn.dataset.rate);
        renderVaultList();
      } catch (err) {
        const d = diagnoseErr(err);
        showToast("Lỗi cập nhật sao: " + d.short_reason);
      }
    };
  });
}

function maybeAutoSyncVault() {
  if (!isReady() || document.visibilityState !== "visible") return;
  if (Date.now() - state.lastVaultSyncAt < 15000) return;
  const vaultView = $("view-vault");
  if ((vaultView && vaultView.classList.contains("active")) || state.vaultItems.length > 0) {
    fetchVault(true);
  }
}

function switchView(name) {
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
  $(`view-${name}`).classList.add("active");
  const navBtn = document.querySelector(`.nav-btn[data-view="${name}"]`);
  if (navBtn) navBtn.classList.add("active");
  if (name === "vault") fetchVault(state.vaultItems.length > 0);
}

/* ---------- Onboarding Handlers ---------- */
function initOnboarding() {
  const sendOtp = async () => {
    const email = $("obEmail").value.trim().toLowerCase();
    const join_code = $("obJoinCode").value.trim();
    const advUrlEl = $("advUrl");
    const webhookUrl = (advUrlEl && advUrlEl.value.trim()) || state.cfg.webhookUrl;
    const st = $("obStatus");
    if (!email || !email.includes("@")) return setStatus(st, "Vui lòng nhập đúng địa chỉ Gmail.", "err");
    $("sendOtpBtn").disabled = true; setStatus(st, "Đang gửi mã 6 số tới hộp thư Gmail của bạn...");
    try {
      const res = await postJson(webhookUrl, { action: "request_otp", email, join_code });
      state.cfg.webhookUrl = webhookUrl;
      $("otpBox").classList.remove("hidden");
      $("obOtp").focus();
      setStatus(st, `✅ ${escapeHtml(res.message)} (kiểm tra cả Hộp thư đến / Spam).`, "ok");
    } catch (err) {
      if (err.code === "JOIN_CODE_REQUIRED") {
        $("joinCodeWrap").classList.remove("hidden");
        $("obJoinCode").focus();
      }
      setStatus(st, `⚠️ ${escapeHtml(err.message)}`, "err");
    } finally { $("sendOtpBtn").disabled = false; }
  };
  $("sendOtpBtn").onclick = sendOtp;
  $("resendOtpBtn").onclick = sendOtp;

  $("verifyOtpBtn").onclick = async () => {
    const email = $("obEmail").value.trim().toLowerCase(), otp = $("obOtp").value.trim(), st = $("obStatus");
    if (!otp || otp.length < 6) return setStatus(st, "Nhập đủ 6 chữ số.", "err");
    $("verifyOtpBtn").disabled = true; setStatus(st, "Đang xác nhận & quét thư mục Google Drive...");
    try {
      const res = await postJson(state.cfg.webhookUrl, { action: "verify_otp", email, otp, device: detectDevice() });
      Object.assign(state.cfg, {
        token: res.token, ownerName: res.user.owner_name, email: res.user.email || email,
        workspaceName: res.user.workspace_name || "", workspaceFolderId: res.user.workspace_folder_id || "",
        workspaceFolderUrl: res.user.workspace_folder_url || "", spreadsheetUrl: res.user.spreadsheet_url || "",
        role: res.user.role, aiTargets: res.user.ai_targets || ["antigravity"]
      });
      state.obAiTargets = new Set(state.cfg.aiTargets);
      state.settingsAiTargets = new Set(state.cfg.aiTargets);
      if (res.admin_config) { state.cfg.joinCode = res.admin_config.join_code; state.cfg.allowSelfSignup = res.admin_config.allow_self_signup; }
      saveCfg();
      state.pendingFolders = res.drive_folders || [];
      renderDriveFolders(state.pendingFolders);
      showOnboardingStep(2, false);
    } catch (err) { setStatus(st, `❌ ${escapeHtml(err.message)}`, "err"); }
    finally { $("verifyOtpBtn").disabled = false; }
  };

  $("toggleCreateWsBtn").onclick = () => $("createWsForm").classList.toggle("hidden");
  $("confirmCreateWsBtn").onclick = () => {
    const name = $("newWsName").value.trim();
    if (name.length < 2) return setStatus($("obStatus"), "Tên Workspace cần ít nhất 2 ký tự.", "err");
    state.selectedFolderMode = "create";
    state.selectedFolderId = "";
    state.selectedFolderName = name;
    $("obDisplayName").value = state.cfg.ownerName || "";
    renderAiGrid("obAiGrid", state.obAiTargets);
    showOnboardingStep(3, false);
  };

  $("finishOnboardBtn").onclick = async () => {
    const st = $("obStatus");
    $("finishOnboardBtn").disabled = true; setStatus(st, "Đang hoàn tất cấu hình Workspace & AI Agent...");
    try {
      const res = await apiPost({
        action: "select_workspace",
        mode: state.selectedFolderMode,
        folder_id: state.selectedFolderId,
        workspace_name: state.selectedFolderName,
        owner_name: $("obDisplayName").value.trim() || state.cfg.ownerName,
        ai_targets: Array.from(state.obAiTargets)
      });
      Object.assign(state.cfg, {
        ownerName: res.user.owner_name, workspaceName: res.user.workspace_name,
        workspaceFolderId: res.user.workspace_folder_id || "", workspaceFolderUrl: res.user.workspace_folder_url || "",
        aiTargets: res.user.ai_targets || Array.from(state.obAiTargets)
      });
      state.settingsAiTargets = new Set(state.cfg.aiTargets);
      saveCfg();
      showToast(`🎉 Đã sẵn sàng! Workspace "${state.cfg.workspaceName}" đã nối với ${state.cfg.aiTargets.map((a) => LUM_TAXONOMY.aiLabel(a)).join(" + ")}`);
      finishToApp("capture");
    } catch (err) { setStatus(st, `❌ ${escapeHtml(err.message)}`, "err"); }
    finally { $("finishOnboardBtn").disabled = false; }
  };

  const advTokenBtn = $("advTokenBtn");
  if (advTokenBtn && advTokenBtn.tagName !== "TEMPLATE") {
    advTokenBtn.onclick = async () => {
      const advUrlEl = $("advUrl"), advTokenEl = $("advToken");
      const webhookUrl = (advUrlEl && advUrlEl.value.trim()) || state.cfg.webhookUrl;
      const token = advTokenEl ? advTokenEl.value.trim() : "";
      const st = $("obStatus");
      if (!webhookUrl || !token) return setStatus(st, "Điền đủ Webhook URL và Token.", "err");
      advTokenBtn.disabled = true; setStatus(st, "Đang kết nối bằng Token...");
      try {
        const res = await postJson(webhookUrl, { action: "ping", token });
        Object.assign(state.cfg, {
          webhookUrl, token, ownerName: res.user.owner_name, email: res.user.email || "",
          workspaceName: res.user.workspace_name, workspaceFolderId: res.user.workspace_folder_id || "",
          workspaceFolderUrl: res.user.workspace_folder_url || "", spreadsheetUrl: res.user.spreadsheet_url || "",
          role: res.user.role, aiTargets: res.user.ai_targets || ["antigravity"]
        });
        state.settingsAiTargets = new Set(state.cfg.aiTargets);
        if (res.admin_config) { state.cfg.joinCode = res.admin_config.join_code; state.cfg.allowSelfSignup = res.admin_config.allow_self_signup; }
        saveCfg();
        showToast(`✅ Đã kết nối "${state.cfg.workspaceName}"!`);
        finishToApp("capture");
      } catch (err) { setStatus(st, `❌ ${escapeHtml(err.message)}`, "err"); }
      finally { advTokenBtn.disabled = false; }
    };
  }

  $("obCancelBtn").onclick = () => finishToApp("capture");
}

async function handleIncoming() {
  const join = LUM_TAXONOMY.parseJoinHash(location.hash);
  if (join) {
    history.replaceState(null, "", location.pathname + location.search);
    if (join.webhookUrl) {
      state.cfg.webhookUrl = join.webhookUrl;
      if ($("advUrl")) $("advUrl").value = join.webhookUrl;
    }
    if (join.joinCode) { $("obJoinCode").value = join.joinCode; $("joinCodeWrap").classList.remove("hidden"); }
    showOnboardingStep(1, isReady());
    showToast("👋 Nhập Gmail của bạn để nhận mã đăng nhập & tự chọn Workspace riêng!");
    return;
  }
  const setup = LUM_TAXONOMY.parseSetupHash(location.hash);
  if (setup) {
    Object.assign(state.cfg, {
      webhookUrl: setup.webhookUrl, token: setup.token,
      ownerName: setup.ownerName || "", email: setup.email || "",
      workspaceName: setup.workspaceName || "LUM_LEARN_SKILL",
      aiTargets: Array.isArray(setup.aiTargets) && setup.aiTargets.length ? setup.aiTargets : ["antigravity"]
    });
    state.settingsAiTargets = new Set(state.cfg.aiTargets);
    saveCfg();
    history.replaceState(null, "", location.pathname + location.search);
    showToast(`🎉 Đã đồng bộ "${state.cfg.workspaceName}"!`);
    finishToApp("capture");
    apiPost({ action: "ping" }).then((r) => {
      Object.assign(state.cfg, { ownerName: r.user.owner_name, email: r.user.email || state.cfg.email, workspaceName: r.user.workspace_name, role: r.user.role, workspaceFolderUrl: r.user.workspace_folder_url || "", spreadsheetUrl: r.user.spreadsheet_url || "", aiTargets: r.user.ai_targets || state.cfg.aiTargets });
      state.settingsAiTargets = new Set(state.cfg.aiTargets);
      if (r.admin_config) { state.cfg.joinCode = r.admin_config.join_code; state.cfg.allowSelfSignup = r.admin_config.allow_self_signup; }
      saveCfg();
    }).catch(() => {});
    return;
  }
  if (!isReady()) { showOnboardingStep(1, false); return; }

  const params = new URLSearchParams(location.search);
  if (params.get("shared") === "1") {
    const shared = await readAndClearSharedPayload();
    if (shared) {
      $("sharedNotice").classList.remove("hidden");
      const raw = shared.text || ""; let url = shared.url || "";
      if (!url) { const m = raw.match(/https?:\/\/\S+/); if (m) url = m[0]; }
      $("urlInput").value = url; $("titleInput").value = shared.title || ""; $("textInput").value = raw.replace(url, "").trim();
      if (shared.media && shared.media.blob) await attachMediaFile(shared.media.blob, shared.media.name);
      autoClassifyFromInputs();
    }
    history.replaceState(null, "", location.pathname);
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  loadCfg(); syncUi(); updateQueueBadges(); renderCapturePickers(); initVaultFilters(); populateFilterSubs(); setupVoiceNote(); initOnboarding();
  document.querySelectorAll(".nav-btn").forEach((b) => { b.onclick = () => switchView(b.dataset.view); });
  document.querySelectorAll(".stat-box[data-stage]").forEach((btn) => {
    btn.onclick = () => {
      state.vaultStage = btn.dataset.stage || "ALL";
      syncStageCards();
      renderVaultList();
    };
  });
  $("urlInput").addEventListener("change", autoClassifyFromInputs);
  $("textInput").addEventListener("change", autoClassifyFromInputs);
  $("pasteUrlBtn").onclick = async () => {
    try { const t = await navigator.clipboard.readText(); if (t) { const m = t.match(/https?:\/\/\S+/); if (m) $("urlInput").value = m[0]; else $("textInput").value = t; autoClassifyFromInputs(); } }
    catch (_) { showToast("Anh dán trực tiếp vào ô nhé."); }
  };
  $("fileInput").addEventListener("change", async (e) => { if (e.target.files[0]) await attachMediaFile(e.target.files[0], e.target.files[0].name); });
  $("clearFileBtn").onclick = () => { state.attachedFile = null; $("fileInput").value = ""; $("mediaPreview").classList.add("hidden"); $("clearFileBtn").classList.add("hidden"); };
  $("saveBtn").onclick = handleSave;
  $("refreshVaultBtn").onclick = () => fetchVault(false);
  $("vaultSearch").addEventListener("input", renderVaultList);
  $("filterSub").addEventListener("change", renderVaultList);
  $("filterTag").addEventListener("change", renderVaultList);
  $("filterWorkspace").addEventListener("change", renderVaultList);

  $("renameWsBtn").onclick = async () => {
    const n = $("renameWsInput").value.trim(), st = $("renameStatus");
    if (!n) return setStatus(st, "Nhập tên mới.", "err");
    try { const r = await apiPost({ action: "rename_workspace", workspace_name: n }); state.cfg.workspaceName = r.workspace_name; if (r.workspace_folder_url) state.cfg.workspaceFolderUrl = r.workspace_folder_url; saveCfg(); setStatus(st, `✅ Đã đổi thành <strong>${escapeHtml(r.workspace_name)}</strong>`, "ok"); }
    catch (err) { setStatus(st, `❌ ${escapeHtml(err.message)}`, "err"); }
  };

  $("repickDriveBtn").onclick = async () => {
    showToast("Đang quét lại thư mục Drive...");
    try {
      const r = await apiPost({ action: "list_drive_folders" });
      state.obAiTargets = new Set(state.cfg.aiTargets || ["antigravity"]);
      renderDriveFolders(r.folders || []);
      showOnboardingStep(2, true);
    } catch (err) { showToast("Lỗi quét Drive: " + err.message); }
  };

  $("saveAiBtn").onclick = async () => {
    const st = $("aiStatus");
    try {
      const r = await apiPost({ action: "update_ai_profile", ai_targets: Array.from(state.settingsAiTargets) });
      state.cfg.aiTargets = r.ai_targets; state.settingsAiTargets = new Set(r.ai_targets); saveCfg();
      setStatus(st, `✅ Đã lưu AI đích: <strong>${r.ai_targets.map((a) => LUM_TAXONOMY.aiLabel(a)).join(" + ")}</strong>`, "ok");
    } catch (err) { setStatus(st, `❌ ${escapeHtml(err.message)}`, "err"); }
  };

  $("exportAiBtn").onclick = async () => {
    const st = $("aiStatus"); setStatus(st, "Đang xuất gói Skill Markdown cho AI của bạn...");
    try {
      const r = await apiPost({ action: "export_ai_pack", ai_targets: Array.from(state.settingsAiTargets) });
      try { await navigator.clipboard.writeText(r.markdown); } catch (_) {}
      setStatus(st, `✅ Đã xuất <strong>${escapeHtml(r.file_name)}</strong> (${r.item_count} mục, đã copy clipboard)${r.drive_url ? ` — <a href="${escapeHtml(r.drive_url)}" target="_blank">Mở trên Drive</a>` : ""}`, "ok");
    } catch (err) { setStatus(st, `❌ ${escapeHtml(err.message)}`, "err"); }
  };

  $("syncSelfBtn").onclick = () => {
    const url = LUM_TAXONOMY.buildSetupUrl(location.origin + location.pathname, state.cfg.webhookUrl, state.cfg.token, state.cfg.ownerName, state.cfg.workspaceName, state.cfg.aiTargets, state.cfg.email);
    $("syncSelfText").textContent = url; $("syncSelfOut").classList.remove("hidden");
  };
  $("copySyncSelfBtn").onclick = async () => { try { await navigator.clipboard.writeText($("syncSelfText").textContent); showToast("✅ Đã copy Link đồng bộ!"); } catch (_) {} };
  $("switchAccountBtn").onclick = () => {
    const keepUrl = state.cfg.webhookUrl || (globalThis.LUM_DEFAULT_CONFIG && globalThis.LUM_DEFAULT_CONFIG.webhookUrl) || "";
    localStorage.removeItem(CFG_KEY);
    localStorage.removeItem("lum_learn_skill_cfg_v2");
    state.cfg = { webhookUrl: keepUrl, token: "", ownerName: "", email: "", workspaceName: "", workspaceFolderId: "", workspaceFolderUrl: "", spreadsheetUrl: "", role: "", aiTargets: ["antigravity"], joinCode: "", allowSelfSignup: true };
    state.vaultItems = [];
    state.vaultStage = "ALL";
    state.lastVaultSyncAt = 0;
    state.settingsAiTargets = new Set(["antigravity"]);
    $("obEmail").value = ""; $("obOtp").value = ""; $("obJoinCode").value = "";
    $("otpBox").classList.add("hidden"); $("joinCodeWrap").classList.add("hidden");
    if ($("vaultSyncStatus")) $("vaultSyncStatus").textContent = "🔄 Tự đồng bộ 2 chiều với Kho & Skill";
    if ($("vaultFilterSummary")) $("vaultFilterSummary").textContent = "";
    syncStageCards();
    syncUi();
    showOnboardingStep(1, false);
  };

  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") maybeAutoSyncVault(); });
  window.addEventListener("focus", maybeAutoSyncVault);
  setInterval(() => {
    if (isReady() && document.visibilityState === "visible" && $("view-vault") && $("view-vault").classList.contains("active")) {
      fetchVault(true);
    }
  }, 60000);

  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); state.deferredInstallPrompt = e; $("installBtn").classList.remove("hidden"); });
  $("installBtn").onclick = async () => { if (!state.deferredInstallPrompt) return; state.deferredInstallPrompt.prompt(); await state.deferredInstallPrompt.userChoice; state.deferredInstallPrompt = null; $("installBtn").classList.add("hidden"); };

  window.addEventListener("hashchange", () => { if (location.hash.includes("join=") || location.hash.includes("setup=")) handleIncoming(); });
  await handleIncoming();
});
