/* LỤM LEARN SKILL PWA v2.0 — Auto-Onboarding, Custom Workspaces, Android Share Target & Gallery */
const CFG_KEY = "lum_learn_skill_cfg_v2";
const QUEUE_KEY = "lum_learn_skill_queue_v2";
const SHARE_DB = "lum-learn-skill-share-db";
const SHARE_STORE = "shares";

const state = {
  cfg: {
    webhookUrl: "",
    token: "",
    ownerName: "",
    workspaceName: "",
    role: "",
    workspaceFolderUrl: "",
    spreadsheetUrl: "",
    joinCode: "",
    allowSelfSignup: true
  },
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

function escapeHtml(s) {
  return String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function loadCfg() {
  const pkg = globalThis.LUM_DEFAULT_CONFIG || {};
  try {
    const raw = localStorage.getItem(CFG_KEY);
    if (raw) state.cfg = { ...state.cfg, ...JSON.parse(raw) };
  } catch (_) {}
  if (!state.cfg.webhookUrl && pkg.webhookUrl) state.cfg.webhookUrl = pkg.webhookUrl;
  if (!state.cfg.joinCode && pkg.defaultJoinCode) state.cfg.joinCode = pkg.defaultJoinCode;
}

function saveCfg() {
  localStorage.setItem(CFG_KEY, JSON.stringify(state.cfg));
  syncUiWithConfig();
}

function isConfigured() {
  return Boolean(state.cfg.webhookUrl && state.cfg.token);
}

function syncUiWithConfig() {
  const ready = isConfigured();
  $("headerTitle").textContent = (ready && state.cfg.workspaceName) ? state.cfg.workspaceName : "LỤM LEARN SKILL";
  $("userSubtitle").textContent = ready
    ? `${state.cfg.ownerName || "Thành viên"} • ${state.cfg.role || "CONNECTED"}`
    : "Chưa thiết lập Workspace";
  $("bottomNav").classList.toggle("hidden", !ready);

  // Pre-fill onboarding fields
  if (!$("obMemberUrl").value) $("obMemberUrl").value = state.cfg.webhookUrl || "";
  if (!$("obLoginUrl").value) $("obLoginUrl").value = state.cfg.webhookUrl || "";
  if (!$("obAdminUrl").value) $("obAdminUrl").value = state.cfg.webhookUrl || "";
  if (!$("obJoinCode").value && state.cfg.joinCode) $("obJoinCode").value = state.cfg.joinCode;

  // Settings / Workspace tab
  $("wsCardName").textContent = state.cfg.workspaceName || "Workspace của bạn";
  $("wsRoleBadge").textContent = state.cfg.role || "USER";
  $("wsCardOwner").textContent = `Chủ sở hữu: ${state.cfg.ownerName || "-"}`;
  $("renameWsInput").value = state.cfg.workspaceName || "";
  const dl = $("wsDriveLink");
  if (state.cfg.workspaceFolderUrl) { dl.href = state.cfg.workspaceFolderUrl; dl.classList.remove("hidden"); }
  else dl.classList.add("hidden");

  const sl = $("wsSheetLink");
  if (state.cfg.spreadsheetUrl && state.cfg.role === "ADMIN") { sl.href = state.cfg.spreadsheetUrl; sl.classList.remove("hidden"); }
  else sl.classList.add("hidden");

  const isAdmin = state.cfg.role === "ADMIN";
  $("adminCard").classList.toggle("hidden", !isAdmin);
  $("filterWorkspace").classList.toggle("hidden", !isAdmin);
  if (isAdmin) {
    $("admJoinCode").value = state.cfg.joinCode || "LUM2026";
    $("admAllowSignup").checked = state.cfg.allowSelfSignup !== false;
  }
}

function showOnboarding(allowCancel = false, tab = "member") {
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  $("view-onboarding").classList.remove("hidden");
  $("view-onboarding").classList.add("active");
  $("bottomNav").classList.toggle("hidden", !allowCancel);
  $("obCancelBtn").classList.toggle("hidden", !allowCancel);
  document.querySelectorAll(".ob-tab").forEach((b) => b.classList.toggle("active", b.dataset.ob === tab));
  document.querySelectorAll(".ob-pane").forEach((p) => p.classList.toggle("active", p.id === `ob-${tab}`));
  setStatus($("obStatus"), "");
}

function hideOnboardingAndGo(viewName = "capture") {
  $("view-onboarding").classList.remove("active");
  $("view-onboarding").classList.add("hidden");
  $("bottomNav").classList.remove("hidden");
  switchView(viewName);
}

function loadQueue() {
  try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]"); } catch (_) { return []; }
}
function saveQueue(q) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(q.slice(-40)));
  updateQueueBadges();
}
function updateQueueBadges() {
  const count = loadQueue().length;
  $("offlineBadge").textContent = `${count} chờ`;
  $("offlineBadge").classList.toggle("hidden", count === 0);
  $("queueBanner").classList.toggle("hidden", count === 0);
  if (count > 0) $("queueBannerText").textContent = `Có ${count} mục chờ mạng để gửi lại.`;
}

