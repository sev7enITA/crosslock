"""Build a Chrome Web Store ZIP from the tracked runtime files."""

import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


ROOT = Path(__file__).resolve().parents[1]
RUNTIME_FILES = (
    "manifest.json", "background.js", "cart.js", "catalog-links.js", "catalog.js",
    "content.js", "library.js", "matcher.js", "popup.html", "popup.js",
    "storefront.js", "styles.css", "notice.html", "notice.js", "notice.css", "icons/icon16.png", "icons/icon48.png",
    "icons/icon128.png", "LICENSE",
)


def build():
    manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    content_scripts = manifest["content_scripts"]
    action = manifest["action"]
    manifest_files = {
        manifest["background"]["service_worker"], action["default_popup"],
        *manifest["icons"].values(), *action["default_icon"].values(),
        *(path for resource in manifest["web_accessible_resources"] for path in resource["resources"]),
        *(path for script in content_scripts for path in script["js"] + script["css"]),
    }
    if manifest["manifest_version"] != 3 or not manifest_files.issubset(RUNTIME_FILES):
        raise ValueError("The package must include the complete Manifest V3 runtime.")

    contents = {file: (ROOT / file).read_bytes() for file in sorted(RUNTIME_FILES)}
    output = ROOT / "output" / f"crosslock-{manifest['version']}-chrome-web-store.zip"
    output.parent.mkdir(exist_ok=True)
    temporary = output.with_suffix(".zip.tmp")
    try:
        with ZipFile(temporary, "w", compression=ZIP_DEFLATED) as archive:
            for name, data in contents.items():
                archive.writestr(ZipInfo(name), data, compress_type=ZIP_DEFLATED)
        with ZipFile(temporary) as archive:
            if archive.testzip() or archive.namelist() != list(contents):
                raise ValueError("The extension ZIP failed validation.")
        temporary.replace(output)
    finally:
        temporary.unlink(missing_ok=True)
    print(output)


if __name__ == "__main__":
    build()
