const defaults = {
  autoCopy: true,
  autoPanel: false,
  defaultFormat: "mp4",
  defaultQuality: "1080"
};

const $ = (id) => document.getElementById(id);

chrome.storage.sync.get(defaults).then((s) => {
  $("autoCopy").checked = s.autoCopy;
  $("autoPanel").checked = s.autoPanel;
  $("defaultFormat").value = s.defaultFormat;
  $("defaultQuality").value = s.defaultQuality;
});

$("autoCopy").addEventListener("change", (e) => chrome.storage.sync.set({ autoCopy: e.target.checked }));
$("autoPanel").addEventListener("change", (e) => chrome.storage.sync.set({ autoPanel: e.target.checked }));
$("defaultFormat").addEventListener("change", (e) => chrome.storage.sync.set({ defaultFormat: e.target.value }));
$("defaultQuality").addEventListener("change", (e) => chrome.storage.sync.set({ defaultQuality: e.target.value }));

const manifest = chrome.runtime.getManifest();
$("ver").textContent = "v" + manifest.version;
