// VS Youtube Video Donusturucu - arka plan servisi
// Eklenti (content script) <-> yerel yardimci uygulama (native messaging) arasindaki koprü

const NATIVE_HOST = "com.volatileshop.vs_yt";

let nativePort = null;
// rid -> { tabId } aktif indirmeler
const pending = new Map();

function relayToTab(tabId, msg) {
  if (tabId == null) return;
  chrome.tabs.sendMessage(tabId, msg).catch(() => {});
}

function failAll(reason) {
  for (const [rid, job] of pending) {
    relayToTab(job.tabId, { type: "error", rid, msg: reason });
  }
  pending.clear();
}

function ensurePort() {
  if (nativePort) return nativePort;

  nativePort = chrome.runtime.connectNative(NATIVE_HOST);

  nativePort.onMessage.addListener((m) => {
    const job = pending.get(m.rid);
    if (!job) return;
    relayToTab(job.tabId, m);
    if (m.type === "done" || m.type === "error") {
      pending.delete(m.rid);
    }
  });

  nativePort.onDisconnect.addListener(() => {
    const err = chrome.runtime.lastError?.message || "";
    nativePort = null;
    let msg = "Yardımcı uygulama bağlantısı koptu.";
    if (err.includes("forbidden") || err.includes("not found") || err.includes("cannot be found")) {
      msg = "Yerel yardımcı uygulama kurulu değil. Kurulumu tekrar çalıştırın (kurulum.ps1).";
    } else if (err.includes("exited") || err.includes("Error")) {
      msg = "Yerel yardımcı uygulama beklenmedik şekilde kapandı.";
    }
    failAll(msg);
  });

  return nativePort;
}

function postToHost(payload, onFail) {
  try {
    ensurePort().postMessage(payload);
    return true;
  } catch (e) {
    // Port bozulmus olabilir, bir kez daha deneyip yoksa hata dondur
    nativePort = null;
    try {
      ensurePort().postMessage(payload);
      return true;
    } catch (e2) {
      if (onFail) onFail(e2);
      return false;
    }
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "download") {
    const tabId = sender.tab?.id;
    if (tabId == null) return;
    pending.set(msg.rid, { tabId });
    const ok = postToHost(
      { cmd: "download", rid: msg.rid, url: msg.url, format: msg.format, quality: msg.quality },
      (e) => {
        pending.delete(msg.rid);
        relayToTab(tabId, { type: "error", rid: msg.rid, msg: "Yardımcı uygulamaya ulaşılamadı: " + e.message });
      }
    );
    sendResponse({ ok });
  } else if (msg.type === "cancel") {
    postToHost({ cmd: "cancel", rid: msg.rid });
  } else if (msg.type === "pingHost") {
    postToHost({ cmd: "ping", rid: msg.rid });
    sendResponse({ ok: true });
  }
});
