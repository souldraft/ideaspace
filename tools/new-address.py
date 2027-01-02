# #185 (decision 031): copies the website to the second GitHub project, souldraft/getideaspace, which serves getideaspace.com.
#   python tools/new-address.py <folder> [commit]          builds the copy in <folder> (a clone of the second project, or an empty folder)
# Run it after every release with the published commit (default: origin/main), then commit and push <folder>.
# The CNAME file belongs ONLY in that second project. In this one it would send everybody away from the old address, and from their boards.
import io, pathlib, shutil, subprocess, sys, tarfile
ROOT = pathlib.Path(__file__).resolve().parent.parent
WEBSITE = ['index.html', 'privacy.html', 'LICENSE', 'app', 'blog', 'brand', 'site', 'docs/screenshot-mindmap.png']
README = '''# getideaspace.com

The website and web app of [Ideaspace](https://github.com/souldraft/ideaspace), as published. Nothing is edited here: every release is copied from
the main project by `tools/new-address.py`. Source, issues and downloads: https://github.com/souldraft/ideaspace
'''
def git(*a): return subprocess.run(['git', *a], cwd=ROOT, check=True, capture_output=True).stdout
def build(out, ref='origin/main'):
    out = pathlib.Path(out).resolve()
    if out == ROOT or ROOT in out.parents or out in ROOT.parents: sys.exit('The copy must be outside this project.')
    if b'CNAME\n' in git('ls-tree', '--name-only', ref): sys.exit('There is a CNAME file in the main project. It must not be there (decision 031).')
    out.mkdir(parents=True, exist_ok=True)
    if any(out.iterdir()) and not (out / '.git').exists(): sys.exit(f'{out} is not empty and not a clone. Nothing was changed.')
    if (out / '.git').exists():
        at = subprocess.run(['git', 'remote', 'get-url', 'origin'], cwd=out, capture_output=True, text=True).stdout.strip()
        if at and not at.removesuffix('.git').endswith('souldraft/getideaspace'): sys.exit(f'{out} belongs to another project ({at}). Nothing was changed.')
    for f in out.iterdir():
        if f.name != '.git': shutil.rmtree(f) if f.is_dir() else f.unlink()
    with tarfile.open(fileobj=io.BytesIO(git('-c', 'core.autocrlf=false', 'archive', '--format=tar', ref, '--', *WEBSITE))) as t: t.extractall(out, filter='data')
    (out / 'CNAME').write_text('getideaspace.com\n', encoding='utf-8', newline='\n'); (out / '.nojekyll').write_text('', encoding='utf-8')
    (out / 'README.md').write_text(README, encoding='utf-8', newline='\n')
    print(git('rev-parse', '--short', ref).decode().strip(), sum(1 for f in out.rglob('*') if f.is_file() and '.git' not in f.relative_to(out).parts), 'files')
if __name__ == '__main__':
    if len(sys.argv) < 2: sys.exit('Say the folder for the copy.')
    build(*sys.argv[1:3])
