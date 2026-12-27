const QUALITIES = [
  ["2160", "2160p 4K"], ["1440", "1440p 2K"], ["1080", "1080p HD"],
  ["720", "720p HD"], ["480", "480p"], ["360", "360p"]
];

const $ = (id) => document.getElementById(id);
let pollTimer = null;
let fmt = "mp4";
let qual = "1080";

const manifest = chrome.runtime.getManifest();
$("ver").textContent = "v" + manifest.version;

// --- ayarlar ---
const defaults = { autoCopy: true, autoPanel: false, defaultFormat: "mp4", defaultQuality: "1080" };
chrome.storage.sync.get(defaults).then((s) => {
  $("autoCopy").checked = s.autoCopy;
  $("autoPanel").checked = s.autoPanel;
  $("defaultFormat").value = s.defaultFormat;
  $("defaultQuality").value = s.defaultQuality;
  fmt = s.defaultFormat;
  qual = s.defaultQuality;
  syncFormat();
});

$("autoCopy").addEventListener("change", (e) => chrome.storage.sync.set({ autoCopy: e.target.checked }));
$("autoPanel").addEventListener("change", (e) => chrome.storage.sync.set({ autoPanel: e.target.checked }));
$("defaultFormat").addEventListener("change", (e) => chrome.storage.sync.set({ defaultFormat: e.target.value }));
$("defaultQuality").addEventListener("change", (e) => chrome.storage.sync.set({ defaultQuality: e.target.value }));

$("setHead").addEventListener("click", () => {
  const b = $("setBox");
  b.classList.toggle("closed");
  b.querySelector(".ar").textContent = b.classList.contains("closed") ? "▶" : "▼";
});

// --- kalite listesi ---
for (const [v, label] of QUALITIES) {
  const o = document.createElement("option");
  o.value = v;
  o.textContent = label;
  $("qual").appendChild(o);
}
$("qual").value = qual;

function syncFormat() {
  document.querySelector(".f-mp4").classList.toggle("sel", fmt === "mp4");
  document.querySelector(".f-mp3").classList.toggle("sel", fmt === "mp3");
  document.querySelector(".qwrap").style.display = fmt === "mp4" ? "block" : "none";
}
document.querySelector(".f-mp4").addEventListener("click", () => {
  fmt = "mp4";
  chrome.storage.sync.set({ defaultFormat: "mp4" });
  $("defaultFormat").value = "mp4";
  syncFormat();
});
document.querySelector(".f-mp3").addEventListener("click", () => {
  fmt = "mp3";
  chrome.storage.sync.set({ defaultFormat: "mp3" });
  $("defaultFormat").value = "mp3";
  syncFormat();
});
$("qual").addEventListener("change", () => {
  qual = $("qual").value;
  chrome.storage.sync.set({ defaultQuality: qual });
});

// --- aktif sekmedeki video durumunu al ---
async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

function sendToTab(msg) {
  return activeTab().then((tab) => {
    if (!tab || !tab.id) return null;
    return chrome.tabs.sendMessage(tab.id, msg).catch(() => null);
  });
}

async function refresh() {
  const st = await sendToTab({ type: "get-status" });
  if (!st || !st.isWatch) {
    $("noVideo").style.display = "block";
    $("videoUI").style.display = "none";
    stopPoll();
    return;
  }
  $("noVideo").style.display = "none";
  $("videoUI").style.display = "flex";
  $("vtitle").textContent = st.title || "Video";
  renderPhase(st);
}

function renderPhase(st) {
  const busy = st.phase === "busy";
  const dl = $("dlBtn");
  dl.disabled = busy;
  dl.textContent = busy ? "İNDİRİLİYOR…" : "⬇  İNDİR";
  dl.style.display = busy ? "none" : "block";
  $("bar").style.display = busy ? "block" : "none";
  $("bar").firstElementChild.style.width = st.pct + "%";
  const stEl = $("st");
  stEl.className = "st " + (st.phase === "error" ? "err" : st.phase === "done" ? "okc" : "");
  if (st.status) {
    stEl.textContent = st.status;
    stEl.style.display = "block";
  } else {
    stEl.style.display = "none";
  }
  if (busy) startPoll();
  else stopPoll();
}

function startPoll() {
  if (pollTimer) return;
  pollTimer = setInterval(async () => {
    const st = await sendToTab({ type: "get-status" });
    if (st) renderPhase(st);
    if (!st || st.phase !== "busy") stopPoll();
  }, 700);
}
function stopPoll() {
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
}

$("dlBtn").addEventListener("click", async () => {
  await sendToTab({ type: "popup-download", format: fmt, quality: $("qual").value });
  setTimeout(refresh, 300);
});

refresh();
