#!/usr/bin/env python3
"""Build index.html from src/ + the sprite atlases.

Layout: game code in src/ (or at the repo root), atlases as *.b64 at the repo
root or in assets/, the Android manifest at the root or in android/.

The version is read from VERSION and written into every string that shows it,
so the splash, the settings screen and the APK cannot disagree.
"""
import base64, os, re

ROOT = os.path.dirname(os.path.abspath(__file__))

def find(*names):
    for p in (os.path.join(ROOT, *names), os.path.join(ROOT, names[-1])):
        if os.path.exists(p):
            return p
    raise SystemExit('missing: ' + '/'.join(names))

def read(*names):
    return open(find(*names), encoding='utf-8').read()

def version():
    # One place the number lives: VERSION. build.sh stamps it into the manifest
    # and this script stamps it into the page, so the screen and the package
    # cannot disagree.
    with open(os.path.join(ROOT, 'VERSION'), encoding='utf-8') as f:
        v = f.read().strip()
    if not re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+', v):
        raise SystemExit('VERSION is not x.y.z: %r' % v)
    return v

VERSION = version()

ASSETS = ['hero', 'ghost', 'beast', 'wolf', 'boss', 'tiles', 'bgfar', 'bgmid', 'bgnear']
lines = []
for name in ASSETS:
    var = name.upper() + '_ATLAS'
    p = os.path.join(ROOT, 'assets', name + '.b64')
    if not os.path.exists(p):
        p = os.path.join(ROOT, name + '.b64')
    if os.path.exists(p):
        data = open(p).read().strip()
        if not data.startswith('data:'):
            data = 'data:image/png;base64,' + data
        lines.append('var %s = "%s";' % (var, data))
atlas_js = '<script>\n' + '\n'.join(lines) + '\n</script>\n' if lines else ''

banner = base64.b64encode(open(find('title.jpg'), 'rb').read()).decode()

parts = [read('src', '01-head.html'), read('src', '02-body.html')]
parts.append('<script>\nvar BANNER_DATA = "data:image/jpeg;base64,%s";\n</script>\n' % banner)
parts.append(atlas_js)
for f in ['03-core.js', '04-data.js', '05-art.js', '06-world.js', '07-ui.js']:
    parts.append('<script>\n' + read('src', f) + '\n</script>\n')
parts.append('</body>\n</html>\n')
out = ''.join(parts)

out = re.sub(r"var LK_VERSION = '[0-9.]+';", "var LK_VERSION = '%s';" % VERSION, out)
out = re.sub(r'النسخة [0-9.]+', 'النسخة ' + VERSION, out)

shown = re.findall(r'النسخة [0-9.]+', out)
assert shown and all(x == 'النسخة ' + VERSION for x in shown), shown

open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8').write(out)
print('version', VERSION, 'bytes', len(out.encode('utf-8')), 'atlases', len(lines))
