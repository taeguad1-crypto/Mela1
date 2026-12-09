/* 사랑방 채팅 서랍 (2026-12-09) — 모든 페이지 우하단.
   · 말풍선 대화 + localStorage 유지 + 새 대화
   · 빠른 질문 칩 · 답변 카드(링크) · 음성 입력 · 남/여 목소리 읽어주기
   · AI로 답하기 어려운 질문은 Q&A 폼으로 연결
   · Powered by 아우소 AI 배지 */
(function () {
  "use strict";
  if (window.__SBCHAT2) return;
  window.__SBCHAT2 = 1;

  var SB = window.SB || {};
  var LANG = SB.lang || (document.documentElement.lang || "ko");
  var BASE = SB.base || "";
  var HOME = /(^\/$|\/index\.html$)/.test(location.pathname) ? "" : "./";
  var FN = (window.SB_FN_BASE || SB.fn || "https://melasarang.com/.netlify/functions").replace(/\/+$/, "");
  var SRV = { zhHant: "zh-Hant", zhHans: "zh-Hans" }[LANG] || LANG;
  var STT = (LANG === "zhHant" || LANG === "zhHans") ? "zh" : (SRV || "ko").slice(0, 2);
  var KEY = "sb_chat_v2_" + LANG;
  var VKEY = "sb_voice_gender";

  var T = {
    ko: { name: "사랑방 안내자", sub: "AI 안내 · 공식 사이트 아님 · 수입 보장 없음", ph: "무엇이든 물어보세요",
          send: "보내기", neu: "새 대화", close: "닫기", qna: "대표에게 질문 남기기", subBtn: "소식 구독",
          greet: "안녕하세요, 사랑방 안내자입니다. 멜라루카 제품·우대회원·디렉터·20개국, 그리고 이 사이트 사용법까지 편하게 물어보세요.",
          chips: ["12월 행사 혜택", "우대회원 가입 방법", "제품 추천", "자료실 링크", "디렉터란?"],
          busy: "지금 질문이 많아요. 잠시 뒤 다시 여쭤봐 주세요.", mic: "말하는 중… 다시 눌러 끝내기",
          mute: "소리 끄기", unmute: "소리 켜기", male: "남성", female: "여성", thinking: "답변을 준비하고 있어요…",
          subT: "이달의 행사·신제품·글로벌 팀 소식 받기", subE: "이메일", subC: "수신 동의 (언제든 해지)", subGo: "구독",
          subOk: "구독되었습니다. 언제든 수신 거부할 수 있습니다.", subErr: "이메일을 확인해 주세요.",
          auso: "이 채팅은 아우소 AI로 만들었습니다", ausoT: "나만의 AI 비서·홈페이지 만들기", toForm: "질문 폼으로 이동" },
    en: { name: "Sarangbang Guide", sub: "AI guidance · not the official site · no income guarantee", ph: "Ask me anything",
          send: "Send", neu: "New chat", close: "Close", qna: "Leave a question for the director", subBtn: "News",
          greet: "Hello, I am the Sarangbang Guide. Ask me about Melaleuca products, membership, the director path, the 20 markets — or how to use this site.",
          chips: ["December specials", "How to join", "Product advice", "Library links", "What is a director?"],
          busy: "Many questions right now. Please try again in a moment.", mic: "Recording… tap again to stop",
          mute: "Mute", unmute: "Sound on", male: "Male", female: "Female", thinking: "Preparing an answer…",
          subT: "Monthly specials, new products and global team news", subE: "Email", subC: "I agree to receive (unsubscribe anytime)", subGo: "Subscribe",
          subOk: "Subscribed. You can unsubscribe at any time.", subErr: "Please check the email address.",
          auso: "This chat is built with Auso AI", ausoT: "Build your own AI assistant and website", toForm: "Go to the question form" },
    ja: { name: "サランバン案内役", sub: "AI案内 · 公式サイトではありません · 収入保証なし", ph: "何でもお尋ねください",
          send: "送信", neu: "新しい会話", close: "閉じる", qna: "代表に質問を残す", subBtn: "お知らせ",
          greet: "こんにちは、サランバン案内役です。メラルーカの製品・優待会員・ディレクター・20市場、サイトの使い方までお気軽にどうぞ。",
          chips: ["12月の特典", "優待会員の入会方法", "製品のおすすめ", "資料室リンク", "ディレクターとは"],
          busy: "質問が集中しています。少し後にもう一度お願いします。", mic: "録音中…もう一度押すと終了",
          mute: "音を消す", unmute: "音を出す", male: "男性", female: "女性", thinking: "回答を準備しています…",
          subT: "毎月の特典・新製品・グローバルチームの便り", subE: "メール", subC: "受信に同意（いつでも解除可）", subGo: "登録",
          subOk: "登録しました。いつでも解除できます。", subErr: "メールアドレスをご確認ください。",
          auso: "このチャットはアウソAIで作りました", ausoT: "自分だけのAI秘書・ホームページを作る", toForm: "質問フォームへ" },
    zhHans: { name: "会客厅导览", sub: "AI 导览 · 非官方网站 · 不保证收入", ph: "请随意提问",
          send: "发送", neu: "新对话", close: "关闭", qna: "给代表留言", subBtn: "订阅",
          greet: "您好，我是会客厅导览。产品、优待会员、总监、20 个市场以及本站使用方法，都可以问我。",
          chips: ["12 月活动", "优待会员加入方法", "产品推荐", "资料室链接", "什么是总监？"],
          busy: "目前提问较多，请稍后再试。", mic: "录音中…再按一次结束",
          mute: "关闭声音", unmute: "打开声音", male: "男声", female: "女声", thinking: "正在准备回答…",
          subT: "每月活动、新产品与全球团队消息", subE: "邮箱", subC: "同意接收（可随时取消）", subGo: "订阅",
          subOk: "订阅成功，可随时取消。", subErr: "请检查邮箱地址。",
          auso: "本聊天由 Auso AI 构建", ausoT: "打造自己的 AI 秘书与网站", toForm: "前往提问表单" },
  };
  var t = T[LANG] || T.en;
  if (LANG === "zhHant") t = T.zhHans;

  var cardsMap = [
    { re: /12월|행사|특가|프로모션|이벤트|december|special|promo|12月|活动/i, href: "#december",
      ko: "12월 행사 혜택", en: "December specials", ja: "12月の特典", zhHans: "12 月活动" },
    { re: /우대회원|회원가|35\s*포인트|membership|preferred|優待会員|优待会员|会员价/i, href: "#member",
      ko: "우대회원 제도", en: "Preferred membership", ja: "優待会員制度", zhHans: "优待会员制度" },
    { re: /디렉터|보상|수당|director|compensation|ディレクター|总监|奖励/i, href: "#director",
      ko: "디렉터·보상 구조", en: "Director path", ja: "ディレクター制度", zhHans: "总监与奖励" },
    { re: /오픈국가|20개국|국가|market|country|市場|国家/i, href: "#markets",
      ko: "오픈국가 20개국", en: "20 open markets", ja: "20のオープン市場", zhHans: "20 个开放市场" },
    { re: /자료|카탈로그|가격표|PDF|library|catalog|資料|资料/i, href: "#library",
      ko: "자료실 (카탈로그·가격표)", en: "Library (catalog, price list)", ja: "資料室（カタログ・価格表）", zhHans: "资料室（目录·价格表）" },
    { re: /제품|추천|오일|세탁|비타민|product|recommend|製品|产品/i, href: "melaleuca-products.html",
      ko: "제품 209종 보기", en: "209 products", ja: "製品209種", zhHans: "209 款产品" },
    { re: /가입|신청|join|sign\s*up|入会|加入/i, href: "#join",
      ko: "가입·상담 신청", en: "Join / consultation", ja: "入会・相談", zhHans: "加入·咨询" },
    { re: /아우소|auso|만들었|이\s*채팅|비서|홈페이지\s*제작/i, href: "https://ausoai.com", ext: 1,
      ko: "아우소 AI — 나만의 비서·홈페이지", en: "Auso AI — your own assistant & website", ja: "Auso AI — 自分だけの秘書・サイト", zhHans: "Auso AI — 自己的秘书与网站" },
  ];

  function pick(o) { return o[LANG] || o.ko; }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  var state = { msgs: [], busy: false, rec: null, chunks: [], ttsOn: true, gender: "male" };
  try {
    state.msgs = JSON.parse(localStorage.getItem(KEY) || "[]") || [];
    state.gender = localStorage.getItem(VKEY) || "male";
    state.ttsOn = localStorage.getItem("sb_tts_on") !== "0";
  } catch (e) { state.msgs = []; }

  var el = {};
  function h(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  function build() {
    var wrap = h("div", "c2", "");
    wrap.id = "c2";
    wrap.hidden = true;
    wrap.innerHTML =
      '<div class="c2-head">' +
        '<div class="c2-t"><b>' + esc(t.name) + "</b><small>" + esc(t.sub) + "</small></div>" +
        '<div class="c2-hact">' +
          '<button type="button" class="c2-p" data-sample aria-label="voice sample">♪</button>' +
          '<button type="button" class="c2-g" data-g>' + esc(state.gender === "male" ? t.male : t.female) + "</button>" +
          '<button type="button" class="c2-v" data-v aria-label="' + esc(state.ttsOn ? t.mute : t.unmute) + '">' + (state.ttsOn ? "🔊" : "🔇") + "</button>" +
          '<button type="button" class="c2-n" data-new>' + esc(t.neu) + "</button>" +
          '<button type="button" class="c2-x" data-close aria-label="' + esc(t.close) + '">✕</button>' +
        "</div>" +
      "</div>" +
      '<div class="c2-chips" data-chips></div>' +
      '<div class="c2-log" data-log aria-live="polite"></div>' +
      '<div class="c2-actions"><button type="button" data-qna>' + esc(t.qna) + "</button>" +
        '<button type="button" data-sub>' + esc(t.subBtn) + "</button></div>" +
      '<div class="c2-input"><button type="button" class="mic" data-mic aria-label="voice">🎙</button>' +
        '<input data-in placeholder="' + esc(t.ph) + '" autocomplete="off">' +
        '<button type="button" class="go" data-send>' + esc(t.send) + "</button></div>" +
      '<div class="c2-foot"><a href="https://ausoai.com" target="_blank" rel="noopener">' +
        '<span class="c2-auso">A</span>Powered by <b>아우소 AI</b> · ' + esc(t.ausoT) + " →</a></div>";
    document.body.appendChild(wrap);
    var fab = h("button", "c2-fab", "<span>💬</span><b>AI 상담</b>");
    fab.id = "c2fab";
    fab.setAttribute("aria-label", t.name);
    document.body.appendChild(fab);
    el = {
      wrap: wrap, fab: fab, log: wrap.querySelector("[data-log]"), input: wrap.querySelector("[data-in]"),
      chips: wrap.querySelector("[data-chips]"), mic: wrap.querySelector("[data-mic]"),
    };
    (t.chips || []).forEach(function (c) {
      var b = h("button", "c2-chip", esc(c));
      b.type = "button";
      b.addEventListener("click", function () { send(c); });
      el.chips.appendChild(b);
    });
    fab.addEventListener("click", function () { open(true); });
    wrap.querySelector("[data-close]").addEventListener("click", function () { open(false); });
    wrap.querySelector("[data-new]").addEventListener("click", function () { reset(); });
    wrap.querySelector("[data-send]").addEventListener("click", function () { fromInput(); });
    el.input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); fromInput(); } });
    wrap.querySelector("[data-qna]").addEventListener("click", function () {
      location.href = BASE + "qna.html#askform";
    });
    wrap.querySelector("[data-sub]").addEventListener("click", function () { subscribe(); });
    wrap.querySelector("[data-g]").addEventListener("click", function () {
      state.gender = state.gender === "male" ? "female" : "male";
      localStorage.setItem(VKEY, state.gender);
      this.textContent = state.gender === "male" ? t.male : t.female;
      playSample();
      addBot(state.gender === "male" ? "남성 목소리입니다. 이 목소리로 안내해 드릴게요." : "여성 목소리입니다. 이 목소리로 안내해 드릴게요.", [], false);
    });
    wrap.querySelector("[data-v]").addEventListener("click", function () {
      state.ttsOn = !state.ttsOn;
      localStorage.setItem("sb_tts_on", state.ttsOn ? "1" : "0");
      this.textContent = state.ttsOn ? "🔊" : "🔇";
      if (!state.ttsOn) stopAudio();
    });
    wrap.querySelector("[data-mic]").addEventListener("click", micToggle);
    wrap.querySelector("[data-sample]").addEventListener("click", playSample);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !el.wrap.hidden) open(false);
    });
    if (window.visualViewport) {
      var fit = function () {
        if (el.wrap.hidden || window.innerWidth > 600) { el.wrap.style.height = ""; return; }
        el.wrap.style.height = window.visualViewport.height + "px";
        el.wrap.style.top = window.visualViewport.offsetTop + "px";
        el.log.scrollTop = el.log.scrollHeight;
      };
      window.visualViewport.addEventListener("resize", fit);
      window.visualViewport.addEventListener("scroll", fit);
      el.input.addEventListener("focus", function () { setTimeout(fit, 250); });
      el.input.addEventListener("blur", function () { setTimeout(fit, 250); });
    }
  }

  function open(v) {
    el.wrap.hidden = !v;
    el.fab.hidden = v;
    document.documentElement.classList.toggle("c2-open", v);
    if (v) {
      if (!state.msgs.length) seed();
      el.input.focus({ preventScroll: true });
      setTimeout(function () { el.input.scrollIntoView({ block: "nearest" }); }, 120);
    }
  }

  function reset() {
    state.msgs = [];
    localStorage.removeItem(KEY);
    el.log.innerHTML = "";
    seed();
  }

  function seed() {
    addBot(t.greet, [], false);
    addBot("이 채팅은 아우소 AI로 만들었습니다. 나만의 AI 비서·홈페이지도 만들 수 있어요.", [{ href: "https://ausoai.com", label: "ausoai.com", ext: 1 }], false);
  }

  function save() {
    try {
      var keep = state.msgs.slice(-40);
      localStorage.setItem(KEY, JSON.stringify(keep));
    } catch (e) { }
  }

  function bubble(m, animate) {
    var d = h("div", "c2-msg " + (m.r === "me" ? "me" : "bot"));
    d.textContent = m.t;
    if (m.r !== "me") {
      var acts = h("div", "c2-acts");
      var sp = h("button", "c2-spk", "🔊");
      sp.type = "button"; sp.setAttribute("aria-label", "read aloud");
      sp.addEventListener("click", function () { speak(m.t); });
      acts.appendChild(sp);
      (m.cards || []).forEach(function (c) {
        var a = h("a", "c2-card", "<b>" + esc(c.label) + "</b><span>" + (c.ext ? "↗" : "→") + "</span>");
        a.href = c.href;
        if (c.ext) { a.target = "_blank"; a.rel = "noopener"; }
        acts.appendChild(a);
      });
      d.appendChild(acts);
    }
    el.log.appendChild(d);
    if (animate !== false) el.log.scrollTop = el.log.scrollHeight;
    return d;
  }

  function addBot(text, cards, speakIt) {
    var m = { r: "bot", t: text, cards: cards || [] };
    state.msgs.push(m); var node = bubble(m); save();
    if (speakIt !== false) speak(text);
    return node;
  }

  function addMe(text) {
    var m = { r: "me", t: text };
    state.msgs.push(m); save(); bubble(m);
  }

  function render() {
    el.log.innerHTML = "";
    state.msgs.forEach(function (m) { bubble(m, false); });
    el.log.scrollTop = el.log.scrollHeight;
  }

  function fromInput() {
    var v = (el.input.value || "").trim();
    if (!v) return;
    el.input.value = "";
    send(v);
  }

  function detectCards(text) {
    var out = [], seen = {};
    cardsMap.forEach(function (c) {
      if (c.re.test(text) && !seen[c.href]) {
        seen[c.href] = 1;
        var href = c.ext ? c.href : (/^https?:/.test(c.href) ? c.href : BASE + (c.href.charAt(0) === "#" ? HOME + c.href : c.href));
        out.push({ href: href, label: pick(c), ext: c.ext });
      }
    });
    return out.slice(0, 3);
  }

  function send(text) {
    if (state.busy) return;
    addMe(text);
    var links = detectCards(text);
    // 1) local knowledge base first (instant, exact figures)
    if (window.SBAsk && SBAsk.ready && SBAsk.match) {
      var m = SBAsk.match(text);
      if (m && m.e) {
        var ans = (m.e.a || "").replace(/\s+/g, " ").trim();
        if (ans) {
          var cards = links;
          if (m.e.section) cards = [{ href: BASE + m.e.section, label: "사이트에서 보기" }];
          addBot(ans, cards, true);
          return;
        }
      }
    }
    state.busy = true;
    var thinking = addBot(t.thinking, [], false);
    thinking.classList.add("typing");
    var msgs = state.msgs.filter(function (x) { return x.r === "me" || x.r === "bot"; })
      .slice(-14).map(function (x) { return { role: x.r === "me" ? "user" : "assistant", content: x.t }; });
    fetch(FN + "/api/site-chat", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: msgs, lang: SRV }),
    }).then(function (r) { return r.json(); }).then(function (j) {
      thinking.remove();
      state.busy = false;
      if (j && j.ok && j.reply) addBot(j.reply, links.length ? links : detectCards(j.reply), true);
      else addBot(t.busy, [{ href: BASE + "qna.html#askform", label: t.qna }], true);
    }).catch(function () {
      thinking.remove(); state.busy = false;
      addBot(t.busy, [{ href: BASE + "qna.html#askform", label: t.qna }], true);
    });
  }

  /* ---------- voice out ---------- */
  var audio = null;
  function stopAudio() { if (audio) { try { audio.pause(); } catch (e) { } audio = null; } }
  function speak(text) {
    if (!state.ttsOn || !text) return;
    stopAudio();
    fetch(FN + "/api/voice-tts", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: String(text).slice(0, 800), lang: SRV, voice: state.gender }),
    }).then(function (r) {
      if (!r.ok) throw new Error("tts");
      return r.blob();
    }).then(function (b) {
      if (!b || b.size < 500) throw new Error("tts");
      audio = new Audio(URL.createObjectURL(b));
      audio.play().catch(function () { });
    }).catch(function () { /* browser voice fallback */ });
  }

  function playSample() {
    stopAudio();
    try {
      audio = new Audio(BASE + "assets/global/voice-" + (state.gender === "female" ? "female" : "male") + "-15s.mp3");
      audio.play().catch(function () { });
    } catch (e) { }
  }

  /* ---------- voice in (push to talk) ---------- */
  function micToggle() {
    if (state.rec) {
      try { state.rec.stop(); } catch (e) { }
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      el.input.placeholder = "이 브라우저에서는 음성 입력을 쓸 수 없습니다.";
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      var mr = new MediaRecorder(stream);
      state.chunks = [];
      mr.ondataavailable = function (e) { if (e.data && e.data.size) state.chunks.push(e.data); };
      mr.onstop = function () {
        stream.getTracks().forEach(function (x) { x.stop(); });
        el.mic.classList.remove("live");
        el.input.placeholder = t.ph;
        state.rec = null;
        var blob = new Blob(state.chunks, { type: mr.mimeType || "audio/webm" });
        if (blob.size < 1200) return;
        var fr = new FileReader();
        fr.onload = function () {
          var b64 = String(fr.result).split(",")[1];
          fetch(FN + "/api/voice-stt", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ audio: b64, mime: blob.type || "audio/webm", lang: STT }),
          }).then(function (r) { return r.json(); }).then(function (j) {
            var txt = (j && (j.text || j.transcript)) || "";
            if (txt.trim()) { el.input.value = txt.trim(); fromInput(); }
          }).catch(function () { });
        };
        fr.readAsDataURL(blob);
      };
      state.rec = mr;
      mr.start();
      el.mic.classList.add("live");
      el.input.placeholder = t.mic;
      setTimeout(function () { if (state.rec) { try { state.rec.stop(); } catch (e) { } } }, 20000);
    }).catch(function () {
      el.input.placeholder = "마이크 권한이 필요합니다.";
    });
  }

  /* ---------- subscribe ---------- */
  function subscribe() {
    var box = el.wrap.querySelector(".c2-sub");
    if (box) { box.remove(); return; }
    box = h("div", "c2-sub");
    box.innerHTML =
      '<b>' + esc(t.subT) + "</b>" +
      '<input type="email" data-e placeholder="' + esc(t.subE) + '" inputmode="email" autocomplete="email">' +
      '<label><input type="checkbox" data-c> ' + esc(t.subC) + "</label>" +
      '<div class="c2-subr"><button type="button" data-go>' + esc(t.subGo) + "</button><span data-m></span></div>";
    el.wrap.querySelector(".c2-actions").appendChild(box);
    box.querySelector("[data-go]").addEventListener("click", function () {
      var e = box.querySelector("[data-e]").value.trim(), c = box.querySelector("[data-c]").checked;
      var msg = box.querySelector("[data-m]");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) || !c) { msg.textContent = t.subErr; msg.className = "bad"; return; }
      fetch(FN + "/api/subscribe", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: e, lang: LANG, consent: true }),
      }).then(function (r) { return r.json(); }).then(function (j) {
        if (j && j.ok) { msg.textContent = t.subOk; msg.className = "good"; box.querySelector("[data-e]").value = ""; }
        else { msg.textContent = t.subErr; msg.className = "bad"; }
      }).catch(function () { msg.textContent = t.subErr; msg.className = "bad"; });
    });
  }

  function init() {
    build();
    if (/[?&]chat=1/.test(location.search)) setTimeout(function () { open(true); }, 600);
    if (state.msgs.length) render();
    // 기존 플로팅 버튼·패널은 숨기고 이 서랍으로 대체
    var oldFab = document.getElementById("asstFab");
    if (oldFab) oldFab.style.display = "none";
    var oldPanel = document.getElementById("asstPanel");
    if (oldPanel) oldPanel.style.display = "none";
    document.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("[data-voice='open'], #orb, .top-ask [data-voice]");
      if (b) { e.preventDefault(); e.stopPropagation(); open(true); }
    }, true);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
