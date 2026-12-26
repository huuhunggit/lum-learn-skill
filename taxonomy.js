/* LỤM LEARN SKILL v2.0 — Shared Taxonomy & Invite Hash Codec (PWA) */
(function (root) {
  const LUM_TAXONOMY = {
    app_name: "LUM_LEARN_SKILL",
    media_types: [
      { id: "VIDEO", label_vi: "Video", icon: "🎬" },
      { id: "IMAGE", label_vi: "Hình ảnh", icon: "🖼️" },
      { id: "TEXT", label_vi: "Bài viết", icon: "📝" },
      { id: "AUDIO", label_vi: "Nhạc / SFX", icon: "🎵" }
    ],
    sub_categories: {
      TEXT: [
        { id: "facebook_post", label_vi: "Bài viết Facebook", default_skill_tag: "#hook-title" },
        { id: "title_headline", label_vi: "Tiêu đề / Headline", default_skill_tag: "#hook-title" },
        { id: "script_hook", label_vi: "Kịch bản / Hook", default_skill_tag: "#storytelling" },
        { id: "article_blog", label_vi: "Bài blog / Phân tích", default_skill_tag: "#storytelling" },
        { id: "prompt_ai", label_vi: "Prompt AI", default_skill_tag: "#ai-prompt" },
        { id: "strategy_framework", label_vi: "Tư duy / Chiến lược", default_skill_tag: "#viral-strategy" }
      ],
      VIDEO: [
        { id: "trailer", label_vi: "Trailer phim / Teaser", default_skill_tag: "#editing-pacing" },
        { id: "film_cinema", label_vi: "Phim / Điện ảnh", default_skill_tag: "#cinematography-color" },
        { id: "tvc_commercial", label_vi: "TVC / Quảng cáo", default_skill_tag: "#editing-pacing" },
        { id: "mv", label_vi: "Music Video (MV)", default_skill_tag: "#cinematography-color" },
        { id: "youtube", label_vi: "Video YouTube", default_skill_tag: "#storytelling" },
        { id: "tiktok_reels_shorts", label_vi: "TikTok / Reels / Shorts", default_skill_tag: "#hook-title" },
        { id: "social_viral", label_vi: "Video Social Viral", default_skill_tag: "#viral-strategy" },
        { id: "motion_vfx", label_vi: "Motion Graphics / VFX", default_skill_tag: "#editing-pacing" }
      ],
      IMAGE: [
        { id: "thumbnail", label_vi: "Thumbnail", default_skill_tag: "#design-layout" },
        { id: "poster_keyvisual", label_vi: "Poster / Key Visual", default_skill_tag: "#design-layout" },
        { id: "layout_ui", label_vi: "Layout / Giao diện UI", default_skill_tag: "#design-layout" },
        { id: "typography", label_vi: "Typography / Font chữ", default_skill_tag: "#design-layout" },
        { id: "color_lighting", label_vi: "Màu sắc / Ánh sáng", default_skill_tag: "#cinematography-color" },
        { id: "carousel_social", label_vi: "Carousel MXH", default_skill_tag: "#storytelling" },
        { id: "archviz_3d", label_vi: "Diễn họa 3D / Kiến trúc", default_skill_tag: "#cinematography-color" },
        { id: "ai_reference", label_vi: "Ảnh tham khảo AI", default_skill_tag: "#ai-prompt" }
      ],
      AUDIO: [
        { id: "music_bgm", label_vi: "Nhạc nền (BGM)", default_skill_tag: "#sound-sfx" },
        { id: "music_cinematic", label_vi: "Nhạc điện ảnh / Trailer", default_skill_tag: "#sound-sfx" },
        { id: "sfx_impact_riser", label_vi: "SFX Impact / Riser", default_skill_tag: "#sound-sfx" },
        { id: "sfx_transition_whoosh", label_vi: "SFX Chuyển cảnh / Whoosh", default_skill_tag: "#sound-sfx" },
        { id: "sfx_foley_ambience", label_vi: "SFX Foley / Môi trường", default_skill_tag: "#sound-sfx" },
        { id: "voice_reference", label_vi: "Giọng đọc / Voice Ref", default_skill_tag: "#sound-sfx" }
      ]
    },
    skill_tags: [
      { id: "#hook-title", label_vi: "Hook / Tiêu đề" },
      { id: "#storytelling", label_vi: "Kể chuyện / Kịch bản" },
      { id: "#editing-pacing", label_vi: "Nhịp dựng / Chuyển cảnh" },
      { id: "#cinematography-color", label_vi: "Góc máy / Màu / Ánh sáng" },
      { id: "#design-layout", label_vi: "Design / Bố cục / Font" },
      { id: "#sound-sfx", label_vi: "Nhạc / SFX / Âm thanh" },
      { id: "#ai-prompt", label_vi: "Prompt AI" },
      { id: "#viral-strategy", label_vi: "Tư duy / Viral" }
    ],
    statuses: {
      INBOX: "Mới lưu",
      MEDIA_READY: "Đã sơ chế",
      ANALYZED: "Đã phân tích",
      DISTILLED_TO_SKILL: "Đã vào Skill",
      ARCHIVED: "Lưu trữ"
    },
    detectSource(url) {
      const u = String(url || "").toLowerCase();
      if (/(facebook\.com|fb\.watch|fb\.com)/.test(u)) return "Facebook";
      if (/(youtube\.com|youtu\.be)/.test(u)) return "YouTube";
      if (/(tiktok\.com|vt\.tiktok\.com)/.test(u)) return "TikTok";
      if (/(pinterest\.|pin\.it)/.test(u)) return "Pinterest";
      if (/(instagram\.com|instagr\.am)/.test(u)) return "Instagram";
      if (/threads\.net/.test(u)) return "Threads";
      return u ? "Web" : "Direct";
    },
    guessClassification(url, title, text) {
      const u = String(url || "").toLowerCase();
      const hay = `${title || ""} ${text || ""}`.toLowerCase();
      if (/(youtube\.com\/shorts|tiktok\.com|facebook\.com\/reel|instagram\.com\/reel)/.test(u)) {
        return { media_type: "VIDEO", sub_category: "tiktok_reels_shorts", skill_tags: ["#hook-title"] };
      }
      if (/(youtube\.com\/watch|youtu\.be)/.test(u)) {
        if (/trailer|teaser/.test(hay)) return { media_type: "VIDEO", sub_category: "trailer", skill_tags: ["#editing-pacing"] };
        if (/\bmv\b|music video|official video/.test(hay)) return { media_type: "VIDEO", sub_category: "mv", skill_tags: ["#cinematography-color"] };
        if (/tvc|commercial|quảng cáo/.test(hay)) return { media_type: "VIDEO", sub_category: "tvc_commercial", skill_tags: ["#editing-pacing"] };
        return { media_type: "VIDEO", sub_category: "youtube", skill_tags: ["#storytelling"] };
      }
      if (/(pinterest\.|pin\.it)/.test(u)) {
        return { media_type: "IMAGE", sub_category: "poster_keyvisual", skill_tags: ["#design-layout"] };
      }
      if (/(facebook\.com|fb\.com|threads\.net)/.test(u)) {
        if (/fb\.watch|\/videos\/|\/reel/.test(u)) {
          return { media_type: "VIDEO", sub_category: "social_viral", skill_tags: ["#hook-title"] };
        }
        return { media_type: "TEXT", sub_category: "facebook_post", skill_tags: ["#hook-title"] };
      }
      if (/\.(mp3|wav|m4a|flac|ogg)(\?|$)/.test(u) || /sfx|whoosh|riser|sound effect/.test(hay)) {
        return { media_type: "AUDIO", sub_category: "sfx_transition_whoosh", skill_tags: ["#sound-sfx"] };
      }
      if (/\.(jpg|jpeg|png|webp|gif)(\?|$)/.test(u)) {
        return { media_type: "IMAGE", sub_category: "ai_reference", skill_tags: ["#design-layout"] };
      }
      return { media_type: "TEXT", sub_category: "article_blog", skill_tags: ["#storytelling"] };
    },
    subLabel(mediaType, subId) {
      const list = this.sub_categories[mediaType] || [];
      const found = list.find((s) => s.id === subId);
      return found ? found.label_vi : subId;
    },
    _encodeObj(obj) {
      return btoa(unescape(encodeURIComponent(JSON.stringify(obj))))
        .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    },
    _decodeStr(b64url) {
      let b64 = b64url.replace(/-/g, "+").replace(/_/g, "/");
      while (b64.length % 4) b64 += "=";
      return JSON.parse(decodeURIComponent(escape(atob(b64))));
    },
    buildJoinUrl(pwaBaseUrl, webhookUrl, joinCode) {
      const base = String(pwaBaseUrl || "").trim().replace(/#.*$/, "");
      return `${base}#join=${this._encodeObj({ webhookUrl: String(webhookUrl || "").trim(), joinCode: String(joinCode || "").trim() })}`;
    },
    buildSetupUrl(pwaBaseUrl, webhookUrl, token, ownerName, workspaceName) {
      const base = String(pwaBaseUrl || "").trim().replace(/#.*$/, "");
      return `${base}#setup=${this._encodeObj({
        webhookUrl: String(webhookUrl || "").trim(),
        token: String(token || "").trim(),
        ownerName: String(ownerName || "").trim(),
        workspaceName: String(workspaceName || "").trim()
      })}`;
    },
    parseJoinHash(hash) {
      const m = String(hash || "").match(/#join=([A-Za-z0-9_-]+)/);
      if (!m) return null;
      try {
        const obj = this._decodeStr(m[1]);
        if (obj && obj.webhookUrl) return obj;
      } catch (_) {}
      return null;
    },
    parseSetupHash(hash) {
      const m = String(hash || "").match(/#setup=([A-Za-z0-9_-]+)/);
      if (!m) return null;
      try {
        const obj = this._decodeStr(m[1]);
        if (obj && obj.webhookUrl && obj.token) return obj;
      } catch (_) {}
      return null;
    }
  };
  root.LUM_TAXONOMY = LUM_TAXONOMY;
})(typeof globalThis !== "undefined" ? globalThis : this);
