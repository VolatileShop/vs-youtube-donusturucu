# -*- coding: utf-8 -*-
"""
VS Youtube Video Donusturucu - yerel yardimci uygulama (native messaging host)
Chrome eklentisinden indir komutlari alir, yt-dlp ile indirir, ilerlemeyi geri yollar.

Calistirma sekli: Chrome tarafindan stdio uzerinden baslatilir (dogrudan calistirilmaz).
"""

import json
import os
import re
import struct
import subprocess
import sys
import threading
import time
import urllib.request
import zipfile
from pathlib import Path

HOST_VERSION = "1.0.0"
HOST_NAME = "com.volatileshop.vs_yt"
REPO_LATEST_API = "https://api.github.com/repos/VolatileShop/vs-youtube-donusturucu/releases/latest"

HOST_DIR = Path(sys.executable).parent if getattr(sys, "frozen", False) else Path(__file__).parent
EXT_DIR = HOST_DIR / "extension"

YTDLP = HOST_DIR / "yt-dlp.exe"
FFMPEG_DIR = HOST_DIR

_send_lock = threading.Lock()
_proc_lock = threading.Lock()
_proc = None            # su an calisan yt-dlp sureci
_cancel_requested = False


def send(obj) -> None:
    data = json.dumps(obj, ensure_ascii=False).encode("utf-8")
    with _send_lock:
        sys.stdout.buffer.write(struct.pack("<I", len(data)))
        sys.stdout.buffer.write(data)
        sys.stdout.buffer.flush()


def read_message():
    raw = sys.stdin.buffer.read(4)
    if len(raw) < 4:
        return None
    (length,) = struct.unpack("<I", raw)
    if length == 0 or length > 1024 * 1024:
        return None
    data = sys.stdin.buffer.read(length)
    if len(data) < length:
        return None
    try:
        return json.loads(data.decode("utf-8"))
    except (ValueError, UnicodeDecodeError):
        return None


def downloads_dir() -> str:
    home = Path.home()
    dl = home / "Downloads"
    if dl.is_dir():
        return str(dl)
    alt = home / "İndirilenler"
    if alt.is_dir():
        return str(alt)
    return str(home)


def build_args(url: str, fmt: str, quality: str, outdir: str) -> list:
    """yt-dlp komut satirini olusturur."""
    try:
        h = int(quality)
    except (TypeError, ValueError):
        h = 1080

    args = [str(YTDLP), "--newline", "--progress", "--no-playlist", "--no-warnings"]
    args += ["--print", "after_move:filepath"]
    args += ["-P", outdir]

    if fmt == "mp3":
        args += ["-x", "--audio-format", "mp3", "--audio-quality", "0"]
    else:
        fmt_str = "bv*[height<=%d]+ba[ext=m4a]/bv*[height<=%d]+ba/b[height<=%d]" % (h, h, h)
        args += ["-f", fmt_str, "--merge-output-format", "mp4"]

    args += ["--ffmpeg-location", str(FFMPEG_DIR)]
    args.append(url)
    return args


def stop_process(proc) -> None:
    """Windows'ta agac halinde sonlandir (ffmpeg cocuk sureci dahil)."""
    if proc is None or proc.poll() is not None:
        return
    try:
        subprocess.run(
            ["taskkill", "/F", "/T", "/PID", str(proc.pid)],
            capture_output=True, timeout=10
        )
    except Exception:
        try:
            proc.kill()
        except Exception:
            pass


# ---------- Eklenti otomatik guncellemesi ----------
def _ext_version_of(manifest_path) -> str:
    try:
        with open(manifest_path, "r", encoding="utf-8") as f:
            return json.load(f).get("version", "0")
    except Exception:
        return "0"


def _cmpver(a: str, b: str) -> int:
    def parts(v):
        return [int(x) for x in re.findall(r"\d+", v)] or [0]
    pa, pb = parts(a), parts(b)
    while len(pa) < len(pb):
        pa.append(0)
    while len(pb) < len(pa):
        pb.append(0)
    return (pa > pb) - (pa < pb)


