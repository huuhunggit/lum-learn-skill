/*
 * Optional direct Google Identity Services (OAuth Drive Picker) helper.
 * Active automatically if LUM_DEFAULT_CONFIG.googleClientId is configured later;
 * otherwise LỤM LEARN SKILL uses seamless Gmail OTP + Apps Script Drive extraction.
 */
(function (root) {
  root.LUM_GDRIVE_DIRECT = {
    isEnabled() {
      const cfg = root.LUM_DEFAULT_CONFIG || {};
      return Boolean(cfg.googleClientId && String(cfg.googleClientId).trim());
    },
    async listRootFolders(accessToken) {
      const q = encodeURIComponent("mimeType='application/vnd.google-apps.folder' and trashed=false and 'root' in parents");
      const resp = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,webViewLink)&pageSize=40`, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (!resp.ok) throw new Error(`Google Drive API HTTP ${resp.status}`);
      const data = await resp.json();
      return (data.files || []).map((f) => ({ id: f.id, name: f.name, url: f.webViewLink || "", is_current: false }));
    }
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
