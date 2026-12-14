"""Package only the source and static assets for the owner-reviewed demo."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
output = root.parent / "Fullmart-dashboard-preview.zip"
for app in ("customer", "partner"):
    for name in ("index.html", "main.dart.js"):
        if not (root / "public" / app / name).is_file():
            raise SystemExit(f"Build the {app} application first")

with ZipFile(output, "w", ZIP_DEFLATED, compresslevel=4) as bundle:
    for name in ("app", "lib", "tests", "scripts", "public", "README.md", ".vercelignore", "package.json", "package-lock.json", "next.config.mjs"):
        path = root / name
        for file in path.rglob("*") if path.is_dir() else [path]:
            if not file.is_file() or file.is_symlink() or file.name.startswith((".env", ".DS_Store")):
                continue
            if file.name == "key.properties" or file.suffix.lower() in {".jks",".pem",".p12",".keystore",".sqlite",".db",".pyc"}:
                continue
            bundle.write(file, file.relative_to(root))
    bundle.writestr(".gitignore","node_modules/\n.next/\ndata/\n.env*\n.vercel/\n")
with ZipFile(output) as archive:
    assert archive.testzip() is None
    print(output.name,len(archive.namelist()),"entries checked")