def auto_update_extension() -> None:
    """GitHub'daki en son surumu kontrol eder, eklenti klasorunu gunceller.
    Yeni surum Chrome'un bir sonraki baslamasinda devreye girer."""
    tmp = old = None
    try:
        if not EXT_DIR.is_dir():
            return
        local = _ext_version_of(EXT_DIR / "manifest.json")

        req = urllib.request.Request(REPO_LATEST_API, headers={"User-Agent": "vs-yt-host"})
        data = json.loads(urllib.request.urlopen(req, timeout=15).read().decode("utf-8"))
        zip_url = None
        for a in data.get("assets", []):
            if a.get("name") == "extension.zip":
                zip_url = a.get("browser_download_url")
                break
        if not zip_url:
            return

        req = urllib.request.Request(zip_url, headers={"User-Agent": "vs-yt-host"})
        zip_data = urllib.request.urlopen(req, timeout=60).read()
        import io, shutil
        names = []
        with zipfile.ZipFile(io.BytesIO(zip_data)) as z:
            names = z.namelist()
            if not any(n == "extension/manifest.json" or n.endswith("/extension/manifest.json") for n in names):
                return
            version = "0"
            for n in names:
                if n.endswith("manifest.json"):
                    version = _ext_version_of(io.BytesIO(z.read(n)))
                    break
            if _cmpver(version, local) <= 0:
                return

        tmp = Path(str(EXT_DIR) + ".new")
        old = Path(str(EXT_DIR) + ".old")
        if tmp.exists():
            shutil.rmtree(tmp, ignore_errors=True)
        if old.exists():
            shutil.rmtree(old, ignore_errors=True)
        with zipfile.ZipFile(io.BytesIO(zip_data)) as z:
            for n in names:
                if not n.endswith("/"):
                    z.extract(n, tmp)
        new_ext = tmp / "extension"
        if not (new_ext / "manifest.json").is_file():
            new_ext = tmp

        os.rename(EXT_DIR, old)
        try:
            os.rename(new_ext, EXT_DIR)
        except OSError:
            os.rename(old, EXT_DIR)  # klasor kilitli olabilir; geri al
            shutil.rmtree(tmp, ignore_errors=True)
            return
        shutil.rmtree(old, ignore_errors=True)
        shutil.rmtree(tmp, ignore_errors=True)
    except Exception:
        if tmp and tmp.exists():
            import shutil
            shutil.rmtree(tmp, ignore_errors=True)


def stream_reader(stream, sink):
    """Yt-dlp cikisini satir satir okuyup sink listesine atan yardimci thread."""
    for line in iter(stream.readline, ""):
        sink.append(line.rstrip("\r\n"))
        if len(sink) > 400:
            del sink[:200]
    try:
        stream.close()
    except Exception:
        pass


