#!/usr/bin/env python3
"""Make a Meshy "merged animations" .glb small enough for a phone.

  python3 tools/shrink-glb.py in.glb models/bram.glb --trim Left_Slash=0.4:1.1 --drop Walking --glow

Shrinks the texture to a JPEG, drops unused clips, cuts a long clip down to one move, and with --glow
makes the hot orange and red parts of the texture light up by themselves. Needs Pillow."""
import argparse, io, json, struct
from PIL import Image, ImageChops

SIZE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
BYTES = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}

ap = argparse.ArgumentParser()
ap.add_argument('src'), ap.add_argument('out')
ap.add_argument('--tex', type=int, default=1024)
ap.add_argument('--trim', action='append', default=[], metavar='CLIP=FROM:TO')
ap.add_argument('--drop', action='append', default=[], metavar='CLIP')
ap.add_argument('--glow', action='store_true')
a = ap.parse_args()

data = open(a.src, 'rb').read()
n = struct.unpack_from('<I', data, 12)[0]
g = json.loads(data[20:20 + n])
blob = data[28 + n:]
views = [blob[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in g['bufferViews']]

def add_view(b):
    views.append(b)
    g['bufferViews'].append({'buffer': 0, 'byteLength': len(b)})
    return len(views) - 1

def floats(i):
    acc = g['accessors'][i]
    assert acc['componentType'] == 5126 and 'byteStride' not in g['bufferViews'][acc['bufferView']], 'unexpected animation layout'
    w = SIZE[acc['type']]
    v = struct.unpack_from('<%df' % (acc['count'] * w), views[acc['bufferView']], acc.get('byteOffset', 0))
    return [v[k:k + w] for k in range(0, len(v), w)]

def add_floats(rows, kind):
    flat = [x for r in rows for x in r]
    g['accessors'].append({'bufferView': add_view(struct.pack('<%df' % len(flat), *flat)), 'componentType': 5126,
                           'count': len(rows), 'type': kind, 'min': [min(c) for c in zip(*rows)], 'max': [max(c) for c in zip(*rows)]})
    return len(g['accessors']) - 1

names = [c.get('name') for c in g.get('animations', [])]
for want in [t.split('=')[0] for t in a.trim] + a.drop:
    assert want in names, 'no clip called %s; the file has %s' % (want, names)
g['animations'] = [c for c in g.get('animations', []) if c.get('name') not in a.drop]

for t in a.trim:
    name, span = t.split('=')
    lo, hi = map(float, span.split(':'))
    for clip in g['animations']:
        if clip.get('name') != name:
            continue
        for s in clip['samplers']:
            assert s.get('interpolation', 'LINEAR') != 'CUBICSPLINE'
            times, vals, kind = [r[0] for r in floats(s['input'])], floats(s['output']), g['accessors'][s['output']]['type']
            keep = [k for k, x in enumerate(times) if lo <= x <= hi]
            if len(keep) < 2:  # a bone that barely moves: hold the pose it had
                k = max([0] + [k for k, x in enumerate(times) if x <= lo])
                new_t, new_v = [(0.0,), (hi - lo,)], [vals[k], vals[k]]
            else:
                new_t, new_v = [(times[k] - times[keep[0]],) for k in keep], [vals[k] for k in keep]
            s['input'], s['output'] = add_floats(new_t, 'SCALAR'), add_floats(new_v, kind)

def jpeg(im, q):
    out = io.BytesIO()
    im.save(out, 'JPEG', quality=q)
    return out.getvalue()

for img in g.get('images', []):
    im = Image.open(io.BytesIO(views[img['bufferView']])).convert('RGB')
    im.thumbnail((a.tex, a.tex), Image.LANCZOS)
    img['bufferView'], img['mimeType'] = add_view(jpeg(im, 85)), 'image/jpeg'

if a.glow:
    for m in g.get('materials', []):
        tex = m.get('pbrMetallicRoughness', {}).get('baseColorTexture')
        if not tex:
            continue
        src = g['textures'][tex['index']]
        im = Image.open(io.BytesIO(views[g['images'][src['source']]['bufferView']])).convert('RGB')
        r, _, b = im.split()
        hot = ImageChops.multiply(r.point(lambda x: max(0, min(255, (x - 120) * 3))),
                                  ImageChops.subtract(r, b).point(lambda x: max(0, min(255, (x - 70) * 3))))
        lit = Image.composite(im, Image.new('RGB', im.size), hot)
        lit.thumbnail((512, 512), Image.LANCZOS)
        g['images'].append({'bufferView': add_view(jpeg(lit, 85)), 'mimeType': 'image/jpeg'})
        g['textures'].append(dict(src, source=len(g['images']) - 1))
        m['emissiveTexture'], m['emissiveFactor'] = {'index': len(g['textures']) - 1}, [1, 1, 1]

# keep only what something still points at, then write the file again
used_acc = {i for m in g['meshes'] for p in m['primitives'] for i in [p['indices'], *p['attributes'].values()]}
used_acc |= {s['inverseBindMatrices'] for s in g.get('skins', []) if 'inverseBindMatrices' in s}
used_acc |= {s[k] for c in g.get('animations', []) for s in c['samplers'] for k in ('input', 'output')}
acc_map = {old: new for new, old in enumerate(sorted(used_acc))}
g['accessors'] = [g['accessors'][i] for i in sorted(used_acc)]
for m in g['meshes']:
    for p in m['primitives']:
        p['indices'] = acc_map[p['indices']]
        p['attributes'] = {k: acc_map[v] for k, v in p['attributes'].items()}
for s in g.get('skins', []):
    if 'inverseBindMatrices' in s:
        s['inverseBindMatrices'] = acc_map[s['inverseBindMatrices']]
for c in g.get('animations', []):
    for s in c['samplers']:
        s['input'], s['output'] = acc_map[s['input']], acc_map[s['output']]

used = sorted({x['bufferView'] for x in g['accessors']} | {x['bufferView'] for x in g.get('images', [])})
view_map, body, out_views = {old: new for new, old in enumerate(used)}, bytearray(), []
for i in used:
    body += b'\0' * (-len(body) % 4)
    out_views.append(dict(g['bufferViews'][i], byteOffset=len(body), byteLength=len(views[i])))
    body += views[i]
body += b'\0' * (-len(body) % 4)
for x in g['accessors'] + g.get('images', []):
    x['bufferView'] = view_map[x['bufferView']]
g['bufferViews'], g['buffers'] = out_views, [{'byteLength': len(body)}]
head = json.dumps(g, separators=(',', ':')).encode()
head += b' ' * (-len(head) % 4)
with open(a.out, 'wb') as f:
    f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(head) + len(body)))
    f.write(struct.pack('<I4s', len(head), b'JSON') + head)
    f.write(struct.pack('<I4s', len(body), b'BIN\0') + body)
print('%s: %.2f MB' % (a.out, (28 + len(head) + len(body)) / 1048576))