function setStatus(el, html, cls = "") {
  el.className = `status-msg ${cls}`;
  el.innerHTML = html;
}
function showToast(msg) {
  const t = $("setupToast");
  t.textContent = msg;
  t.classList.remove("hidden");
  setTimeout(() => t.classList.add("hidden"), 5500);
}

async function postJson(webhookUrl, bodyObj) {
  if (!webhookUrl) throw new Error("Chưa có Webhook URL.");
  const resp = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    redirect: "follow",
    body: JSON.stringify(bodyObj)
  });
  const txt = await resp.text();
  let data;
  try { data = JSON.parse(txt); } catch (_) { throw new Error(`Phản hồi không hợp lệ (HTTP ${resp.status}).`); }
  if (!data.ok) throw new Error(data.message || data.error || "Lỗi server");
  return data;
}

async function apiPost(payload, cfgOverride) {
  const cfg = cfgOverride || state.cfg;
  if (!cfg.webhookUrl || !cfg.token) throw new Error("Chưa kết nối Workspace.");
  return postJson(cfg.webhookUrl, { ...payload, token: cfg.token });
}

/* ---------- IndexedDB reader for Android Share Target ---------- */
function readAndClearSharedPayload() {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(SHARE_DB, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SHARE_STORE)) db.createObjectStore(SHARE_STORE, { keyPath: "id" });
      };
      req.onerror = () => resolve(null);
      req.onsuccess = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SHARE_STORE)) return resolve(null);
        const tx = db.transaction(SHARE_STORE, "readwrite");
        const store = tx.objectStore(SHARE_STORE);
        const g = store.get("latest");
        g.onsuccess = () => {
          const val = g.result || null;
          if (val) store.delete("latest");
          resolve(val);
        };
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
    const img = new Image();
    const objUrl = URL.createObjectURL(blob);
    img.onload = () => {
      let w = img.naturalWidth, h = img.naturalHeight;
      if (w > maxDim || h > maxDim) {
        const sc = maxDim / Math.max(w, h);
        w = Math.round(w * sc); h = Math.round(h * sc);
      }
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      c.getContext("2d").drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(objUrl);
      c.toBlob((out) => (out ? resolve(out) : reject(new Error("Không nén được ảnh"))), "image/jpeg", quality);
    };
    img.onerror = () => { URL.revokeObjectURL(objUrl); reject(new Error("File ảnh không hợp lệ")); };
    img.src = objUrl;
  });
}

async function attachMediaFile(fileOrBlob, nameHint = "capture") {
  const rawMime = fileOrBlob.type || "application/octet-stream";
  let finalBlob = fileOrBlob, finalName = fileOrBlob.name || nameHint, finalMime = rawMime;
  if (rawMime.startsWith("image/")) {
    try {
      finalBlob = await compressImageBlob(fileOrBlob);
      finalMime = "image/jpeg";
      finalName = finalName.replace(/\.[^.]+$/, "") + ".jpg";
    } catch (_) {}
    state.mediaType = "IMAGE"; state.subCategory = "ai_reference"; state.skillTags = new Set(["#design-layout"]);
  } else if (rawMime.startsWith("audio/")) {
    state.mediaType = "AUDIO"; state.subCategory = "music_bgm"; state.skillTags = new Set(["#sound-sfx"]);
  } else if (rawMime.startsWith("video/")) {
    state.mediaType = "VIDEO"; state.subCategory = "social_viral"; state.skillTags = new Set(["#editing-pacing"]);
  }
  const base64 = await blobToBase64Raw(finalBlob);
  const previewUrl = finalMime.startsWith("image/") ? URL.createObjectURL(finalBlob) : "";
  state.attachedFile = { name: finalName, mime: finalMime, size: finalBlob.size, base64, previewUrl };
  renderAttachedPreview();
  renderCapturePickers();
}

