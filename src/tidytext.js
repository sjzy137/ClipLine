"use strict";
/* "Tidy up" on a text card (v1.30.0): lines that were only broken to fit the
 * page (copied from a PDF) become paragraphs again, and links lose the
 * parameters that only track who shared them. Pure logic:
 * node tools/tidytext_test.js. */
(function (g) {
  /* ---------- line breaks ---------- */
  const CJK = /[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef\u3000-\u303f“”‘’…—]/;
  /* Lines that start something new: list numbers, headings, bullets. */
  const HEAD = /^\s*(?:[（(]?(?:\d{1,3}|[一二三四五六七八九十]{1,3}|[a-zA-Z])[）)、]|\d{1,3}[.．](?!\d)|\d{1,2}(?:\.\d{1,2}){1,3}\s+(?=[A-Z\u4e00-\u9fff])|第[一二三四五六七八九十百\d]+[条章节项]|[①-⑳]|[•·●○◆■▪–—*-]\s|>|#{1,6}\s|\[[ xX]?\])/;
  const FIELD = /^\s*[^\s：:，。,]{1,10}\s*[：:]/; // "姓名：…"
  const LINK = /^\s*(?:https?:\/\/|www\.)\S+\s*$/i;
  const END = /[。！？!?.;；：:][”’"')）】」]*$/;
  const MORE = /[a-z]-$|[,，、\u00ad]$/; // a cut word, a comma: it goes on, however short the line
  const width = (s) => { let n = 0; for (const c of s) n += CJK.test(c) ? 2 : 1; return n; };
  /* The width the text was wrapped at. A few longer lines (a link, a table
   * row) don't count; with only a few lines the longest is it. */
  function wrapAt(lines) {
    const w = lines.map((l) => width(l.trim())).filter(Boolean).sort((a, b) => a - b);
    return w.length ? w[w.length < 5 ? w.length - 1 : Math.floor((w.length - 1) * 0.8)] : 0;
  }
  const MIN_WRAP = 24; // narrower than this it is a list of names, not a page

  function joinLines(text) {
    const lines = String(text || "").replace(/\r\n?/g, "\n").split("\n"), wrap = wrapAt(lines);
    if (lines.length < 2 || wrap < MIN_WRAP) return String(text || "");
    let out = lines[0], joined = false;
    for (let i = 1; i < lines.length; i++) {
      const a = lines[i - 1], b = lines[i], w = width(a.trim());
      const keep = !a.trim() || !b.trim() || /\t/.test(a.trim() + b.trim()) || HEAD.test(b) || LINK.test(a) || LINK.test(b)
        || (FIELD.test(a) && FIELD.test(b))
        || (/^(?:\u3000| {2,}|\t)/.test(b) && !/^(?:\u3000| {2,}|\t)/.test(a))
        || (!MORE.test(a.trim()) && (w < wrap * 0.55 || (w < wrap * 0.88 && END.test(a.trim()))));
      if (keep) { out += "\n" + b; continue; }
      joined = true;
      const head = out.replace(/\s+$/, ""), tail = b.replace(/^\s+/, "");
      const p = head[head.length - 1], q = tail[0];
      if (p === "\u00ad") out = head.slice(0, -1) + tail;
      else if (/[a-z]-$/.test(head) && /^[a-z]/.test(tail)) {
        // A word cut at the end of the line — unless it has a hyphen of its own (state-of-the-art).
        const whole = /[\w-]+$/.exec(head)[0].slice(0, -1).includes("-") || /^[a-z]+-/.test(tail);
        out = (whole ? head : head.slice(0, -1)) + tail;
      } else out = head + (CJK.test(p) || CJK.test(q) || p === "-" ? "" : " ") + tail;
    }
    return joined ? out : String(text || "");
  }

  /* ---------- links ---------- */
  /* Everywhere. Only names that mean nothing but tracking. */
  const ANY = /^(?:utm_\w+|fbclid|gclid|gclsrc|gbraid|wbraid|dclid|msclkid|yclid|twclid|ttclid|li_fat_id|igshid|igsh|mc_cid|mc_eid|mkt_tok|_hsenc|_hsmi|__hstc|__hssc|__hsfp|vero_id|vero_conv|oly_anon_id|oly_enc_id|spm|spm_id_from|ref_src|ref_url)$/i;
  /* On these sites: [host, path or null, names]. What a page needs to open
   * stays, e.g. xsec_token (Xiaohongshu), __biz / mid / idx / sn (WeChat). */
  const SITES = [
    [/(^|\.)bilibili\.com$|^b23\.tv$/, null, /^(?:vd_source|share_\w+|from_spmid|from_source|seid|buvid|bbid|unique_k|up_id|plat_id|is_story_h5|timestamp|ts|track_?id|launch_id|live_from|hotRank|broadcast_type|session_id|-Arouter)$/i],
    [/(^|\.)bilibili\.com$/, /^\/(?:video|bangumi|opus)\//, /^(?:mid|from)$/],
    [/^mp\.weixin\.qq\.com$/, null, /^(?:chksm|scene|subscene|srcid|sharer_\w+|sessionid|clicktime|enterid|ascene|key|uin|devicetype|version|lang|nettype|abtest_cookie|exportkey|pass_ticket|wx_header|countrycode|fontScale|from|isappinstalled|poc_token)$/],
    [/(^|\.)(?:taobao|tmall|1688)\.com$/, null, /^(?:scm|pvid|utparam\w*|ut_sk|sourceType|suid|un|un_site|share_\w+|shareurl|short_name|bxsign|sp_tk|sp_abtk|cpp|tbSocialPopKey|app|ali_refid|ali_trackid|algo_\w+|tk|xxc|priceTId|ltk\d?)$/],
    [/(^|\.)jd\.com$/, null, /^(?:cu|PTAG|ad_od|gx|gxd|jd_pop|abt|extension_id|pps)$/],
    [/(^|\.)zhihu\.com$/, null, /^(?:share_code|zhida_source|hybrid_search_\w+)$/],
    [/(^|\.)xiaohongshu\.com$/, null, /^(?:app_platform|app_version|share_from_user_hidden|author_share|xhsshare|shareRedId|apptime|share_id|exSource|ignoreEngage|appuid)$/],
    [/(^|\.)weibo\.(?:com|cn)$/, null, /^(?:refer_flag|sudaref|wm|featurecode|sourceType)$/],
    [/(^|\.)douyin\.com$/, null, /^(?:previous_page|enter_from|enter_method|extra_params)$/],
    [/(^|\.)youtube\.com$|^youtu\.be$/, null, /^(?:si|pp|feature|ab_channel)$/],
    [/^(?:mobile\.)?(?:x|twitter)\.com$/, null, /^[st]$/],
    [/(^|\.)tiktok\.com$/, null, /^(?:is_from_webapp|sender_device|_r|_t)$/],
    [/(^|\.)amazon\.[a-z.]+$/, null, /^(?:ref|ref_|pd_rd_\w+|pf_rd_\w+|qid|sr|sprefix|crid|dib|dib_tag|content-id)$/],
    [/(^|\.)google\.[a-z.]+$/, /^\/search/, /^(?:ved|ei|sca_esv|sca_upv|gs_lp|gs_lcrp|sclient|oq|uact|sourceid|rlz|aqs|biw|bih|dpr|sxsrf|iflsig|fbs)$/],
    [/(^|\.)bing\.com$/, /^\/search/, /^(?:cvid|form|sk|sp|sc|qs|pq|gh\w{2,3}|lq|refig|gs_lcrp)$/i],
    [/^(?:www\.|m\.)?baidu\.com$/, /^\/s$/, /^(?:rsv_\w+|oq|inputT|prefixsug|rsp|rqlang|tn)$/],
    [/(^|\.)linkedin\.com$/, null, /^(?:trk|trackingId|lipi)$/],
    [/(^|\.)reddit\.com$/, null, /^(?:share_id|rdt)$/],
    [/(^|\.)spotify\.com$/, null, /^si$/],
  ];
  /* The rest of the address stays byte for byte: it is cut, not rebuilt. */
  function cleanLink(url) {
    const m = /^((?:https?:\/\/)?([^/?#]+)([^?#]*))\?([^#]*)(#.*)?$/i.exec(url);
    if (!m || /(?:^|&)X-(?:Amz|Goog)-Signature=/i.test(m[4])) return url; // signed: any change breaks it
    const host = m[2].replace(/^.*@/, "").replace(/:\d+$/, "").toLowerCase(), path = m[3];
    const rules = [ANY].concat(SITES.filter((s) => s[0].test(host) && (!s[1] || s[1].test(path))).map((s) => s[2]));
    const all = m[4].split("&"), left = all.filter((p) => { const k = p.split("=")[0]; return !rules.some((r) => r.test(k)); });
    if (left.length === all.length) return url;
    return m[1] + (left.some(Boolean) ? "?" + left.join("&") : "") + (m[5] || "");
  }
  const URLS = /(?:https?:\/\/|\bwww\.)[^\s<>"'`，。；：！？、（）《》「」『』【】“”‘’\u3000]+/gi;
  function cleanLinks(text) {
    return String(text || "").replace(URLS, (u) => {
      const tail = /[).,;:!?\]}*]*$/.exec(u)[0]; // the sentence's, not the link's
      return cleanLink(u.slice(0, u.length - tail.length)) + tail;
    });
  }

  const API = { joinLines, cleanLinks };
  g.TIDY = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
