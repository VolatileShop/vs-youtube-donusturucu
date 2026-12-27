// VS Youtube Video Donusturucu - YouTube sayfa icerigi betigi
// Video acildiginda baglantiyi kopyalar; indirme akisi popup uzerinden yonetilir.

(() => {
  if (window.__vsYtInjected) return;
  window.__vsYtInjected = true;

  const settings = { autoCopy: true };
  chrome.storage.sync.get(settings).then((s) => Object.assign(settings, s));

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

  // ---------- Baglanti kopyalama + toast ----------
  let toastEl = null;
  let toastTimer = null;

  function toast(text) {
    if (!toastEl || !toastEl.isConnected) {
      toastEl = document.createElement("div");
      toastEl.style.cssText = [
        "position:fixed", "right:16px", "bottom:16px", "z-index:2147483647",
        "background:#ff0033", "color:#fff", "border-radius:999px",
        "padding:7px 14px", "font-size:12px", "font-weight:600",
        "font-family:'Roboto','Segoe UI',Arial,sans-serif",
        "box-shadow:0 2px 12px rgba(0,0,0,.45)",
        "opacity:0", "transition:opacity .2s", "pointer-events:none"
      ].join(";");
      document.documentElement.appendChild(toastEl);
    }
    toastEl.textContent = text;
    toastEl.style.opacity = "1";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { if (toastEl) toastEl.style.opacity = "0"; }, 2200);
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

  // ---------- Indirme durumu (popup buradan okur) ----------
  const state = {
    phase: "idle", // idle | busy | done | error
    pct: 0,
    status: "",
    rid: null
  };

  // Hosttan / popup'tan gelen mesajlar
  chrome.runtime.onMessage.addListener((m, sender, sendResponse) => {
    if (m.type === "get-status") {
      sendResponse({
        phase: state.phase,
        pct: state.pct,
        status: state.status,
        rid: state.rid,
        title: currentTitle(),
        isWatch: !!currentVideo()
      });
      return;
    }
    if (m.type === "popup-download") {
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
        format: m.format,
        quality: m.quality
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
  });

  // ---------- Navigasyon (YouTube SPA) ----------
  async function onNavigate() {
    const v = currentVideo();
    if (!v) return;
    if (settings.autoCopy) {
      const ok = await copyUrl(v.url);
      if (ok) toast("✓ Video bağlantısı kopyalandı");
    }
  }

  window.addEventListener("yt-navigate-finish", onNavigate, true);
  window.addEventListener("popstate", onNavigate, true);
  onNavigate();
})();