function renderAttachedPreview() {
  const box = $("mediaPreview"), clr = $("clearFileBtn");
  if (!state.attachedFile) { box.classList.add("hidden"); clr.classList.add("hidden"); box.innerHTML = ""; return; }
  const kb = Math.round(state.attachedFile.size / 1024);
  box.innerHTML = `${state.attachedFile.previewUrl ? `<img src="${state.attachedFile.previewUrl}" alt="preview"/>` : ""}<div>📎 <strong>${escapeHtml(state.attachedFile.name)}</strong> (${kb} KB)</div>`;
  box.classList.remove("hidden"); clr.classList.remove("hidden");
}

function renderCapturePickers() {
  const tg = $("captureTypeGrid"); tg.innerHTML = "";
  for (const mt of LUM_TAXONOMY.media_types) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `type-btn ${state.mediaType === mt.id ? "active" : ""}`;
    b.innerHTML = `<span>${mt.icon}</span><span>${mt.label_vi}</span>`;
    b.onclick = () => {
      state.mediaType = mt.id;
      const subs = LUM_TAXONOMY.sub_categories[mt.id] || [];
      state.subCategory = subs[0] ? subs[0].id : "";
      renderCapturePickers();
    };
    tg.appendChild(b);
  }
  const sel = $("captureSubSelect");
  const subs = LUM_TAXONOMY.sub_categories[state.mediaType] || [];
  sel.innerHTML = subs.map((s) => `<option value="${s.id}" ${s.id === state.subCategory ? "selected" : ""}>${escapeHtml(s.label_vi)}</option>`).join("");
  sel.onchange = () => { state.subCategory = sel.value; };

  const cg = $("captureTagGrid"); cg.innerHTML = "";
  for (const tag of LUM_TAXONOMY.skill_tags) {
    const c = document.createElement("button");
    c.type = "button";
    c.className = `chip ${state.skillTags.has(tag.id) ? "active" : ""}`;
    c.textContent = tag.label_vi;
    c.onclick = () => {
      if (state.skillTags.has(tag.id)) state.skillTags.delete(tag.id);
      else state.skillTags.add(tag.id);
      renderCapturePickers();
    };
    cg.appendChild(c);
  }
  const stars = $("captureStars"); stars.innerHTML = "";
  for (let i = 1; i <= 5; i++) {
    const s = document.createElement("button");
    s.type = "button";
    s.className = `star ${i <= state.rating ? "active" : ""}`;
    s.textContent = "★";
    s.onclick = () => { state.rating = i; renderCapturePickers(); };
    stars.appendChild(s);
  }
}

function autoClassifyFromInputs() {
  const url = $("urlInput").value.trim(), title = $("titleInput").value.trim(), text = $("textInput").value.trim();
  $("detectedSource").textContent = LUM_TAXONOMY.detectSource(url);
  if (!state.attachedFile && (url || text)) {
    const g = LUM_TAXONOMY.guessClassification(url, title, text);
    state.mediaType = g.media_type; state.subCategory = g.sub_category; state.skillTags = new Set(g.skill_tags);
    renderCapturePickers();
  }
}

function setupVoiceNote() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const btn = $("voiceBtn");
  if (!SR) { btn.classList.add("hidden"); return; }
  btn.onclick = () => {
    const rec = new SR();
    rec.lang = "vi-VN"; rec.interimResults = false; rec.maxAlternatives = 1;
    btn.classList.add("recording"); btn.textContent = "● Đang nghe...";
    rec.onresult = (e) => {
      const spoken = e.results[0][0].transcript;
      const cur = $("noteInput").value.trim();
      $("noteInput").value = cur ? `${cur} ${spoken}` : spoken;
    };
    rec.onerror = () => {};
    rec.onend = () => { btn.classList.remove("recording"); btn.textContent = "🎤 Nói 3s"; };
    rec.start();
  };
}

function detectDevice() {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent) ? "iPhone-PWA" : (/Android/i.test(navigator.userAgent) ? "Android-PWA" : "Web-PWA");
}

