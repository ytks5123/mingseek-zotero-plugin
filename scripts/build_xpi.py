#!/usr/bin/env python3
from __future__ import annotations

import json
from pathlib import Path
import shutil
import zipfile

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
VERSION = MANIFEST["version"]
ZOTERO_APP = MANIFEST["applications"]["zotero"]
DIST = ROOT / "dist"
DIST.mkdir(parents=True, exist_ok=True)
OUT_XPI = DIST / f"mingseek-zotero-v{VERSION}.xpi"
LATEST_XPI = DIST / "mingseek-zotero.xpi"

INCLUDE_FILES = [
    "manifest.json",
    "prefs.js",
    "bootstrap.js",
    "content/copilot.js",
    "content/api.js",
    "content/mingseek.js",
    "content/preferences.xhtml",
    "content/icons/icon-48.png",
    "content/icons/icon-96.png",
    "content/icons/icon.svg",
    "content/icons/icon-16.svg",
    "content/icons/icon-20.svg",
    "locale/en-US/mingseek.ftl",
    "locale/zh-CN/mingseek.ftl",
]


def build() -> Path:
    with zipfile.ZipFile(OUT_XPI, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for rel in INCLUDE_FILES:
            src = ROOT / rel
            if not src.is_file():
                raise FileNotFoundError(f"Missing plugin asset: {src}")
            zf.write(src, arcname=rel)
    shutil.copyfile(OUT_XPI, LATEST_XPI)

    updates_payload = {
        "addons": {
            ZOTERO_APP["id"]: {
                "updates": [
                    {
                        "version": VERSION,
                        "update_link": "https://mingseek.com/assets/downloads/mingseek-zotero.xpi",
                        "applications": {
                            "zotero": {
                                "strict_min_version": ZOTERO_APP["strict_min_version"],
                                "strict_max_version": ZOTERO_APP["strict_max_version"],
                            }
                        },
                    }
                ]
            }
        }
    }
    updates_text = json.dumps(updates_payload, ensure_ascii=False, indent=2) + "\n"
    (DIST / "zotero-updates.json").write_text(updates_text, encoding="utf-8")

    frontend_dl_dir = ROOT.parent / "paddle_typst_front_v2" / "assets" / "downloads"
    if frontend_dl_dir.parent.is_dir():
        frontend_dl_dir.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(OUT_XPI, frontend_dl_dir / "mingseek-zotero.xpi")
        (frontend_dl_dir / "zotero-updates.json").write_text(updates_text, encoding="utf-8")
        print(f"Copied XPI and zotero-updates.json to {frontend_dl_dir}")
    print(f"Built {OUT_XPI} ({OUT_XPI.stat().st_size} bytes)")
    return OUT_XPI


if __name__ == "__main__":
    build()
