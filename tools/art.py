#!/usr/bin/env python3
"""Paints the game's artwork from design-system/art.json with OpenAI's image API, into app/art/<id>.png.

    python3 tools/art.py --list              the assets, and which are made already
    python3 tools/art.py dragon-idle coin    make these (again)
    python3 tools/art.py --missing           make every asset that has no picture yet
    python3 tools/art.py --all               make them all again

Options: --model (default gpt-image-1), --quality (low, medium, high; default high), --dry (print the prompts, send nothing).
An asset with "from" is a part cut out of another picture (the hatchling's, by tools/cut_hatchling.py), so it lies over that one
exactly: this script does not paint it.

The key: OPENAI_API_KEY in the environment. In a Claude Code cloud session, add it to the environment's network secrets for the
host api.openai.com instead (it is then added to every request to that host; the script sends a placeholder that the proxy replaces).
Each picture costs a few cents to OpenAI, billed to the key's account. Without a key, paste an asset's prompt (the style line, then
the asset's prompt) into ChatGPT and save the picture as app/art/<id>.png: the result is the same.

Only the Python standard library. Pillow, if installed, trims the transparent margin and scales the picture to twice its size in
the app (the @2x a phone needs); without it the picture is saved as it comes.
"""
import base64, json, os, sys, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = json.load(open(os.path.join(ROOT, 'design-system', 'art.json'), encoding='utf-8'))
OUT = os.path.join(ROOT, ART['out'])
API = 'https://api.openai.com/v1/images/generations'


def prompt(a):
    return '\n\n'.join([ART['style'], 'Colours: ' + ART['palette'], 'Subject: ' + a['prompt']])


def path(a): return os.path.join(OUT, a['id'] + '.png')


def finish(a, data):
    """trim the empty margin and scale to 2x the size the app draws it at, keeping the aspect"""
    try:
        from PIL import Image
        import io
    except ImportError:
        return data
    im = Image.open(io.BytesIO(data)).convert('RGBA')
    if not a.get('opaque'):
        box = im.getbbox()
        if box: im = im.crop(box)
    w, h = a['size'][0] * 2, a['size'][1] * 2
    if a.get('opaque'):
        im = im.resize((w, h), Image.LANCZOS) if im.size[0] * h == im.size[1] * w else cover(im, w, h)
    else:
        k = min(w / im.size[0], h / im.size[1]); im = im.resize((max(1, round(im.size[0] * k)), max(1, round(im.size[1] * k))), Image.LANCZOS)
    buf = io.BytesIO(); im.save(buf, 'PNG', optimize=True); return buf.getvalue()


def cover(im, w, h):
    from PIL import Image
    k = max(w / im.size[0], h / im.size[1]); im = im.resize((round(im.size[0] * k), round(im.size[1] * k)), Image.LANCZOS)
    x, y = (im.size[0] - w) // 2, (im.size[1] - h) // 2
    return im.crop((x, y, x + w, y + h))


def make(a, model, quality):
    body = {'model': model, 'prompt': prompt(a), 'size': a.get('gen', '1024x1024'), 'quality': quality, 'n': 1,
            'background': 'opaque' if a.get('opaque') else 'transparent', 'output_format': 'png'}
    req = urllib.request.Request(API, data=json.dumps(body).encode(), method='POST', headers={
        'Content-Type': 'application/json', 'Authorization': 'Bearer ' + os.environ.get('OPENAI_API_KEY', 'sk-placeholder')})
    try:
        with urllib.request.urlopen(req, timeout=300) as r: res = json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit('%s: OpenAI said %s: %s' % (a['id'], e.code, e.read().decode(errors='replace')[:600]))
    data = finish(a, base64.b64decode(res['data'][0]['b64_json']))
    os.makedirs(OUT, exist_ok=True)
    open(path(a), 'wb').write(data)
    print('made', os.path.relpath(path(a), ROOT))


def main(args):
    opt = lambda name, d: args[args.index(name) + 1] if name in args else d
    model, quality = opt('--model', 'gpt-image-1'), opt('--quality', 'high')
    ids = [x for i, x in enumerate(args) if not x.startswith('--') and (i == 0 or args[i - 1] not in ('--model', '--quality'))]
    by = {a['id']: a for a in ART['assets']}
    if '--list' in args or not args:
        for a in ART['assets']:
            print('%-14s %-5s %4dx%-4d %s' % (a['id'], 'made' if os.path.exists(path(a)) else '-', a['size'][0], a['size'][1], a['replaces']))
        return
    unknown = [i for i in ids if i not in by]
    if unknown: sys.exit('Not in design-system/art.json: ' + ', '.join(unknown))
    todo = ART['assets'] if '--all' in args else [a for a in ART['assets'] if not os.path.exists(path(a))] if '--missing' in args else [by[i] for i in ids]
    for a in todo:
        if a.get('from'):   # a part cut from another picture, so it lies over it exactly: not painted on its own
            print('%s is cut from %s: run python3 tools/cut_hatchling.py after painting that' % (a['id'], a['from']))
            continue
        if '--dry' in args: print('--- %s (%s)\n%s\n' % (a['id'], a.get('gen', '1024x1024'), prompt(a)))
        else: make(a, model, quality)


if __name__ == '__main__':
    main(sys.argv[1:])