async function handleSave() {
  const btn = $("saveBtn"), st = $("captureStatus");
  const url = $("urlInput").value.trim(), title = $("titleInput").value.trim(), text = $("textInput").value.trim(), note = $("noteInput").value.trim();
  if (!url && !title && !text && !note && !state.attachedFile) {
    return setStatus(st, "Hãy dán link, nhập nội dung hoặc chọn file trước khi lưu.", "err");
  }
  const payload = {
    action: "capture",
    device: detectDevice(),
    url,
    title: title || text.slice(0, 90) || note.slice(0, 90) || (state.attachedFile ? state.attachedFile.name : ""),
    text: text.slice(0, 480),
    full_text: text,
    user_note: note,
    media_type: state.mediaType,
    sub_category: $("captureSubSelect").value,
    skill_tags: Array.from(state.skillTags),
    rating: state.rating
  };
  if (state.attachedFile) {
    payload.file_base64 = state.attachedFile.base64;
    payload.file_mime = state.attachedFile.mime;
    payload.file_name = state.attachedFile.name;
  }
  btn.disabled = true; btn.textContent = "Đang lưu vào Drive..."; setStatus(st, "");
  try {
    const res = await apiPost(payload);
    const dup = res.duplicate ? " (Đã có sẵn — đã cập nhật ghi chú)" : "";
    const driveLink = res.drive_file_url ? ` — <a href="${escapeHtml(res.drive_file_url)}" target="_blank">Mở Drive</a>` : "";
    setStatus(st, `✅ Đã lưu <strong>${escapeHtml(res.id)}</strong>${dup}${driveLink}`, "ok");
    $("urlInput").value = ""; $("titleInput").value = ""; $("noteInput").value = ""; $("textInput").value = ""; $("fileInput").value = "";
    state.attachedFile = null; renderAttachedPreview(); $("sharedNotice").classList.add("hidden");
  } catch (err) {
    const q = loadQueue(); q.push({ payload, at: Date.now() }); saveQueue(q);
    setStatus(st, `⚠️ Lỗi mạng (${escapeHtml(err.message)}). Đã lưu vào hàng chờ offline!`, "err");
  } finally {
    btn.disabled = false; btn.textContent = "⚡ Lưu vào Workspace";
  }
}

/* ---------- Vault Gallery ---------- */
function initVaultFilters() {
  const pills = $("vaultTypePills");
  const all = [{ id: "ALL", label_vi: "Tất cả", icon: "✨" }, ...LUM_TAXONOMY.media_types];
  pills.innerHTML = all.map((m) => `<button type="button" class="pill ${state.vaultFilterMedia === m.id ? "active" : ""}" data-m="${m.id}">${m.icon} ${m.label_vi}</button>`).join("");
  pills.querySelectorAll(".pill").forEach((btn) => {
    btn.onclick = () => { state.vaultFilterMedia = btn.dataset.m; initVaultFilters(); populateFilterSubs(); renderVaultList(); };
  });
  $("filterTag").innerHTML = `<option value="ALL">Mọi kỹ năng</option>` + LUM_TAXONOMY.skill_tags.map((t) => `<option value="${t.id}">${escapeHtml(t.label_vi)}</option>`).join("");
}

function populateFilterSubs() {
  const m = state.vaultFilterMedia;
  let list = [];
  if (m === "ALL") Object.keys(LUM_TAXONOMY.sub_categories).forEach((k) => { list = list.concat(LUM_TAXONOMY.sub_categories[k]); });
  else list = LUM_TAXONOMY.sub_categories[m] || [];
  $("filterSub").innerHTML = `<option value="ALL">Mọi thể loại con</option>` + list.map((s) => `<option value="${s.id}">${escapeHtml(s.label_vi)}</option>`).join("");
}

async function fetchVault() {
  const box = $("vaultList");
  box.innerHTML = `<div class="empty-state">Đang tải dữ liệu Workspace...</div>`;
  try {
    const res = await apiPost({ action: "list", limit: 150 });
    state.vaultItems = res.items || [];
    if (res.user) {
      state.cfg.ownerName = res.user.owner_name;
      state.cfg.workspaceName = res.user.workspace_name;
      state.cfg.role = res.user.role;
      state.cfg.workspaceFolderUrl = res.user.workspace_folder_url || "";
      if (res.user.spreadsheet_url) state.cfg.spreadsheetUrl = res.user.spreadsheet_url;
      if (res.admin_config) {
        state.cfg.joinCode = res.admin_config.join_code;
        state.cfg.allowSelfSignup = res.admin_config.allow_self_signup;
      }
      saveCfg();
    }
    const wss = Array.from(new Set(state.vaultItems.map((i) => i.workspace_name).filter(Boolean)));
    const fWs = $("filterWorkspace");
    const curWs = fWs.value || "ALL";
    fWs.innerHTML = `<option value="ALL">Mọi Workspace</option>` + wss.map((w) => `<option value="${escapeHtml(w)}" ${w === curWs ? "selected" : ""}>${escapeHtml(w)}</option>`).join("");
    renderVaultStats();
    renderVaultList();
  } catch (err) {
    box.innerHTML = `<div class="empty-state">❌ Lỗi tải dữ liệu: ${escapeHtml(err.message)}</div>`;
  }
}

