/* LỤM LEARN SKILL v4.0 — Shared Smart Classifier, Title Builder & Error Diagnostics */
(function (root) {
  const GENERIC_TITLES = /^(facebook|log in|login|home|watch|reel|reels|video|youtube|tiktok|pinterest|instagram|threads|x|twitter|untitled|new tab|tab mới|trang chủ|thông báo)$/i;

  const SKILL_MAP = {
    "#hook-title": "hung-hook-copywriting",
    "#storytelling": "hung-hook-copywriting",
    "#editing-pacing": "hung-video-editing-craft",
    "#cinematography-color": "hung-cinematography-lighting",
    "#design-layout": "hung-visual-design-taste",
    "#ai-prompt": "hung-visual-design-taste",
    "#sound-sfx": "hung-sound-sfx-craft",
    "#viral-strategy": "hung-viral-strategy"
  };

  const MEDIA_LABELS = {
    VIDEO: "Video",
    IMAGE: "Ảnh tham khảo",
    AUDIO: "Âm thanh / SFX",
    TEXT: "Bài viết"
  };

  const SUB_LABELS = {
    facebook_post: "Bài Facebook",
    title_headline: "Hook & Tiêu đề",
    script_hook: "Kịch bản / Hook",
    article_blog: "Phân tích / Blog",
    prompt_ai: "Prompt AI",
    strategy_framework: "Chiến lược / Tư duy",
    trailer: "Trailer / Teaser",
    film_cinema: "Phim / Điện ảnh",
    tvc_commercial: "TVC / Quảng cáo",
    mv: "Music Video",
    youtube: "YouTube",
    tiktok_reels_shorts: "Reels / Shorts / TikTok",
    social_viral: "Video Social",
    motion_vfx: "Motion / VFX",
    thumbnail: "Thumbnail",
    poster_keyvisual: "Poster / Key Visual",
    layout_ui: "UI / Layout",
    typography: "Typography / Font",
    color_lighting: "Màu & Ánh sáng",
    carousel_social: "Carousel / Infographic",
    archviz_3d: "ArchViz 3D / Kiến trúc",
    ai_reference: "Design / Tham khảo AI",
    music_bgm: "Nhạc nền BGM",
    music_cinematic: "Nhạc điện ảnh / Trailer",
    sfx_impact_riser: "SFX Impact / Riser",
    sfx_transition_whoosh: "SFX Chuyển cảnh",
    sfx_foley_ambience: "SFX Foley / Môi trường",
    voice_reference: "Giọng đọc / Voice Ref"
  };

  function detectSource(url) {
    if (root.LUM_TAXONOMY && typeof root.LUM_TAXONOMY.detectSource === "function") {
      return root.LUM_TAXONOMY.detectSource(url);
    }
    const u = String(url || "").toLowerCase();
    if (/(facebook\.com|fb\.watch|fb\.com)/.test(u)) return "Facebook";
    if (/(youtube\.com|youtu\.be)/.test(u)) return "YouTube";
    if (/(tiktok\.com|vt\.tiktok\.com)/.test(u)) return "TikTok";
    if (/(pinterest\.|pin\.it)/.test(u)) return "Pinterest";
    if (/(instagram\.com|instagr\.am)/.test(u)) return "Instagram";
    if (/threads\.net/.test(u)) return "Threads";
    return u ? "Web" : "Direct";
  }

  function cleanTitleText(raw) {
    let s = String(raw || "")
      .replace(/[\r\n\t]+/g, " ")
      .replace(/\s{2,}/g, " ")
      .trim();
    if (!s) return "";
    // Strip unread notification counter like "(2) Facebook" or "(12) YouTube"
    s = s.replace(/^\(\d+\+?\)\s*/, "");
    // Strip trailing platform suffix like " - YouTube", " | Facebook", " • TikTok"
    s = s.replace(/\s*[-|•–—]\s*(Facebook|YouTube|TikTok|Pinterest|Instagram|Threads|X|Twitter)\s*$/i, "");
    // Also strip leading "Facebook - " or "Log in to Facebook"
    s = s.replace(/^(Facebook|YouTube|TikTok|Pinterest|Instagram)\s*[-|•–—]\s*/i, "");
    s = s.replace(/\s{2,}/g, " ").trim();
    if (GENERIC_TITLES.test(s) || /^https?:\/\/\S+$/i.test(s)) return "";
    return s;
  }

  function truncateWordBoundary(text, maxLen) {
    const s = String(text || "").replace(/\s+/g, " ").trim();
    if (s.length <= maxLen) return s;
    const sliced = s.slice(0, maxLen - 1);
    const lastSpace = sliced.lastIndexOf(" ");
    if (lastSpace > Math.floor(maxLen * 0.55)) {
      return sliced.slice(0, lastSpace).replace(/[,;:.\-–—]+$/, "").trim() + "…";
    }
    return sliced.trim() + "…";
  }

  function pickFirstUsefulLine(text) {
    const lines = String(text || "")
      .replace(/\r/g, "")
      .split("\n")
      .map((l) => cleanTitleText(l))
      .filter((l) => l.length >= 6 && !/^(xem thêm|see more|thích|bình luận|chia sẻ|theo dõi|follow|#\S+)$/i.test(l));
    if (!lines.length) return "";
    const first = lines[0];
    // Prefer first sentence if it's reasonably short
    const sentMatch = first.match(/^(.{12,82}?[.!?…])(\s|$)/);
    return sentMatch ? sentMatch[1].trim() : first;
  }

  function isGenericAuthor(author) {
    const a = String(author || "").trim();
    return !a || a.length < 2 || GENERIC_TITLES.test(a) || /^https?:/i.test(a);
  }

  function generateSmartTitle(opts) {
    const o = opts || {};
    const source = o.source || detectSource(o.url || "");
    const mediaType = String(o.mediaType || "TEXT").toUpperCase();
    const subCategory = String(o.subCategory || "").toLowerCase();
    const author = isGenericAuthor(o.author) ? "" : cleanTitleText(o.author).slice(0, 32);
    const cleanRaw = cleanTitleText(o.rawTitle || "");
    const cleanAlt = cleanTitleText(o.alt || "");
    const textLine = pickFirstUsefulLine(o.text || "");

    // Prefer strong text hook when raw title is missing or noisy/generic, or for TEXT selection/posts
    let core = "";
    if (mediaType === "TEXT" && textLine) {
      core = textLine;
    } else if (cleanRaw && !/^image|img_|screenshot|capture|photo|dsc_|pxl_/i.test(cleanRaw)) {
      core = cleanRaw;
    } else if (textLine) {
      core = textLine;
    } else if (cleanAlt && cleanAlt.length >= 6 && !/^may be an image|^có thể là hình ảnh|^no photo description/i.test(cleanAlt)) {
      core = cleanAlt;
    }

    if (core) {
      let titled = truncateWordBoundary(core, 82);
      if (author && titled.length < 56 && titled.toLowerCase().indexOf(author.toLowerCase()) === -1) {
        titled = truncateWordBoundary(`${titled} (${author})`, 82);
      }
      return titled;
    }

    const subLabel = SUB_LABELS[subCategory] || MEDIA_LABELS[mediaType] || "Tư liệu";
    const originLabel = source && source !== "Direct" ? source : "";
    const parts = [subLabel];
    if (author) parts.push(author);
    else if (originLabel) parts.push(originLabel);
    return truncateWordBoundary(parts.join(" — "), 82);
  }

  function addTag(set, tag) {
    if (tag && set.size < 3) set.add(tag);
  }

  function classifyContent(input) {
    const o = input || {};
    const url = String(o.url || "").trim();
    const urlLower = url.toLowerCase();
    const source = o.source || detectSource(url);
    const rawTitle = String(o.title || "").trim();
    const text = String(o.text || "").trim();
    const alt = String(o.alt || "").trim();
    const author = String(o.author || "").trim();
    const hay = `${rawTitle} ${text} ${alt} ${url}`.toLowerCase();

    // 1. Determine Media Type (respect explicit right-click/extracted hint first)
    const validMedia = ["VIDEO", "IMAGE", "AUDIO", "TEXT"];
    let mediaType = String(o.mediaTypeHint || "").trim().toUpperCase();
    if (validMedia.indexOf(mediaType) === -1) {
      if (o.hasAudio || /\.(mp3|wav|m4a|flac|ogg|aac)(\?|$)/i.test(urlLower)) {
        mediaType = "AUDIO";
      } else if (
        o.hasVideo ||
        /(youtube\.com\/(watch|shorts)|youtu\.be|tiktok\.com|vt\.tiktok\.com|facebook\.com\/(reel|watch|.*\/videos\/)|fb\.watch|instagram\.com\/reel)/i.test(urlLower) ||
        /\.(mp4|mov|webm|mkv)(\?|$)/i.test(urlLower)
      ) {
        mediaType = "VIDEO";
      } else if (
        o.hasImage ||
        /(pinterest\.|pin\.it)/i.test(urlLower) ||
        /\.(jpg|jpeg|png|webp|gif|avif)(\?|$)/i.test(urlLower)
      ) {
        mediaType = "IMAGE";
      } else if (/\bsfx\b|sound effect|whoosh|riser|bgm|nhạc nền/i.test(hay) && !text.length) {
        mediaType = "AUDIO";
      } else {
        mediaType = "TEXT";
      }
    }

    // 2. Determine Sub-Category (all 28 sub_categories covered)
    let subCategory = String(o.subHint || "").trim().toLowerCase();
    const knownSub = Object.prototype.hasOwnProperty.call(SUB_LABELS, subCategory);
    if (!knownSub) {
      if (mediaType === "TEXT") {
        if (/\b(prompt|midjourney|veo|kling|seedance|seedream|nano banana|claude|chatgpt|codex|antigravity|workflow|agent|gpt-)\b/i.test(hay)) {
          subCategory = "prompt_ai";
        } else if (/tiêu đề|headline|\bhook\b|giật tít|\bctr\b|view cao|thu hút click|3s đầu|3 giây đầu/i.test(hay)) {
          subCategory = "title_headline";
        } else if (/kịch bản|\bscript\b|storytelling|mở đầu|thoại|lời dẫn|cấu trúc kể/i.test(hay)) {
          subCategory = "script_hook";
        } else if (/chiến lược|tư duy|\bviral\b|thuật toán|xây kênh|kiếm tiền|growth|marketing|phân phối|monetiz/i.test(hay)) {
          subCategory = "strategy_framework";
        } else if (source === "Facebook" || source === "Threads") {
          subCategory = "facebook_post";
        } else {
          subCategory = "article_blog";
        }
      } else if (mediaType === "VIDEO") {
        if (/\b(trailer|teaser)\b/i.test(hay)) {
          subCategory = "trailer";
        } else if (/\bmv\b|music video|official video|official mv/i.test(hay)) {
          subCategory = "mv";
        } else if (/\btvc\b|quảng cáo|commercial|brand film/i.test(hay)) {
          subCategory = "tvc_commercial";
        } else if (/điện ảnh|cinema|cinematic|anamorphic|color grading|short film|phim ngắn|grade màu|chỉnh màu/i.test(hay)) {
          subCategory = "film_cinema";
        } else if (/\bvfx\b|\bmotion\b|\b3d\b|after effects|blender|houdini|\bcgi\b|transition|chuyển cảnh|keyframe/i.test(hay)) {
          subCategory = "motion_vfx";
        } else if (/(youtube\.com\/shorts|tiktok\.com|vt\.tiktok\.com|facebook\.com\/reel|instagram\.com\/reel)/i.test(urlLower)) {
          subCategory = "tiktok_reels_shorts";
        } else if (/(youtube\.com\/watch|youtu\.be)/i.test(urlLower)) {
          subCategory = "youtube";
        } else {
          subCategory = "social_viral";
        }
      } else if (mediaType === "IMAGE") {
        if (/thumbnail|\bthumb\b/i.test(hay)) {
          subCategory = "thumbnail";
        } else if (/3ds max|corona|archviz|diễn họa|nội thất|kiến trúc|bất động sản|bđs|mặt bằng|phối cảnh/i.test(hay)) {
          subCategory = "archviz_3d";
        } else if (/typography|\bfont\b|kiểu chữ|lettering|typeface/i.test(hay)) {
          subCategory = "typography";
        } else if (/màu sắc|bảng màu|palette|lighting|ánh sáng|\blut\b|color/i.test(hay)) {
          subCategory = "color_lighting";
        } else if (/carousel|\bslide\b|infographic/i.test(hay)) {
          subCategory = "carousel_social";
        } else if (/\bui\b|\bux\b|dashboard|landing page|website|layout|\bapp\b|figma|web design|giao diện/i.test(hay)) {
          subCategory = "layout_ui";
        } else if (/poster|key visual|billboard|keyvisual/i.test(hay) || source === "Pinterest") {
          subCategory = "poster_keyvisual";
        } else {
          subCategory = "ai_reference";
        }
      } else if (mediaType === "AUDIO") {
        if (/impact|riser|boom|\bhit\b|sub drop|stinger/i.test(hay)) {
          subCategory = "sfx_impact_riser";
        } else if (/whoosh|swoosh|transition|chuyển cảnh|\bsfx\b|sound effect/i.test(hay)) {
          subCategory = "sfx_transition_whoosh";
        } else if (/foley|ambience|ambient|môi trường|rain|wind|footstep|tiếng mưa|tiếng gió/i.test(hay)) {
          subCategory = "sfx_foley_ambience";
        } else if (/trailer music|\bepic\b|orchestral|cinematic|nhạc điện ảnh/i.test(hay)) {
          subCategory = "music_cinematic";
        } else if (/\bvoice\b|giọng đọc|narration|\btts\b|voiceover|lồng tiếng/i.test(hay)) {
          subCategory = "voice_reference";
        } else {
          subCategory = "music_bgm";
        }
      }
    }

    // 3. Assign 1–3 relevant skill tags
    const tags = new Set();
    const defaultBySub = {
      facebook_post: "#hook-title",
      title_headline: "#hook-title",
      script_hook: "#storytelling",
      article_blog: "#storytelling",
      prompt_ai: "#ai-prompt",
      strategy_framework: "#viral-strategy",
      trailer: "#editing-pacing",
      film_cinema: "#cinematography-color",
      tvc_commercial: "#editing-pacing",
      mv: "#cinematography-color",
      youtube: "#storytelling",
      tiktok_reels_shorts: "#hook-title",
      social_viral: "#viral-strategy",
      motion_vfx: "#editing-pacing",
      thumbnail: "#design-layout",
      poster_keyvisual: "#design-layout",
      layout_ui: "#design-layout",
      typography: "#design-layout",
      color_lighting: "#cinematography-color",
      carousel_social: "#storytelling",
      archviz_3d: "#cinematography-color",
      ai_reference: "#ai-prompt",
      music_bgm: "#sound-sfx",
      music_cinematic: "#sound-sfx",
      sfx_impact_riser: "#sound-sfx",
      sfx_transition_whoosh: "#sound-sfx",
      sfx_foley_ambience: "#sound-sfx",
      voice_reference: "#sound-sfx"
    };
    addTag(tags, defaultBySub[subCategory] || "#storytelling");

    if (/\b(prompt|midjourney|veo|kling|seedance|seedream|claude|chatgpt|codex|antigravity|ai agent)\b/i.test(hay)) addTag(tags, "#ai-prompt");
    if (/tiêu đề|headline|\bhook\b|giật tít|view cao|\bctr\b/i.test(hay)) addTag(tags, "#hook-title");
    if (/kịch bản|storytelling|kể chuyện|mở đầu/i.test(hay)) addTag(tags, "#storytelling");
    if (/chuyển cảnh|nhịp dựng|pacing|transition|trailer|teaser|tvc/i.test(hay)) addTag(tags, "#editing-pacing");
    if (/màu|ánh sáng|lighting|lut|anamorphic|cinematic|archviz|điện ảnh/i.test(hay)) addTag(tags, "#cinematography-color");
    if (/design|bố cục|layout|font|typography|poster|thumbnail|\bui\b|\bux\b/i.test(hay)) addTag(tags, "#design-layout");
    if (/\bsfx\b|whoosh|riser|impact|foley|nhạc|\bbgm\b|âm thanh/i.test(hay)) addTag(tags, "#sound-sfx");
    if (/viral|chiến lược|tư duy|thuật toán|growth|view|tăng trưởng/i.test(hay)) addTag(tags, "#viral-strategy");

    const skillTags = Array.from(tags);
    const targetSkill = SKILL_MAP[skillTags[0]] || "hung-hook-copywriting";

    const smartTitle = generateSmartTitle({
      url,
      rawTitle,
      text,
      mediaType,
      subCategory,
      source,
      author,
      alt
    });

    const summaryLabel = `${MEDIA_LABELS[mediaType] || mediaType} • ${SUB_LABELS[subCategory] || subCategory}`;
    return {
      source,
      title: smartTitle,
      media_type: mediaType,
      sub_category: subCategory,
      skill_tags: skillTags,
      target_skill: targetSkill,
      summary_label: summaryLabel
    };
  }

  function diagnoseError(errOrMessage) {
    const raw = String((errOrMessage && (errOrMessage.message || errOrMessage.error)) || errOrMessage || "Lỗi không xác định").trim();
    const low = raw.toLowerCase();

    if (/chưa đăng nhập|chưa kết nối|thiếu webhook|missing token|no token|chưa có webhook/.test(low)) {
      return {
        short_reason: "Chưa đăng nhập Gmail trong Extension/App",
        fix_hint: "Mở icon LỤM hoặc Web App để đăng nhập bằng Gmail (tự đồng bộ sang Extension).",
        retryable: false
      };
    }
    if (/unauthorized|invalid_token|invalid token|token không|phiên đăng nhập|401|forbidden|403|hết hạn/.test(low)) {
      return {
        short_reason: "Phiên đăng nhập hết hạn hoặc Token không khớp",
        fix_hint: "Vào tab Workspace → Đổi tài khoản Gmail khác để đăng nhập lại.",
        retryable: false
      };
    }
    if (/20\s*mb|quá lớn|too large|file vượt/.test(low)) {
      return {
        short_reason: "File vượt quá giới hạn 20MB của Google Apps Script",
        fix_hint: "Lưu link gốc hoặc ảnh nhẹ hơn để tránh quá tải.",
        retryable: false
      };
    }
    if (/cannot access|chrome:\/\/|chrome-extension:\/\/|edge:\/\/|about:|trang hệ thống|restricted|missing host permission|the extensions gallery/.test(low)) {
      return {
        short_reason: "Trình duyệt chặn đọc trang hệ thống",
        fix_hint: "Hãy thử trên trang web thông thường (Facebook, YouTube, TikTok, bài blog...).",
        retryable: false
      };
    }
    if (/failed to fetch|networkerror|network error|timeout|aborted|offline|econn|load failed|kết nối mạng|err_internet/.test(low)) {
      return {
        short_reason: "Lỗi kết nối mạng tới máy chủ Google",
        fix_hint: "Kiểm tra mạng; mục này đã lưu vào hàng chờ để tự gửi lại.",
        retryable: true
      };
    }
    if (/không hợp lệ|unexpected token|<!doctype|<html|http\s*(302|404|500|502|503)|anyone|script\.google/.test(low)) {
      return {
        short_reason: "Apps Script trả về lỗi hoặc chưa cấp quyền Anyone",
        fix_hint: "Kiểm tra Deployment Web App (Who has access = Anyone) và thử lại.",
        retryable: true
      };
    }
    return {
      short_reason: raw.slice(0, 140),
      fix_hint: "Kiểm tra lại kết nối và bấm Thử lại.",
      retryable: true
    };
  }

  root.LUM_SMART_CLASSIFIER = {
    SKILL_MAP,
    MEDIA_LABELS,
    SUB_LABELS,
    cleanTitleText,
    generateSmartTitle,
    classifyContent,
    diagnoseError
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
