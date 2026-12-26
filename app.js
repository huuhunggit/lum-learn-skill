/* LỤM LEARN SKILL PWA v3.0 — Gmail OTP → Auto Drive Folder Picker → Per-User AI Agents */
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
  vaultItems: [],
  deferredInstallPrompt: null
};

const $ = (id) => document.getElementById(id);
const escapeHtml = (s) => String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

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

function setStatus(el, html, cls = "") { el.className = `status-msg ${cls}`; el.innerHTML = html; }
function showToast(msg) { const t = $("setupToast"); t.textContent = msg; t.classList.remove("hidden"); setTimeout(() => t.classList.add("hidden"), 5500); }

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

  if (!$("advUrl").value) $("advUrl").value = state.cfg.webhookUrl || "";
  $("wsCardName").textContent = state.cfg.workspaceName || "Workspace";
  $("wsRoleBadge").textContent = state.cfg.role || "USER";
  $("wsCardOwner").textContent = `${state.cfg.ownerName || "-"} ${state.cfg.email ? "• " + state.cfg.email : ""}`;
  $("renameWsInput").value = state.cfg.workspaceName || "";
  const dl = $("wsDriveLink");
  if (state.cfg.workspaceFolderUrl) { dl.href = state.cfg.workspaceFolderUrl; dl.classList.remove("hidden"); } else dl.classList.add("hidden");
  const sl = $("wsSheetLink");
  if (state.cfg.spreadsheetUrl && state.cfg.role === "ADMIN") { sl.href = state.cfg.spreadsheetUrl; sl.classList.remove("hidden"); } else sl.classList.add("hidden");

  const isAdmin = state.cfg.role === "ADMIN";
  $("adminCard").classList.toggle("hidden", !isAdmin);
  $("filterWorkspace").classList.toggle("hidden", !isAdmin);
  if (isAdmin) {
    $("admJoinCode").value = state.cfg.joinCode || "LUM2026";
    $("admAllowSignup").checked = state.cfg.allowSelfSignup !== false;
  }
  renderAiGrid("settingsAiGrid", state.settingsAiTargets);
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
  $("offlineBadge").textContent = `${c} chờ`;
  $("offlineBadge").classList.toggle("hidden", c === 0);
  $("queueBanner").classList.toggle("hidden", c === 0);
  if (c > 0) $("queueBannerText").textContent = `Có ${c} mục chờ mạng để gửi lại.`;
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
    const g = LUM_TAXONOMY.guessClassification(url, title, text);
    state.mediaType = g.media_type; state.subCategory = g.sub_category; state.skillTags = new Set(g.skill_tags); renderCapturePickers();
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
  const payload = {
    action: "capture", device: detectDevice(), url,
    title: title || text.slice(0, 90) || note.slice(0, 90) || (state.attachedFile ? state.attachedFile.name : ""),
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
  } catch (err) {
    const q = loadQueue(); q.push({ payload, at: Date.now() }); saveQueue(q);
    setStatus(st, `⚠️ Lỗi mạng (${escapeHtml(err.message)}). Đã lưu hàng chờ offline!`, "err");
  } finally { btn.disabled = false; btn.textContent = "⚡ Lưu vào Workspace"; }
}