function renderVaultStats() {
  const items = state.vaultItems;
  $("stTotal").textContent = items.length;
  $("stInbox").textContent = items.filter((i) => i.status === "INBOX" || i.status === "MEDIA_READY").length;
  $("stAnalyzed").textContent = items.filter((i) => i.status === "ANALYZED").length;
  $("stDistilled").textContent = items.filter((i) => i.status === "DISTILLED_TO_SKILL").length;
}

function renderVaultList() {
  const box = $("vaultList");
  const q = $("vaultSearch").value.trim().toLowerCase();
  const fSub = $("filterSub").value, fTag = $("filterTag").value.toLowerCase(), fStatus = $("filterStatus").value, fWs = $("filterWorkspace").value;

  const filtered = state.vaultItems.filter((it) => {
    if (state.vaultFilterMedia !== "ALL" && it.media_type !== state.vaultFilterMedia) return false;
    if (fSub !== "ALL" && it.sub_category !== fSub) return false;
    if (fTag !== "ALL" && String(it.skill_tags || "").toLowerCase().indexOf(fTag) === -1) return false;
    if (fStatus !== "ALL" && it.status !== fStatus) return false;
    if (state.cfg.role === "ADMIN" && fWs !== "ALL" && it.workspace_name !== fWs) return false;
    if (q) {
      const hay = `${it.id} ${it.title} ${it.user_note} ${it.text_excerpt} ${it.url} ${it.skill_tags} ${it.source} ${it.workspace_name}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!filtered.length) {
    box.innerHTML = `<div class="empty-state">Không có mục nào khớp bộ lọc.</div>`;
    return;
  }
  box.innerHTML = filtered.map((it) => {
    const tags = String(it.skill_tags || "").split(",").map((s) => s.trim()).filter(Boolean);
    const starsHtml = [1, 2, 3, 4, 5].map((n) => `<button type="button" class="star sm ${n <= (it.rating || 0) ? "active" : ""}" data-id="${escapeHtml(it.id)}" data-rate="${n}">★</button>`).join("");
    return `
      <article class="v-card">
        <div class="v-head">
          <span><strong>${escapeHtml(it.id)}</strong> • ${escapeHtml(it.source || "Web")} • ${escapeHtml(it.workspace_name || it.owner)}</span>
          <span>${escapeHtml((it.created_at || "").slice(0, 16))}</span>
        </div>
        <div class="v-title">${escapeHtml(it.title || "(Không tiêu đề)")}</div>
        ${it.user_note ? `<div class="v-note">💡 ${escapeHtml(it.user_note)}</div>` : ""}
        ${it.text_excerpt ? `<div class="v-excerpt">${escapeHtml(it.text_excerpt.slice(0, 180))}${it.text_excerpt.length > 180 ? "…" : ""}</div>` : ""}
        <div class="v-meta">
          <span class="status-badge ${escapeHtml(it.status)}">${escapeHtml(LUM_TAXONOMY.statuses[it.status] || it.status)}</span>
          <span class="tag-badge">${escapeHtml(it.media_type)} / ${escapeHtml(LUM_TAXONOMY.subLabel(it.media_type, it.sub_category))}</span>
          ${tags.map((t) => `<span class="tag-badge">${escapeHtml(t)}</span>`).join("")}
        </div>
        <div class="v-foot">
          <div class="v-links">
            ${it.url ? `<a href="${escapeHtml(it.url)}" target="_blank">Nguồn ↗</a>` : ""}
            ${it.drive_file_url ? `<a href="${escapeHtml(it.drive_file_url)}" target="_blank">Drive ↗</a>` : ""}
            ${it.insight_card_url ? `<a href="${escapeHtml(it.insight_card_url)}" target="_blank">Insight ↗</a>` : ""}
          </div>
          <div class="stars">${starsHtml}</div>
        </div>
      </article>
    `;
  }).join("");

  box.querySelectorAll(".star[data-id]").forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.dataset.id, rating = Number(btn.dataset.rate);
      try {
        await apiPost({ action: "update", id, rating });
        const target = state.vaultItems.find((x) => x.id === id);
        if (target) target.rating = rating;
        renderVaultList();
      } catch (err) { showToast("Lỗi cập nhật sao: " + err.message); }
    };
  });
}

function switchView(name) {
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
  $(`view-${name}`).classList.add("active");
  const navBtn = document.querySelector(`.nav-btn[data-view="${name}"]`);
  if (navBtn) navBtn.classList.add("active");
  if (name === "vault" && state.vaultItems.length === 0) fetchVault();
}

function initOnboardingHandlers() {
  document.querySelectorAll(".ob-tab").forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll(".ob-tab").forEach((t) => t.classList.remove("active"));
      document.querySelectorAll(".ob-pane").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      $(`ob-${btn.dataset.ob}`).classList.add("active");
      setStatus($("obStatus"), "");
    };
  });

  $("obCancelBtn").onclick = () => hideOnboardingAndGo("capture");

  $("obMemberBtn").onclick = async () => {
    const webhookUrl = $("obMemberUrl").value.trim();
    const owner_name = $("obMemberName").value.trim();
    const workspace_name = $("obMemberWs").value.trim();
    const join_code = $("obJoinCode").value.trim();
    const st = $("obStatus");
    if (!webhookUrl || !owner_name || !workspace_name || !join_code) {
      return setStatus(st, "Vui lòng điền đủ: Tên, Tên Workspace tự đặt, Join Code và Webhook URL.", "err");
    }
    $("obMemberBtn").disabled = true;
    setStatus(st, "Đang tự động khởi tạo Workspace riêng trên Drive...");
    try {
      const d = await postJson(webhookUrl, { action: "onboard_member", owner_name, workspace_name, join_code, device: detectDevice() });
      state.cfg = {
        webhookUrl, token: d.token, ownerName: d.owner_name, workspaceName: d.workspace_name,
        role: d.role, workspaceFolderUrl: d.workspace_folder_url || "", spreadsheetUrl: "", joinCode: join_code, allowSelfSignup: true
      };
      saveCfg();
      showToast(`🎉 Chào mừng ${d.owner_name}! Workspace "${d.workspace_name}" đã sẵn sàng!`);
      hideOnboardingAndGo("capture");
    } catch (err) {
      setStatus(st, `❌ ${escapeHtml(err.message)}`, "err");
    } finally {
      $("obMemberBtn").disabled = false;
    }
  };

  $("obLoginBtn").onclick = async () => {
    const webhookUrl = $("obLoginUrl").value.trim(), token = $("obLoginToken").value.trim(), st = $("obStatus");
    if (!webhookUrl || !token) return setStatus(st, "Điền đủ Webhook URL và Token.", "err");
    $("obLoginBtn").disabled = true; setStatus(st, "Đang kiểm tra kết nối...");
    try {
      const res = await postJson(webhookUrl, { action: "ping", token });
      const u = res.user;
      state.cfg = {
        webhookUrl, token, ownerName: u.owner_name, workspaceName: u.workspace_name, role: u.role,
        workspaceFolderUrl: u.workspace_folder_url || "", spreadsheetUrl: u.spreadsheet_url || "",
        joinCode: (res.admin_config && res.admin_config.join_code) || "",
        allowSelfSignup: res.admin_config ? res.admin_config.allow_self_signup : true
      };
      saveCfg();
      showToast(`✅ Đã kết nối Workspace "${u.workspace_name}"!`);
      hideOnboardingAndGo("capture");
    } catch (err) {
      setStatus(st, `❌ ${escapeHtml(err.message)}`, "err");
    } finally {
      $("obLoginBtn").disabled = false;
    }
  };

  $("obAdminBtn").onclick = async () => {
    const webhookUrl = $("obAdminUrl").value.trim(), owner_name = $("obAdminName").value.trim(), workspace_name = $("obAdminWs").value.trim();
    const join_code = $("obAdminJoinCode").value.trim() || "LUM2026";
    const st = $("obStatus");
    if (!webhookUrl || !owner_name || !workspace_name) return setStatus(st, "Điền đủ Webhook URL, Tên chủ kho và Tên Workspace gốc.", "err");
    $("obAdminBtn").disabled = true; setStatus(st, "Đang tự dựng cây thư mục Drive & bảng Google Sheet...");
    try {
      const d = await postJson(webhookUrl, { action: "onboard_admin", owner_name, workspace_name, join_code });
      state.cfg = {
        webhookUrl, token: d.token, ownerName: d.owner_name, workspaceName: d.workspace_name, role: d.role,
        workspaceFolderUrl: d.workspace_folder_url || "", spreadsheetUrl: d.spreadsheet_url || "",
        joinCode: d.join_code, allowSelfSignup: true
      };
      saveCfg();
      showToast(`🏗️ Đã tự dựng kho "${d.workspace_name}" thành công!`);
      hideOnboardingAndGo("capture");
    } catch (err) {
      setStatus(st, `❌ ${escapeHtml(err.message)}`, "err");
    } finally {
      $("obAdminBtn").disabled = false;
    }
  };
}

async function handleIncomingInputs() {
  // 1) #join= link for brand-new users (they pick their OWN Workspace Name!)
  const join = LUM_TAXONOMY.parseJoinHash(location.hash);
  if (join) {
    history.replaceState(null, "", location.pathname + location.search);
    $("obMemberUrl").value = join.webhookUrl || "";
    $("obJoinCode").value = join.joinCode || "";
    showOnboarding(isConfigured(), "member");
    showToast("👋 Bạn được mời tạo Workspace riêng! Điền Tên & Tên Workspace của bạn rồi bấm nút.");
    return;
  }

  // 2) #setup= link for syncing an existing user's own devices
  const setup = LUM_TAXONOMY.parseSetupHash(location.hash);
  if (setup) {
    state.cfg = {
      ...state.cfg,
      webhookUrl: setup.webhookUrl,
      token: setup.token,
      ownerName: setup.ownerName || "",
      workspaceName: setup.workspaceName || "LUM_LEARN_SKILL"
    };
    saveCfg();
    history.replaceState(null, "", location.pathname + location.search);
    showToast(`🎉 Đã tự động đồng bộ Workspace "${state.cfg.workspaceName}"!`);
    hideOnboardingAndGo("capture");
    try {
      const res = await apiPost({ action: "ping" });
      state.cfg.ownerName = res.user.owner_name;
      state.cfg.workspaceName = res.user.workspace_name;
      state.cfg.role = res.user.role;
      state.cfg.workspaceFolderUrl = res.user.workspace_folder_url || "";
      if (res.user.spreadsheet_url) state.cfg.spreadsheetUrl = res.user.spreadsheet_url;
      if (res.admin_config) { state.cfg.joinCode = res.admin_config.join_code; state.cfg.allowSelfSignup = res.admin_config.allow_self_signup; }
      saveCfg();
    } catch (_) {}
    return;
  }

  // 3) Unconfigured first run -> open Auto-Onboarding Wizard!
  if (!isConfigured()) {
    showOnboarding(false, "member");
    return;
  }

  // 4) Android Share Target incoming payload
  const params = new URLSearchParams(location.search);
  if (params.get("shared") === "1") {
    const shared = await readAndClearSharedPayload();
    if (shared) {
      $("sharedNotice").classList.remove("hidden");
      const rawText = shared.text || "";
      let extractedUrl = shared.url || "";
      if (!extractedUrl) { const m = rawText.match(/https?:\/\/\S+/); if (m) extractedUrl = m[0]; }
      $("urlInput").value = extractedUrl;
      $("titleInput").value = shared.title || "";
      $("textInput").value = rawText.replace(extractedUrl, "").trim();
      if (shared.media && shared.media.blob) await attachMediaFile(shared.media.blob, shared.media.name || "shared_file");
      autoClassifyFromInputs();
    }
    history.replaceState(null, "", location.pathname);
  } else if (params.get("url") || params.get("text") || params.get("title")) {
    $("urlInput").value = params.get("url") || "";
    $("titleInput").value = params.get("title") || "";
    $("textInput").value = params.get("text") || "";
    autoClassifyFromInputs();
    $("sharedNotice").classList.remove("hidden");
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  loadCfg();
  syncUiWithConfig();
  updateQueueBadges();
  renderCapturePickers();
  initVaultFilters();
  populateFilterSubs();
  setupVoiceNote();
  initOnboardingHandlers();

  document.querySelectorAll(".nav-btn").forEach((btn) => { btn.onclick = () => switchView(btn.dataset.view); });
  $("urlInput").addEventListener("change", autoClassifyFromInputs);
  $("pasteUrlBtn").onclick = async () => {
    try {
      const txt = await navigator.clipboard.readText();
      if (txt) {
        const m = txt.match(/https?:\/\/\S+/);
        if (m) $("urlInput").value = m[0]; else $("textInput").value = txt;
        autoClassifyFromInputs();
      }
    } catch (_) { showToast("Anh dán trực tiếp vào ô nhé."); }
  };
  $("fileInput").addEventListener("change", async (e) => { const f = e.target.files && e.target.files[0]; if (f) await attachMediaFile(f, f.name); });
  $("clearFileBtn").onclick = () => { state.attachedFile = null; $("fileInput").value = ""; renderAttachedPreview(); };

  $("saveBtn").onclick = handleSave;
  $("refreshVaultBtn").onclick = fetchVault;
  $("vaultSearch").addEventListener("input", renderVaultList);
  $("filterSub").addEventListener("change", renderVaultList);
  $("filterTag").addEventListener("change", renderVaultList);
  $("filterStatus").addEventListener("change", renderVaultList);
  $("filterWorkspace").addEventListener("change", renderVaultList);

  $("retryQueueBtn").onclick = async () => {
    const q = loadQueue(), remain = [];
    let okCount = 0;
    for (const item of q) { try { await apiPost(item.payload); okCount++; } catch (_) { remain.push(item); } }
    saveQueue(remain);
    showToast(`Đã gửi lại ${okCount} mục (còn ${remain.length} mục chờ).`);
    if (okCount > 0) fetchVault();
  };

  $("renameWsBtn").onclick = async () => {
    const newName = $("renameWsInput").value.trim(), st = $("renameStatus");
    if (!newName) return setStatus(st, "Nhập tên Workspace mới.", "err");
    setStatus(st, "Đang đổi tên...");
    try {
      const res = await apiPost({ action: "rename_workspace", workspace_name: newName });
      state.cfg.workspaceName = res.workspace_name;
      if (res.workspace_folder_url) state.cfg.workspaceFolderUrl = res.workspace_folder_url;
      saveCfg();
      setStatus(st, `✅ Đã đổi tên thành <strong>${escapeHtml(res.workspace_name)}</strong>`, "ok");
    } catch (err) { setStatus(st, `❌ ${escapeHtml(err.message)}`, "err"); }
  };

  $("syncSelfBtn").onclick = () => {
    const base = location.origin + location.pathname;
    const url = LUM_TAXONOMY.buildSetupUrl(base, state.cfg.webhookUrl, state.cfg.token, state.cfg.ownerName, state.cfg.workspaceName);
    $("syncSelfText").textContent = url;
    $("syncSelfOut").classList.remove("hidden");
  };
  $("copySyncSelfBtn").onclick = async () => {
    try { await navigator.clipboard.writeText($("syncSelfText").textContent); showToast("✅ Đã copy link đồng bộ!"); } catch (_) {}
  };

  $("switchWsBtn").onclick = () => showOnboarding(true, "member");

  $("admSaveBtn").onclick = async () => {
    const st = $("admStatus");
    try {
      const res = await apiPost({
        action: "admin_settings",
        join_code: $("admJoinCode").value.trim(),
        allow_self_signup: $("admAllowSignup").checked
      });
      state.cfg.joinCode = res.join_code;
      state.cfg.allowSelfSignup = res.allow_self_signup;
      saveCfg();
      setStatus(st, `✅ Đã lưu Join Code: <strong>${escapeHtml(res.join_code)}</strong>`, "ok");
    } catch (err) { setStatus(st, `❌ ${escapeHtml(err.message)}`, "err"); }
  };

  $("makeJoinLinkBtn").onclick = () => {
    const base = location.origin + location.pathname;
    const url = LUM_TAXONOMY.buildJoinUrl(base, state.cfg.webhookUrl, state.cfg.joinCode || "LUM2026");
    $("inviteUrlText").textContent = url;
    $("inviteOutBox").classList.remove("hidden");
  };
  $("copyInviteBtn").onclick = async () => {
    try { await navigator.clipboard.writeText($("inviteUrlText").textContent); showToast("✅ Đã copy Link Mời người mới (#join=)!"); } catch (_) {}
  };

  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); state.deferredInstallPrompt = e; $("installBtn").classList.remove("hidden");
  });
  $("installBtn").onclick = async () => {
    if (!state.deferredInstallPrompt) return;
    state.deferredInstallPrompt.prompt();
    await state.deferredInstallPrompt.userChoice;
    state.deferredInstallPrompt = null; $("installBtn").classList.add("hidden");
  };

  await handleIncomingInputs();
});
