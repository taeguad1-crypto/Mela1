/* Sarangbang host — a talking 2D presenter with slides, multi-turn Q&A and
   server STT/TTS. No audio or transcript is stored: the mic stream is analysed
   in memory and posted in a single request, and TTS returns audio only. */
(function () {
  "use strict";
  var FN = (window.SB_FN_BASE || "https://melasarang.com/.netlify/functions");
  var root = document.getElementById("host");
  if (!root) return;

  var el = {
    stage: root.querySelector(".host-stage"),
    slide: root.querySelector(".host-slide"),
    char: root.querySelector(".host-char"),
    mouth: root.querySelector(".mouth"),
    eyeL: root.querySelector(".eye-l"),
    eyeR: root.querySelector(".eye-r"),
    caption: root.querySelector(".host-caption"),
    topics: root.querySelector(".host-topics"),
    play: root.querySelector(".host-play"),
    next: root.querySelector(".host-next"),
    mic: root.querySelector(".host-mic"),
    form: root.querySelector(".host-ask"),
    input: root.querySelector(".host-ask input"),
    status: root.querySelector(".host-status"),
    badge: root.querySelector(".host-badge"),
    note: root.querySelector(".host-note")
  };

  var lang = (document.documentElement.getAttribute("lang") || "en").toLowerCase();
  if (lang.indexOf("zh-hant") === 0 || lang === "zh-tw") lang = "zhHant";
  else if (lang.indexOf("zh") === 0) lang = "zhHans";
  else lang = lang.split("-")[0];
  /* the voice functions use the dashed codes */
  var fnLang = (lang === "zhHant") ? "zh-Hant" : (lang === "zhHans") ? "zh-Hans" : lang;

  var data = null;
  var cues = [];
  var idx = 0;
  var playing = false;
  var busy = false;
  var greeted = false;
  var audioEl = null;
  var actx = null;
  var analyser = null;
  var srcNode = null;
  var mouthRAF = 0;
  var convo = [];
  var lastTopic = null;
  var resumePending = false;

  function setStatus(t) { if (el.status) el.status.textContent = t || ""; }
  function say(text) { if (el.caption) el.caption.textContent = text || ""; }

  function gesture(name) {
    if (!el.char) return;
    el.char.classList.remove("g-wave", "g-present", "g-point", "g-clasp");
    if (name) el.char.classList.add("g-" + name);
  }

  /* ---------- slides ---------- */
  function slide(id) {
    var s = (data.slides || {})[id];
    if (!s || !el.slide) return;
    var base = root.getAttribute("data-assets") || "assets/global/";
    var img = s.img ? '<img src="' + base + s.img + '" alt="" loading="lazy">' : "";
    var items = (s.items || []).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("");
    el.slide.innerHTML = '<div class="hs-img">' + img + '<span class="hs-tag">' +
      esc(data.name || "") + "</span></div><div class=\"hs-txt\"><b>" + esc(s.title || "") +
      "</b><ul>" + items + "</ul></div>";
    el.slide.classList.remove("hs-in");
    void el.slide.offsetWidth;
    el.slide.classList.add("hs-in");
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  /* ---------- audio ---------- */
  function ensureCtx() {
    if (actx) return actx;
    try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; }
    return actx;
  }

  function attachAnalyser(a) {
    if (!a) return;
    try {
      var ctx = ensureCtx();
      if (!ctx) return;
      if (!srcNode) { srcNode = ctx.createMediaElementSource(a); srcNode.connect(ctx.destination); }
      analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      srcNode.connect(analyser);
      if (ctx.state === "suspended") ctx.resume();
      startMouth();
    } catch (e) { }
  }

  function startMouth() {
    if (!analyser || !el.mouth) return;
    var buf = new Uint8Array(analyser.fftSize);
    var tick = function () {
      if (!analyser) return;
      analyser.getByteTimeDomainData(buf);
      var sum = 0;
      for (var i = 0; i < buf.length; i++) { var v = (buf[i] - 128) / 128; sum += v * v; }
      var rms = Math.sqrt(sum / buf.length);
      var open = Math.min(1, rms * 5.5);
      el.mouth.setAttribute("transform", "translate(0 " + (open * 3.2).toFixed(2) + ") scale(1 " + (0.55 + open * 1.5).toFixed(2) + ")");
      mouthRAF = requestAnimationFrame(tick);
    };
    cancelAnimationFrame(mouthRAF);
    tick();
  }

  function stopMouth() {
    cancelAnimationFrame(mouthRAF);
    if (el.mouth) el.mouth.setAttribute("transform", "translate(0 0) scale(1 1)");
  }

  function speak(text) {
    return new Promise(function (resolve) {
      var finished = false;
      var done = function () { if (finished) return; finished = true; clearTimeout(guard); stopMouth(); resolve(); };
      // never let a silent / stalled voice block the tour
      var guard = setTimeout(done, Math.max(3500, text.length * 95));
      fetch(FN + "/api/voice-tts", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text, lang: fnLang, voice: (localStorage.getItem("sb_voice_gender")||"male") })
      }).then(function (r) {
        if (!r.ok) throw new Error("tts");
        var ct = (r.headers.get("content-type") || "").toLowerCase();
        if (ct.indexOf("json") > -1) {
          return r.json().then(function (j) {
            if (!j || !j.body) throw new Error("tts");
            var bin = atob(j.body);
            var arr = new Uint8Array(bin.length);
            for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
            return new Blob([arr], { type: "audio/mpeg" });
          });
        }
        return r.blob();
      }).then(function (blob) {
        if (!blob || blob.size < 500) throw new Error("tts");
        var url = URL.createObjectURL(blob);
        if (audioEl) { audioEl.pause(); audioEl.src = ""; }
        audioEl = new Audio(url);
        attachAnalyser(audioEl);
        audioEl.onended = done;
        audioEl.onerror = done;
        audioEl.play().catch(function () { fallbackSpeak(text, done); });
      }).catch(function () { fallbackSpeak(text, done); });
    });
  }

  function fallbackSpeak(text, done) {
    if (!window.speechSynthesis) return done();
    try {
      var u = new SpeechSynthesisUtterance(text);
      u.lang = document.documentElement.getAttribute("lang") || "en";
      u.onend = done;
      u.onerror = done;
      speechSynthesis.speak(u);
      startFakeMouth();
    } catch (e) { done(); }
  }

  function startFakeMouth() {
    var stop = Date.now() + 4000;
    var t = setInterval(function () {
      if (!el.mouth || Date.now() > stop) { clearInterval(t); stopMouth(); return; }
      var o = Math.random() * 0.8;
      el.mouth.setAttribute("transform", "translate(0 " + (o * 3).toFixed(2) + ") scale(1 " + (0.6 + o * 1.4).toFixed(2) + ")");
    }, 110);
  }

  /* ---------- flow ---------- */
  function stop() {
    playing = false;
    if (audioEl) { audioEl.pause(); audioEl = null; }
    if (window.speechSynthesis) speechSynthesis.cancel();
    stopMouth();
    gesture("");
  }

  function playCue(c) {
    say(c.t);
    slide(c.slide);
    gesture(c.gesture || "");
    return speak(c.t);
  }

  function runQueue(list, after) {
    cues = list; idx = 0; playing = true;
    var step = function () {
      if (!playing) return;
      if (idx >= cues.length) { playing = false; if (after) after(); return; }
      var c = cues[idx++];
      busy = true;
      playCue(c).then(function () { busy = false; setTimeout(step, 220); });
    };
    step();
  }

  function showTopics() {
    gesture("present");
    var chips = (data.topics || []).map(function (t) {
      return '<button class="hchip" data-topic="' + t.id + '">' + esc(t.label) + "</button>";
    }).join("");
    el.topics.innerHTML = chips;
    el.topics.hidden = false;
    if (data.askInvite) say(data.askInvite);
  }

  function startTopic(id) {
    var t = (data.topics || []).filter(function (x) { return x.id === id; })[0];
    if (!t) return;
    lastTopic = id;
    el.topics.hidden = true;
    runQueue(t.say, function () {
      resumePending = false;
      var tail = [{ t: data.resume, slide: "topics", gesture: "present" }];
      runQueue(tail, showTopics);
    });
  }

  function greet() {
    if (greeted) return;
    greeted = true;
    stop();
    runQueue(data.greet, function () {
      if (data.askInvite) {
        runQueue([{ t: data.askInvite, slide: "topics", gesture: "present" }], showTopics);
      } else showTopics();
    });
  }

  function nextTopic() {
    var ids = (data.topics || []).map(function (t) { return t.id; });
    var i = ids.indexOf(lastTopic);
    startTopic(ids[(i + 1) % ids.length]);
  }

  /* ---------- conversation ---------- */
  function ask(text) {
    if (!text || !text.trim()) return;
    convo.push({ role: "user", content: text.trim() });
    setStatus("…");
    gesture("point");
    slide("topics");
    say(text.trim());
    fetch(FN + "/api/site-chat", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: convo.slice(-16), lang: fnLang })
    }).then(function (r) { return r.json(); }).then(function (j) {
      var reply = (j && j.reply) || (lang === "ko" ? "공식 자료를 확인한 뒤 안내드리겠습니다." : "Let me check the official material and come back to you.");
      convo.push({ role: "assistant", content: reply });
      setStatus("");
      stop();
      runQueue([{ t: reply, slide: "topics", gesture: "present" }], function () {
        var q = (lang === "ko") ? "계속 설명 들으시겠어요, 아니면 더 물어보시겠어요?" :
          (lang === "ja") ? "続きを聞きますか、それとも他に質問がありますか？" :
            "Shall I continue the tour, or would you like to ask something else?";
        runQueue([{ t: q, slide: "topics", gesture: "present" }], function () {
          resumePending = true;
          showTopics();
        });
      });
    }).catch(function () { localAnswer(text); });
  }


  /* Local, grounded fallback: uses the site's own FAQ set (no network, no invention). */
  function normalize(t) {
    return (t || "").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ");
  }
  function localAnswer(text) {
    var D = (window.SB && window.SB.data) || {};
    var items = (D.faq || []).concat(D.kb || []);
    var t = normalize(text), best = null, bs = 0;
    items.forEach(function (f) {
      var s = 0;
      (f.kw || []).forEach(function (k) {
        var kk = normalize(k).trim();
        if (kk && t.indexOf(kk) > -1) s += kk.length + 2;
      });
      if (s > bs) { bs = s; best = f; }
    });
    var reply = (bs > 3 && best) ? best.a :
      (lang === "ko" ? "그 부분은 공식 자료를 확인한 뒤 안내드리겠습니다. 아래 상담 양식에 남겨 주시면 바로 연락드릴게요." :
       "Let me check that against the official material. Leave a note in the consultation form below and I will come back to you.");
    convo.push({ role: "assistant", content: reply });
    stop();
    runQueue([{ t: reply, slide: "topics", gesture: "present" }], function () {
      resumePending = true;
      showTopics();
    });
  }

  /* ---------- microphone (single stream + VAD, no beep) ---------- */
  var mic = { stream: null, ctx: null, raf: 0, rec: null, chunks: [], speaking: false, silenceStart: 0, active: false };

  function vibe(t) { if (el.mic) el.mic.setAttribute("data-state", t); }

  function micStart() {
    if (mic.active) { micStop(); return; }
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
      .then(function (stream) {
        mic.stream = stream;
        mic.active = true;
        vibe("on");
        var ctx = ensureCtx();
        mic.ctx = ctx;
        var src = ctx.createMediaStreamSource(stream);
        var an = ctx.createAnalyser();
        an.fftSize = 1024;
        src.connect(an);
        var buf = new Uint8Array(an.fftSize);
        var started = false;
        var tick = function () {
          if (!mic.active) return;
          an.getByteTimeDomainData(buf);
          var sum = 0;
          for (var i = 0; i < buf.length; i++) { var v = (buf[i] - 128) / 128; sum += v * v; }
          var rms = Math.sqrt(sum / buf.length);
          var now = Date.now();
          if (rms > 0.035) {
            mic.silenceStart = 0;
            if (!started) { started = true; recStart(); }
          } else if (started) {
            if (!mic.silenceStart) mic.silenceStart = now;
            else if (now - mic.silenceStart > 1100) { started = false; recStop(); }
          }
          mic.raf = requestAnimationFrame(tick);
        };
        tick();
        setStatus(lang === "ko" ? "듣고 있어요. 말씀하세요." : "I am listening — go ahead.");
      })
      .catch(function () {
        setStatus(lang === "ko" ? "마이크를 사용할 수 없습니다. 아래에 글로 적어 주세요." : "Microphone unavailable. You can type your question below.");
      });
  }

  function recStart() {
    try {
      mic.chunks = [];
      var mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "audio/webm";
      mic.rec = new MediaRecorder(mic.stream, { mimeType: mime });
      mic.rec.ondataavailable = function (e) { if (e.data && e.data.size) mic.chunks.push(e.data); };
      mic.rec.start();
      if (audioEl) audioEl.pause();
      if (window.speechSynthesis) speechSynthesis.cancel();
      stopMouth();
      vibe("rec");
    } catch (e) { }
  }

  function recStop() {
    try {
      if (!mic.rec || mic.rec.state === "inactive") return;
      mic.rec.onstop = function () {
        vibe("on");
        var blob = new Blob(mic.chunks, { type: mic.rec.mimeType || "audio/webm" });
        if (blob.size < 2000) return;
        setStatus(lang === "ko" ? "…" : "…");
        var fr = new FileReader();
        fr.onload = function () {
          var b64 = String(fr.result || "");
          b64 = b64.indexOf(",") > -1 ? b64.slice(b64.indexOf(",") + 1) : b64;
          fetch(FN + "/api/voice-stt", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ audio: b64, mime: blob.type || "audio/webm", lang: lang.slice(0, 2) })
          }).then(function (r) { return r.json(); }).then(function (j) {
            var t = (j && j.text || "").trim();
            setStatus("");
            if (t) ask(t);
          }).catch(function () { setStatus(""); });
        };
        fr.onerror = function () { setStatus(""); };
        fr.readAsDataURL(blob);
        mic.chunks = [];
      };
      mic.rec.stop();
    } catch (e) { }
  }

  function micStop() {
    mic.active = false;
    cancelAnimationFrame(mic.raf);
    try { if (mic.rec && mic.rec.state !== "inactive") mic.rec.stop(); } catch (e) { }
    if (mic.stream) mic.stream.getTracks().forEach(function (t) { t.stop(); });
    mic.stream = null;
    vibe("off");
    setStatus("");
  }

  /* ---------- boot ---------- */
  function boot() {
    var base = root.getAttribute("data-assets") || "assets/global/";
    fetch(base + "presenter.json").then(function (r) { return r.json(); }).then(function (j) {
      data = j[lang] || j.en;
    // China: keep the tour on products and the 美悦会员 guide only
    if (data && (lang === "zhHans")) {
      data.topics = (data.topics || []).filter(function (t) { return t.id !== "plan" && t.id !== "global"; });
      if (data.slides) { delete data.slides.plan; delete data.slides.plan2; delete data.slides.plan3;
        delete data.slides.global; delete data.slides.global2; }
    }
      if (!el.caption) return;
      say(data.greet[0].t);
      slide(data.greet[0].slide);
      gesture("wave");
      tryAutoGreet();
    }).catch(function () { });
  }

  function tryAutoGreet() {
    var started = false;
    var launch = function () {
      if (started) return;
      started = true;
      if (el.badge) el.badge.hidden = true;
      greet();
    };
    // attempt an immediate, unmuted greeting; if the browser blocks it, wait for the first touch
    ensureCtx();
    greet();
    setTimeout(function () {
      if (audioEl && !audioEl.paused) { if (el.badge) el.badge.hidden = true; }
      else if (!window.speechSynthesis || !speechSynthesis.speaking) {
        stop();
        greeted = false;
        if (el.badge) el.badge.hidden = false;
        document.addEventListener("pointerdown", launch, { once: true });
        document.addEventListener("touchstart", launch, { once: true });
        document.addEventListener("keydown", launch, { once: true });
      }
    }, 1400);
    if (el.badge) el.badge.addEventListener("click", launch);
  }

  if (el.play) el.play.addEventListener("click", function () {
    if (playing) { stop(); el.play.setAttribute("data-on", "0"); }
    else { el.play.setAttribute("data-on", "1"); if (cues.length && idx < cues.length) runQueue(cues.slice(idx), showTopics); else greet(); }
  });
  if (el.next) el.next.addEventListener("click", nextTopic);
  if (el.mic) el.mic.addEventListener("click", micStart);
  if (el.form) el.form.addEventListener("submit", function (e) {
    e.preventDefault();
    var v = el.input && el.input.value;
    if (el.input) el.input.value = "";
    ask(v);
  });
  if (el.topics) el.topics.addEventListener("click", function (e) {
    var b = e.target.closest("[data-topic]");
    if (b) startTopic(b.getAttribute("data-topic"));
  });

  boot();
})();
