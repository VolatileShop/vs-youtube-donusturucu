# -*- mode: python ; coding: utf-8 -*-
# VS Youtube Video Donusturucu - yerel yardimci uygulama derleme tanimi
# PyInstaller tek klasor (onedir) modu: dist/vs-yt-host/ klasoru olusur.

a = Analysis(
    ['host\\host.py'],
    pathex=[],
    binaries=[],
    datas=[],
    hiddenimports=[],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[
        'tkinter',
        'unittest',
        'xmlrpc',
        'pydoc_data',
    ],
    noarchive=False,
)

pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name='vs-yt-host',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    console=False,
    disable_windowed_traceback=False,
)

coll = COLLECT(
    exe,
    a.binaries,
    a.datas,
    strip=False,
    upx=False,
    name='vs-yt-host',
)