def handle_download(msg) -> None:
    global _proc, _cancel_requested

    rid = msg.get("rid")
    url = (msg.get("url") or "").strip()
    fmt = msg.get("format") or "mp4"
    quality = msg.get("quality") or "1080"

    if not url or not re.match(r"^https?://(www\.)?(youtube\.com|youtu\.be)/", url):
        send({"type": "error", "rid": rid, "msg": "Gecersiz video baglantisi."})
        return

    if not YTDLP.is_file():
        send({"type": "error", "rid": rid,
              "msg": "yt-dlp.exe bulunamadi. Kurulumu tekrar calistirin (kurulum.ps1)."})
        return

    with _proc_lock:
        if _proc is not None and _proc.poll() is None:
            send({"type": "error", "rid": rid,
                  "msg": "Zaten bir indirme suruyor. Once bitmesini veya iptal etmeyi bekleyin."})
            return
        _cancel_requested = False

    outdir = downloads_dir()
    args = build_args(url, fmt, quality, outdir)

    env = dict(os.environ)
    env["PATH"] = str(HOST_DIR) + os.pathsep + env.get("PATH", "")

    try:
        proc = subprocess.Popen(
            args,
            stdin=subprocess.DEVNULL,  # miras kalani pipe stdio PyInstaller baslangicini kilitliyor
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            encoding="utf-8",
            errors="replace",
            cwd=str(HOST_DIR),
            env=env,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
    except OSError as e:
        send({"type": "error", "rid": rid, "msg": "yt-dlp baslatilamadi: %s" % e})
        return

    with _proc_lock:
        _proc = proc

    send({"type": "status", "rid": rid, "msg": "Video bilgileri aliniyor..."})

    stdout_lines = []
    stderr_lines = []
    t_out = threading.Thread(target=stream_reader, args=(proc.stdout, stdout_lines), daemon=True)
    t_err = threading.Thread(target=stream_reader, args=(proc.stderr, stderr_lines), daemon=True)
    t_out.start()
    t_err.start()

    pct_re = re.compile(r"\[download\]\s+([\d.]+)%")
    filepath = None
    last_stage = ""

    # stdout'tan canli ilerleme satirlarini iste; stream_reader zaten topluyor,
    # burada periyodik olarak tarayip yeni ilerleme satirlarini isliyoruz.
    seen = 0
    while proc.poll() is None:
        time.sleep(0.3)
        if _cancel_requested:
            stop_process(proc)
            break
        new = stdout_lines[seen:]
        seen = len(stdout_lines)
        for line in new:
            m = pct_re.search(line)
            if m:
                pct = float(m.group(1))
                stage = "Indiriliyor"
                send({"type": "progress", "rid": rid, "pct": pct, "stage": stage})
            elif line.startswith("[Merger]"):
                if last_stage != "merge":
                    last_stage = "merge"
                    send({"type": "status", "rid": rid, "msg": "Video ve ses birlestiriliyor..."})
            elif line.startswith("[ExtractAudio]"):
                if last_stage != "audio":
                    last_stage = "audio"
                    send({"type": "status", "rid": rid, "msg": "MP3'e cevriliyor..."})
            elif line.strip() and not line.startswith("[") and os.path.isabs(line.strip()):
                filepath = line.strip()

    t_out.join(timeout=5)
    t_err.join(timeout=5)

    code = proc.returncode
    with _proc_lock:
        _proc = None

    if _cancel_requested:
        send({"type": "error", "rid": rid, "msg": "Indirme iptal edildi."})
        return

    if code == 0:
        if not filepath:
            for line in reversed(stdout_lines):
                s = line.strip()
                if s and not s.startswith("[") and os.path.isabs(s):
                    filepath = s
                    break
        send({"type": "done", "rid": rid, "path": filepath or outdir})
    else:
        tail = [l for l in stderr_lines if l.strip()][-4:]
        detail = " | ".join(tail) if tail else "yt-dlp %d koduyla cikti" % code
        detail = detail[:500]
        send({"type": "error", "rid": rid, "msg": "Indirme basarisiz: " + detail})


def handle_cancel(msg) -> None:
    global _cancel_requested
    rid = msg.get("rid")
    with _proc_lock:
        active_rid = _proc is not None
    if not active_rid:
        return
    # Sadece ilgili istegin iptalini isaretle (tek indirme destekleniyor)
    _cancel_requested = True
    with _proc_lock:
        proc = _proc
    stop_process(proc)


def safe_handle(fn, msg) -> None:
    """Thread icinde yakalanmayan hatalari yakala; yoksa Chrome sonsuza kadar bekler."""
    try:
        fn(msg)
    except Exception as e:
        try:
            send({"type": "error", "rid": msg.get("rid"),
                  "msg": "Host hatasi: %s: %s" % (type(e).__name__, e)})
        except Exception:
            pass
        try:
            import traceback, tempfile
            log = os.path.join(tempfile.gettempdir(), "vs-yt-host-crash.log")
            with open(log, "a", encoding="utf-8") as f:
                f.write("=== %s ===\n" % time.strftime("%Y-%m-%d %H:%M:%S"))
                traceback.print_exc(file=f)
        except Exception:
            pass


def main() -> None:
    send({"type": "hello", "version": HOST_VERSION})
    # Eklenti guncellemesini arka planda kontrol et
    threading.Thread(target=auto_update_extension, daemon=True).start()
    while True:
        msg = read_message()
        if msg is None:
            break
        cmd = msg.get("cmd")
        if cmd == "download":
            threading.Thread(target=safe_handle, args=(handle_download, msg), daemon=True).start()
        elif cmd == "cancel":
            safe_handle(handle_cancel, msg)
        elif cmd == "ping":
            send({"type": "pong", "rid": msg.get("rid"), "version": HOST_VERSION})
        else:
            send({"type": "error", "rid": msg.get("rid"), "msg": "Bilinmeyen komut: %s" % cmd})


if __name__ == "__main__":
    try:
        main()
    except (BrokenPipeError, OSError):
        pass
    except Exception as e:  # son care: sessiz cik, Chrome kilitlenmesin
        try:
            send({"type": "error", "rid": None, "msg": "Host hatasi: %s" % e})
        except Exception:
            pass