/* ---------- Vault Gallery ---------- */
function initVaultFilters() {
  const pills = $("vaultTypePills");
  pills.innerHTML = [{ id: "ALL", label_vi: "Tất cả", icon: "✨" }, ...LUM_TAXONOMY.media_types]
    .map((m) => `<button type="button" class="pill ${state.vaultFilterMedia === m.id ? "active" : ""}" data-m="${m.id}">${m.icon} ${m.label_vi}</button>`).join("");
  pills.querySelectorAll(".pill").forEach((b) => { b.onclick = () => { state.vaultFilterMedia = b.dataset.m; initVaultFilters(); populateFilterSubs(); renderVaultList(); }; });
  $("filterTag").innerHTML = `<option value="ALL">Mọi kỹ năng</option>` + LUM_TAXONOMY.skill_tags.map((t) => `<option value="${t.id}">${escapeHtml(t.label_vi)}</option>`).join("");
}
function populateFilterSubs() {
  let list = [];
  if (state.vaultFilterMedia === "ALL") Object.keys(LUM_TAXONOMY.sub_categories).forEach((k) => { list = list.concat(LUM_TAXONOMY.sub_categories[k]); });
  else list = LUM_TAXONOMY.sub_categories[state.vaultFilterMedia] || [];
  $("filterSub").innerHTML = `<option value="ALL">Mọi thể loại con</option>` + list.map((s) => `<option value="${s.id}">${escapeHtml(s.label_vi)}</option>`).join("");
}
async function fetchVault() {
  const box = $("vaultList"); box.innerHTML = `<div class="empty-state">Đang tải dữ liệu...</div>`;
  try {
    const res = await apiPost({ action: "list", limit: 150 });
    state.vaultItems = res.items || [];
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
    }
    const wss = Array.from(new Set(state.vaultItems.map((i) => i.workspace_name).filter(Boolean)));
    const fWs = $("filterWorkspace"); const cur = fWs.value || "ALL";
    fWs.innerHTML = `<option value="ALL">Mọi Workspace</option>` + wss.map((w) => `<option value="${escapeHtml(w)}" ${w === cur ? "selected" : ""}>${escapeHtml(w)}</option>`).join("");
    $("stTotal").textContent = state.vaultItems.length;
    $("stInbox").textContent = state.vaultItems.filter((i) => i.status === "INBOX" || i.status === "MEDIA_READY").length;
    $("stAnalyzed").textContent = state.vaultItems.filter((i) => i.status === "ANALYZED").length;
    $("stDistilled").textContent = state.vaultItems.filter((i) => i.status === "DISTILLED_TO_SKILL").length;
    renderVaultList();
  } catch (err) { box.innerHTML = `<div class="empty-state">❌ ${escapeHtml(err.message)}</div>`; }
}
function renderVaultList() {
  const box = $("vaultList"), q = $("vaultSearch").value.trim().toLowerCase(), fSub = $("filterSub").value, fTag = $("filterTag").value.toLowerCase(), fSt = $("filterStatus").value, fWs = $("filterWorkspace").value;
  const list = state.vaultItems.filter((it) => {
    if (state.vaultFilterMedia !== "ALL" && it.media_type !== state.vaultFilterMedia) return false;
    if (fSub !== "ALL" && it.sub_category !== fSub) return false;
    if (fTag !== "ALL" && String(it.skill_tags || "").toLowerCase().indexOf(fTag) === -1) return false;
    if (fSt !== "ALL" && it.status !== fSt) return false;
    if (state.cfg.role === "ADMIN" && fWs !== "ALL" && it.workspace_name !== fWs) return false;
    if (q && !`${it.id} ${it.title} ${it.user_note} ${it.text_excerpt} ${it.url} ${it.skill_tags} ${it.workspace_name}`.toLowerCase().includes(q)) return false;
    return true;
  });
  if (!list.length) { box.innerHTML = `<div class="empty-state">Chưa có mục nào khớp bộ lọc.</div>`; return; }
  box.innerHTML = list.map((it) => `
    <article class="v-card">
      <div class="v-head"><span><strong>${escapeHtml(it.id)}</strong> • ${escapeHtml(it.source)} • ${escapeHtml(it.workspace_name)}</span><span>${escapeHtml((it.created_at || "").slice(0, 16))}</span></div>
      <div class="v-title">${escapeHtml(it.title || "(Không tiêu đề)")}</div>
      ${it.user_note ? `<div class="v-note">💡 ${escapeHtml(it.user_note)}</div>` : ""}
      ${it.text_excerpt ? `<div class="v-excerpt">${escapeHtml(it.text_excerpt.slice(0, 170))}${it.text_excerpt.length > 170 ? "…" : ""}</div>` : ""}
      <div class="v-meta">
        <span class="status-badge ${escapeHtml(it.status)}">${escapeHtml(LUM_TAXONOMY.statuses[it.status] || it.status)}</span>
        <span class="tag-badge">${escapeHtml(it.media_type)} / ${escapeHtml(LUM_TAXONOMY.subLabel(it.media_type, it.sub_category))}</span>
      </div>
      <div class="v-foot">
        <div class="v-links">
          ${it.url ? `<a href="${escapeHtml(it.url)}" target="_blank">Nguồn ↗</a>` : ""}
          ${it.drive_file_url ? `<a href="${escapeHtml(it.drive_file_url)}" target="_blank">Drive ↗</a>` : ""}
          ${it.insight_card_url ? `<a href="${escapeHtml(it.insight_card_url)}" target="_blank">Insight ↗</a>` : ""}
        </div>
        <div class="stars">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="star sm ${n <= (it.rating || 0) ? "active" : ""}" data-id="${escapeHtml(it.id)}" data-rate="${n}">★</button>`).join("")}</div>
      </div>
    </article>`).join("");
  box.querySelectorAll(".star[data-id]").forEach((btn) => {
    btn.onclick = async () => {
      try { await apiPost({ action: "update", id: btn.dataset.id, rating: Number(btn.dataset.rate) }); const t = state.vaultItems.find((x) => x.id === btn.dataset.id); if (t) t.rating = Number(btn.dataset.rate); renderVaultList(); }
      catch (err) { showToast("Lỗi cập nhật sao: " + err.message); }
    };
  });
}

function switchView(name) {
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
  $(`view-${name}`).classList.add("active");
  const navBtn = document.querySelector(`.nav-btn[data-view="${name}"]`);
  if (navBtn) navBtn.classList.add("active");
  if (name === "vault" && !state.vaultItems.length) fetchVault();
}

/* ---------- Onboarding Handlers ---------- */
function initOnboarding() {
  const sendOtp = async () => {
    const email = $("obEmail").value.trim().toLowerCase();
    const join_code = $("obJoinCode").value.trim();
    const webhookUrl = ($("advUrl").value.trim() || state.cfg.webhookUrl);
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

  $("advTokenBtn").onclick = async () => {
    const webhookUrl = $("advUrl").value.trim() || state.cfg.webhookUrl, token = $("advToken").value.trim(), st = $("obStatus");
    if (!webhookUrl || !token) return setStatus(st, "Điền đủ Webhook URL và Token.", "err");
    $("advTokenBtn").disabled = true; setStatus(st, "Đang kết nối bằng Token...");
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
    finally { $("advTokenBtn").disabled = false; }
  };

  $("obCancelBtn").onclick = () => finishToApp("capture");
}

async function handleIncoming() {
  const join = LUM_TAXONOMY.parseJoinHash(location.hash);
  if (join) {
    history.replaceState(null, "", location.pathname + location.search);
    if (join.webhookUrl) { state.cfg.webhookUrl = join.webhookUrl; $("advUrl").value = join.webhookUrl; }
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
  $("urlInput").addEventListener("change", autoClassifyFromInputs);
  $("pasteUrlBtn").onclick = async () => {
    try { const t = await navigator.clipboard.readText(); if (t) { const m = t.match(/https?:\/\/\S+/); if (m) $("urlInput").value = m[0]; else $("textInput").value = t; autoClassifyFromInputs(); } }
    catch (_) { showToast("Anh dán trực tiếp vào ô nhé."); }
  };
  $("fileInput").addEventListener("change", async (e) => { if (e.target.files[0]) await attachMediaFile(e.target.files[0], e.target.files[0].name); });
  $("clearFileBtn").onclick = () => { state.attachedFile = null; $("fileInput").value = ""; $("mediaPreview").classList.add("hidden"); $("clearFileBtn").classList.add("hidden"); };
  $("saveBtn").onclick = handleSave;
  $("refreshVaultBtn").onclick = fetchVault;
  $("vaultSearch").addEventListener("input", renderVaultList);
  $("filterSub").addEventListener("change", renderVaultList);
  $("filterTag").addEventListener("change", renderVaultList);
  $("filterStatus").addEventListener("change", renderVaultList);
  $("filterWorkspace").addEventListener("change", renderVaultList);
  $("retryQueueBtn").onclick = async () => {
    const q = loadQueue(), rem = []; let ok = 0;
    for (const it of q) { try { await apiPost(it.payload); ok++; } catch (_) { rem.push(it); } }
    saveQueue(rem); showToast(`Đã gửi lại ${ok} mục.`); if (ok) fetchVault();
  };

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
    state.settingsAiTargets = new Set(["antigravity"]);
    $("obEmail").value = ""; $("obOtp").value = ""; $("obJoinCode").value = "";
    $("otpBox").classList.add("hidden"); $("joinCodeWrap").classList.add("hidden");
    syncUi();
    showOnboardingStep(1, false);
  };

  $("admAddGmailBtn").onclick = async () => {
    const email = $("admAddEmail").value.trim(), name = $("admAddName").value.trim(), st = $("admAddStatus");
    if (!email) return setStatus(st, "Nhập Gmail người thân.", "err");
    try {
      const r = await apiPost({ action: "admin_add_gmail", email, owner_name: name });
      setStatus(st, `✅ ${escapeHtml(r.message)}`, "ok"); $("admAddEmail").value = ""; $("admAddName").value = "";
    } catch (err) { setStatus(st, `❌ ${escapeHtml(err.message)}`, "err"); }
  };
  $("admSaveBtn").onclick = async () => {
    const st = $("admStatus");
    try { const r = await apiPost({ action: "admin_settings", join_code: $("admJoinCode").value.trim(), allow_self_signup: $("admAllowSignup").checked }); state.cfg.joinCode = r.join_code; state.cfg.allowSelfSignup = r.allow_self_signup; saveCfg(); setStatus(st, `✅ Đã lưu Join Code: ${escapeHtml(r.join_code)}`, "ok"); }
    catch (err) { setStatus(st, `❌ ${escapeHtml(err.message)}`, "err"); }
  };
  $("makeJoinLinkBtn").onclick = () => {
    $("inviteUrlText").textContent = LUM_TAXONOMY.buildJoinUrl(location.origin + location.pathname, state.cfg.webhookUrl, state.cfg.joinCode || "LUM2026");
    $("inviteOutBox").classList.remove("hidden");
  };
  $("copyInviteBtn").onclick = async () => { try { await navigator.clipboard.writeText($("inviteUrlText").textContent); showToast("✅ Đã copy Link Mời!"); } catch (_) {} };

  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); state.deferredInstallPrompt = e; $("installBtn").classList.remove("hidden"); });
  $("installBtn").onclick = async () => { if (!state.deferredInstallPrompt) return; state.deferredInstallPrompt.prompt(); await state.deferredInstallPrompt.userChoice; state.deferredInstallPrompt = null; $("installBtn").classList.add("hidden"); };

  window.addEventListener("hashchange", () => { if (location.hash.includes("join=") || location.hash.includes("setup=")) handleIncoming(); });
  await handleIncoming();
});
