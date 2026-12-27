// VS Youtube Video Donusturucu - YouTube sayfa icerigi betigi
// Video acildiginda baglantiyi kopyalar, sag altta indirme panelini gosterir.

(() => {
  if (window.__vsYtInjected) return;
  window.__vsYtInjected = true;

  const QUALITIES = [
    { v: "2160", label: "2160p 4K" },
    { v: "1440", label: "1440p 2K" },
    { v: "1080", label: "1080p HD" },
    { v: "720", label: "720p HD" },
    { v: "480", label: "480p" },
    { v: "360", label: "360p" }
  ];

  const settings = {
    autoCopy: true,
    autoPanel: false,
    defaultFormat: "mp4",
    defaultQuality: "1080"
  };

  let settingsLoaded = false;
  chrome.storage.sync.get(settings).then((s) => {
    Object.assign(settings, s);
    settingsLoaded = true;
    refreshUI();
  });

  // ---------- Gecerli video ----------
  function currentVideo() {
    try {
      const u = new URL(location.href);
      const id = u.searchParams.get("v");
      if (u.pathname !== "/watch" || !id) return null;
      return { id, url: "https://www.youtube.com/watch?v=" + id };
    } catch {
      return null;
    }
  }

  function currentTitle() {
    const el = document.querySelector("h1.ytd-watch-metadata yt-formatted-string, h1.ytd-watch-metadata");
    if (el && el.textContent.trim()) return el.textContent.trim();
    return (document.title || "").replace(/\s*-\s*YouTube\s*$/, "").trim() || "Video";
  }

  async function copyUrl(url) {
    try {
      await navigator.clipboard.writeText(url);
      return true;
    } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = url;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand("copy");
        ta.remove();
        return ok;
      } catch {
        return false;
      }
    }
  }

  // ---------- UI (Shadow DOM) ----------
  const host = document.createElement("div");
  host.id = "vs-yt-host-el";
  const shadow = host.attachShadow({ mode: "closed" });

  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; font-family: "Roboto", "Segoe UI", Arial, sans-serif; }
    .wrap {
      position: fixed; right: 16px; bottom: 16px; z-index: 2147483647;
      display: flex; flex-direction: column; align-items: flex-end; gap: 8px;
    }
    .pill {
      display: flex; align-items: center; gap: 8px;
      background: #1f1f1f; color: #fff; border: 1px solid #3d3d3d;
      border-radius: 999px; padding: 8px 14px; cursor: pointer;
      box-shadow: 0 2px 12px rgba(0,0,0,.45);
      font-size: 13px; user-select: none; max-width: 300px;
    }
    .pill:hover { background: #2b2b2b; }
    .pill .dot {
      width: 10px; height: 10px; border-radius: 50%; background: #ff0033; flex: 0 0 auto;
    }
    .pill .label { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 500; }
    .panel {
      width: 320px; background: #1f1f1f; color: #fff;
      border: 1px solid #3d3d3d; border-radius: 14px;
      box-shadow: 0 6px 24px rgba(0,0,0,.5); overflow: hidden;
    }
    .panel .head {
      display: flex; align-items: center; gap: 8px;
      padding: 12px 14px; background: #161616; border-bottom: 1px solid #2e2e2e;
    }
    .panel .head .t { font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1; }
    .panel .head .x { cursor: pointer; color: #aaa; font-size: 16px; line-height: 1; padding: 2px 4px; }
    .panel .head .x:hover { color: #fff; }
    .panel .body { padding: 12px 14px 14px; display: flex; flex-direction: column; gap: 10px; }
    .formats { display: flex; gap: 8px; }
    .fmt {
      flex: 1; text-align: center; padding: 9px 0; border-radius: 9px;
      border: 1px solid #3d3d3d; background: #161616; color: #ccc;
      font-size: 13px; font-weight: 600; cursor: pointer;
    }
    .fmt.sel { background: #ff0033; border-color: #ff0033; color: #fff; }
    .row { display: flex; gap: 8px; align-items: center; }
    select {
      flex: 1; background: #161616; color: #eee; border: 1px solid #3d3d3d;
      border-radius: 9px; padding: 8px 10px; font-size: 13px; outline: none;
    }
    .dl {
      width: 100%; padding: 10px 0; border-radius: 9px; border: none;
      background: #ff0033; color: #fff; font-size: 14px; font-weight: 700; cursor: pointer;
    }
    .dl:hover { background: #e6002e; }
    .dl:disabled { background: #444; cursor: default; }
    .status { font-size: 12px; color: #bbb; min-height: 16px; }
    .bar { height: 6px; background: #2e2e2e; border-radius: 4px; overflow: hidden; display: none; }
    .bar > div { height: 100%; width: 0%; background: #ff0033; transition: width .25s; }
    .toast {
      background: #ff0033; color: #fff; border-radius: 999px;
      padding: 7px 14px; font-size: 12px; font-weight: 600;
      box-shadow: 0 2px 12px rgba(0,0,0,.45); opacity: 0; transition: opacity .2s;
    }
    .toast.show { opacity: 1; }
    .err { color: #ff6b6b; }
    .okc { color: #7bd88f; }
    .cancel {
      background: transparent; border: 1px solid #3d3d3d; color: #ccc;
      border-radius: 9px; padding: 8px 0; font-size: 13px; cursor: pointer;
    }
    .cancel:hover { color: #fff; border-color: #666; }
  `;

  const styleEl = document.createElement("style");
  styleEl.textContent = CSS;
  shadow.appendChild(styleEl);

  const wrap = document.createElement("div");
  wrap.className = "wrap";
  shadow.appendChild(wrap);
  document.documentElement.appendChild(host);

  let toastTimer = null;
  function toast(text) {
    let t = wrap.querySelector(".toast");
    if (!t) {
      t = document.createElement("div");
      t.className = "toast";
      wrap.prepend(t);
    }
    t.textContent = text;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
  }

  const state = {
    open: false,
    format: "mp4",
    quality: "1080",
    phase: "idle", // idle | busy | done | error
    pct: 0,
    status: "",
    rid: null,
    title: ""
  };

  function buildPill() {
    const p = document.createElement("div");
    p.className = "pill";
    p.innerHTML = '<span class="dot"></span><span class="label">VS İndir</span>';
    p.addEventListener("click", () => { state.open = !state.open; render(); });
    return p;
  }

  function buildPanel() {
    const el = document.createElement("div");
    el.className = "panel";
    renderPanelInto(el);
    return el;
  }

  function renderPanelInto(el) {
    el.innerHTML = `
      <div class="head">
        <span class="dot" style="width:10px;height:10px;border-radius:50%;background:#ff0033;flex:0 0 auto;"></span>
        <span class="t"></span>
        <span class="x" title="Kapat">✕</span>
      </div>
      <div class="body">
        <div class="formats">
          <div class="fmt f-mp4">MP4 Video</div>
          <div class="fmt f-mp3">MP3 Ses</div>
        </div>
        <div class="row qrow">
          <select class="qual"></select>
        </div>
        <button class="dl">İndir</button>
        <button class="cancel" style="display:none">İptal</button>
        <div class="bar"><div></div></div>
        <div class="status"></div>
      </div>
    `;
    const t = el.querySelector(".t");
    t.textContent = state.title || currentTitle();

    const setSel = (on, off) => { el.querySelector(on).classList.add("sel"); el.querySelector(off).classList.remove("sel"); };

    const fMp4 = el.querySelector(".f-mp4");
    const fMp3 = el.querySelector(".f-mp3");
    const qrow = el.querySelector(".qrow");
    const qual = el.querySelector(".qual");
    for (const q of QUALITIES) {
      const o = document.createElement("option");
      o.value = q.v;
      o.textContent = q.label;
      qual.appendChild(o);
    }
    qual.value = state.quality;

    function syncFormat() {
      if (state.format === "mp4") { setSel(".f-mp4", ".f-mp3"); qrow.style.display = "flex"; }
      else { setSel(".f-mp3", ".f-mp4"); qrow.style.display = "none"; }
    }
    syncFormat();

    fMp4.addEventListener("click", () => { state.format = "mp4"; chrome.storage.sync.set({ defaultFormat: "mp4" }); syncFormat(); });
    fMp3.addEventListener("click", () => { state.format = "mp3"; chrome.storage.sync.set({ defaultFormat: "mp3" }); syncFormat(); });
    qual.addEventListener("change", () => { state.quality = qual.value; chrome.storage.sync.set({ defaultQuality: qual.value }); });

    const dl = el.querySelector(".dl");
    const cancelBtn = el.querySelector(".cancel");
    const bar = el.querySelector(".bar");
    const barInner = bar.querySelector("div");
    const status = el.querySelector(".status");

    function syncPhase() {
      const busy = state.phase === "busy";
      dl.disabled = busy;
      dl.style.display = busy ? "none" : "block";
      cancelBtn.style.display = busy ? "block" : "none";
      qrow.style.visibility = busy ? "hidden" : "visible";
      bar.style.display = busy ? "block" : "none";
      barInner.style.width = state.pct + "%";
      status.className = "status " + (state.phase === "error" ? "err" : state.phase === "done" ? "okc" : "");
      if (state.status) {
        status.textContent = state.status;
        status.style.display = "block";
      } else {
        status.style.display = "none";
      }
      const f = el.querySelector(".head .dot");
      if (f) f.style.background = state.phase === "error" ? "#ff6b6b" : state.phase === "done" ? "#7bd88f" : "#ff0033";
    }
    syncPhase();

    el.querySelector(".x").addEventListener("click", () => { state.open = false; render(); });

    dl.addEventListener("click", () => {
      const v = currentVideo();
      if (!v) return;
      state.rid = "r" + Date.now();
      state.phase = "busy";
      state.pct = 0;
      state.status = "Başlatılıyor…";
      chrome.runtime.sendMessage({
        type: "download",
        rid: state.rid,
        url: v.url,
        format: state.format,
        quality: state.quality
      });
      syncPhase();
    });

    cancelBtn.addEventListener("click", () => {
      if (state.rid) chrome.runtime.sendMessage({ type: "cancel", rid: state.rid });
    });

    el._syncPhase = syncPhase;
  }

  function render() {
    wrap.innerHTML = "";
    if (!currentVideo()) return;
    wrap.appendChild(buildPill());
    if (state.open) wrap.appendChild(buildPanel());
  }

  function refreshUI() {
    if (state.open && wrap.querySelector(".panel")) {
      // Acik paneli yeniden ciz (durum guncellemeleri icin degil, sadece ayar degisiminde)
    }
    if (!wrap.querySelector(".pill") && !wrap.querySelector(".panel")) render();
  }

  // Hosttan gelen mesajlar
  chrome.runtime.onMessage.addListener((m, sender, sendResponse) => {
    if (m.type === "get-status") {
      sendResponse({
        phase: state.phase,
        pct: state.pct,
        status: state.status,
        rid: state.rid,
        title: state.title || currentTitle(),
        isWatch: !!currentVideo()
      });
      return;
    }
    if (m.type === "popup-download") {
      const v = currentVideo();
      if (!v) return;
      state.format = m.format || state.format;
      state.quality = m.quality || state.quality;
      state.title = currentTitle();
      state.rid = "r" + Date.now();
      state.phase = "busy";
      state.pct = 0;
      state.status = "Başlatılıyor…";
      state.open = true;
      render();
      chrome.runtime.sendMessage({
        type: "download",
        rid: state.rid,
        url: v.url,
        format: state.format,
        quality: state.quality
      });
      return;
    }
    if (!m.rid || m.rid !== state.rid) return;
    if (m.type === "status") {
      state.status = m.msg || "";
    } else if (m.type === "progress") {
      state.pct = Math.round(m.pct);
      state.status = (m.stage ? m.stage + " — " : "") + state.pct + "%";
    } else if (m.type === "done") {
      state.phase = "done";
      state.pct = 100;
      state.status = "✓ İndirildi: " + (m.path || "İndirilenler klasörü");
    } else if (m.type === "error") {
      state.phase = "error";
      state.status = m.msg || "Bir hata oluştu.";
    }
    const panel = wrap.querySelector(".panel");
    if (panel && panel._syncPhase) panel._syncPhase();
  });

  // ---------- Navigasyon (YouTube SPA) ----------
  async function onNavigate() {
    const v = currentVideo();
    if (!v) { state.open = false; render(); return; }
    state.title = currentTitle();
    state.phase = "idle";
    state.pct = 0;
    state.status = "";
    state.rid = null;
    state.format = settings.defaultFormat;
    state.quality = settings.defaultQuality;
    render();

    if (settingsLoaded && settings.autoCopy) {
      const ok = await copyUrl(v.url);
      if (ok) toast("✓ Video bağlantısı kopyalandı");
    }
    if (settingsLoaded && settings.autoPanel) {
      state.open = true;
      render();
    }
  }

  window.addEventListener("yt-navigate-finish", onNavigate, true);
  window.addEventListener("popstate", onNavigate, true);

  // Element silinirse yeniden ekle (YouTube bazen DOM'u yeniler)
  setInterval(() => {
    if (!host.isConnected) {
      document.documentElement.appendChild(host);
      render();
    }
  }, 3000);

  onNavigate();
})();
