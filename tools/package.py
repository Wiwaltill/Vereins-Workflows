"""Create the shared-hosting upload without repository files or live credentials."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
root = Path(__file__).resolve().parent.parent
out = root / 'dist' / 'vereinswerk-webhosting.zip'
out.parent.mkdir(exist_ok=True)
files = ['index.php', 'install.php', 'api.php', '.htaccess', 'LICENSE', 'INSTALLATION.md', 'storage/.htaccess', 'storage/index.php']
for folder in ['app', 'src', 'vendor']:
    files.extend(str(p.relative_to(root)) for p in (root / folder).rglob('*') if p.is_file())
with ZipFile(out, 'w', ZIP_DEFLATED) as archive:
    for name in sorted(files):
        archive.write(root / name, name)
print(out)
