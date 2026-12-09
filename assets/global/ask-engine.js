/* 사랑방 지식 엔진 — AI 상담 페이지와 플로팅 상담이 같은 데이터·같은 답을 쓴다.
   data/melaleuca-kb.json (질문·답·키워드) + data/docs-by-country.json (나라별 자료 링크) */
(function () {
  "use strict";
  var SBAsk = window.SBAsk = {
    ready: false, kb: [], docs: {}, country: "", base: ""
  };

  var PHRASE = { es: "¿De qué país necesita los documentos?", de: "Für welches Land brauchen Sie die Unterlagen?",
    fr: "Pour quel pays souhaitez-vous les documents ?", nl: "Voor welk land wilt u de documenten?",
    pl: "Dla którego kraju potrzebujesz dokumentów?", lt: "Kurios šalies dokumentų jums reikia?",
    tl: "Para sa aling bansa ang dokumento?", ja: "どの国の資料が必要ですか？",
    zhHant: "您需要哪個國家的資料？", zhHans: "您需要哪个国家的资料？", ko: "어느 나라 자료가 필요하세요?", en: "Which country are you in?" };
  var DOCNAMES = { catalog: { ko: "카탈로그", en: "Catalog" }, price: { ko: "가격표", en: "Price list" },
    join: { ko: "신청서", en: "Application form" }, plan: { ko: "보상플랜", en: "Compensation plan" },
    promo: { ko: "이번 달 행사", en: "This month's specials" }, official: { ko: "공식 사이트", en: "Official site" } };

  function lang() {
    var l = (window.SB && SB.lang) || document.documentElement.lang || "ko";
    return ({ "zh-Hant": "zhHant", "zh-Hans": "zhHans" })[l] || l;
  }
  function ui(k) { return (DOCNAMES[k] || {})[lang()] || (DOCNAMES[k] || {}).ko || k; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function norm(s) { return String(s || "").toLowerCase().replace(/[\s\u00a0]+/g, " ").trim(); }
  function compact(s) { return norm(s).replace(/ /g, ""); }

  /* 한국어 조사 꼬리 제거 + 토큰화 */
  function tokens(text) {
    var t = norm(text).replace(/[?!.,'"“”‘’()\[\]]/g, " ");
    var parts = t.split(" ").filter(Boolean);
    var out = [];
    parts.forEach(function (w) {
      out.push(w);
      var stripped = w.replace(/(은|는|이|가|을|를|의|에|에서|에게|로|으로|와|과|도|만|까지|부터|랑|이랑)$/, "");
      if (stripped && stripped !== w && stripped.length > 1) out.push(stripped);
    });
    return out;
  }

  SBAsk.init = function (opts) {
    opts = opts || {};
    SBAsk.base = opts.base != null ? opts.base : ((window.SB && SB.base) || "");
    var a = fetch(SBAsk.base + "data/melaleuca-kb.json").then(function (r) { return r.json(); })
      .then(function (j) { SBAsk.kb = (j.entries || []).map(function (e) {
          return { e: e, hay: norm([e.q, e.a, (e.kw || []).join(" ")].join(" ")),
                   hayc: compact([e.q, e.a, (e.kw || []).join(" ")].join(" ")) };
        }); });
    var b = fetch(SBAsk.base + "data/docs-by-country.json").then(function (r) { return r.json(); })
      .then(function (j) { SBAsk.docs = j || {}; })
      .catch(function () { SBAsk.docs = {}; });
    return Promise.all([a, b]).then(function () { SBAsk.ready = true; return SBAsk; })
      .catch(function () { SBAsk.ready = false; return SBAsk; });
  };

  function docLead(iso) {
    var d = SBAsk.docs[iso] || {}, n = d.name || iso;
    if (lang() === "ko") return n + " 자료입니다. 아래에서 필요한 항목을 눌러 열어 주세요.";
    if (lang() === "en") return "Documents for " + n + ". Tap the one you need.";
    return n + " — " + "open the document you need below.";
  }

  SBAsk.countryPrompt = function () { return PHRASE[lang()] || PHRASE.ko; };
  SBAsk.setCountry = function (iso) { SBAsk.country = iso || ""; return SBAsk.docLinks(SBAsk.country); };
  SBAsk.docLinks = function (iso) {
    var d = SBAsk.docs[iso]; if (!d) return [];
    return ["official", "catalog", "price", "join", "plan", "promo"].filter(function (k) { return !!d[k]; })
      .map(function (k) { return { label: d.name + " · " + ui(k), url: d[k] }; });
  };

  var DOCINTENT = ["카탈로그", "가격표", "자료", "문서", "신청서", "보상플랜", "보상 플랜", "catalog", "catalogue",
    "price list", "pricelist", "document", "application", "form", "compensation plan", "자료실", "pdf"];
  var APPWORDS = ["앱", "apk", "어플", "설치", "app"];
  var COUNTRY_WORDS = [["KR", ["한국", "대한민국", "korea"]], ["US", ["미국", "usa", "united states", "america"]],
    ["JP", ["일본", "japan"]], ["CN", ["중국", "china"]], ["TW", ["대만", "taiwan"]], ["HK", ["홍콩", "hong kong"]],
    ["SG", ["싱가포르", "singapore"]], ["MY", ["말레이시아", "malaysia"]], ["PH", ["필리핀", "philippines", "pilipinas"]],
    ["AU", ["호주", "australia"]], ["NZ", ["뉴질랜드", "new zealand"]], ["CA", ["캐나다", "canada"]],
    ["MX", ["멕시코", "mexico", "méxico"]], ["GB", ["영국", "uk", "united kingdom"]], ["IE", ["아일랜드", "ireland"]],
    ["DE", ["독일", "germany", "deutschland"]], ["AT", ["오스트리아", "austria", "österreich"]],
    ["NL", ["네덜란드", "netherlands"]], ["PL", ["폴란드", "poland", "polska"]], ["LT", ["리투아니아", "lithuania"]]];
  function countryIn(text) {
    var t = norm(text), found = "";
    COUNTRY_WORDS.forEach(function (c) { c[1].forEach(function (w) { if (!found && t.indexOf(norm(w)) > -1) found = c[0]; }); });
    return found;
  }

  SBAsk.match = function (text) {
    if (!SBAsk.ready) return { hit: false };
    var q = norm(text), qc = compact(text);
    if (!q) return { hit: false };
    var isApp = APPWORDS.some(function (w) { return q.indexOf(norm(w)) > -1; });
    var isDoc = !isApp && DOCINTENT.some(function (w) { return q.indexOf(norm(w)) > -1; });
    var iso = isDoc ? countryIn(text) : "";
    var toks = tokens(text).filter(function (w) { return w.length > 1; });
    var best = null;
    SBAsk.kb.forEach(function (x) {
      var s = 0;
      toks.forEach(function (w) {
        if (x.hay.indexOf(w) > -1) s += 2;
        if (x.hayc.indexOf(compact(w)) > -1) s += 1;
      });
      var tq = norm(x.e.q);
     	if (tq.indexOf(q) > -1 || q.indexOf(tq) > -1) s += 6;
      if (x.hayc.indexOf(qc) > -1) s += 3;
      if (x.e.kind === "doc" && isDoc) s += 4;
      if (!best || s > best.score) best = { score: s, entry: x.e };
    });
    if (!best || best.score < 3) {
      if (isDoc && iso) return { hit: true, doc: true, text: docLead(iso), links: SBAsk.docLinks(iso), country: iso };
      if (isDoc) return { hit: true, doc: true, askCountry: !SBAsk.country, text: "", links: SBAsk.country ? SBAsk.docLinks(SBAsk.country) : [] };
      return { hit: false };
    }
    var e = best.entry;
    if (e.kind === "doc") {
      var useIso = iso || SBAsk.country;
      if (!useIso) return { hit: true, doc: true, askCountry: true, text: e.a, links: [] };
      return { hit: true, doc: true, text: docLead(useIso), links: SBAsk.docLinks(useIso), country: useIso };
    }
    return { hit: true, score: best.score, text: e.a, q: e.q, links: (e.links || []).map(function (u) {
      return { label: u.charAt(0) === "#" ? "사이트에서 보기" : (/^tel:/.test(u) ? "전화 걸기" : (SBAsk.docs && Object.keys(SBAsk.docs).some(function (k) { return SBAsk.docs[k].official === u; }) ? "공식 사이트 열기" : "링크 열기")), url: u };
    }) };
  };

  /* 자료실 국가 선택 상자: #libCountry 가 있으면 채우고, 고른 나라 자료 링크를 #libCountryLinks 에 보여준다 */
  SBAsk.initLibrary = function () {
    var sel = document.getElementById("libCountry"), box = document.getElementById("libCountryLinks");
    if (!sel || !box || !SBAsk.docs) return;
    var keep = sel.value;
    sel.innerHTML = '<option value="">' + esc(lang() === "ko" ? "국가 선택" : "Choose a country") + '</option>' +
      Object.keys(SBAsk.docs).map(function (iso) { return '<option value="' + iso + '">' + esc(SBAsk.docs[iso].name) + '</option>'; }).join("");
    if (keep) sel.value = keep;
    function paint() {
      var iso = sel.value;
      if (!iso) { box.innerHTML = ""; return; }
      box.innerHTML = SBAsk.docLinks(iso).map(function (l) {
        return '<a class="btn ghost" style="margin:4px 6px 0 0;padding:9px 13px;font-size:12.5px" href="' + esc(l.url) + '"' +
          (/^https?:/.test(l.url) ? ' target="_blank" rel="noopener"' : "") + '>' + esc(l.label) + ' ↗</a>';
      }).join("");
      if (SBAsk.docs[iso] && !SBAsk.docs[iso].verified) {
        box.innerHTML += '<p class="note" style="margin-top:8px">' + esc(lang() === "ko" ? "이 나라의 세부 링크는 공식 사이트에서 확인하세요." : "Check the details on the official site.") + '</p>';
      }
    }
    sel.addEventListener("change", paint);
    paint();
  };

  function ready(fn) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn); else fn(); }
  ready(function () {
    if (!/melaleuca-ai\.html|member-dashboard\.html|melaleuca-customers\.html|melaleuca-card\.html/.test(location.pathname)) {
      SBAsk.init().then(function () { SBAsk.initLibrary(); });
    } else {
      SBAsk.init().then(function () { SBAsk.initLibrary(); });
    }
  });
})();
