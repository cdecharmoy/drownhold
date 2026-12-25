#!/usr/bin/env python3
"""Make a Meshy "merged animations" .glb small enough for a phone.

  python3 tools/shrink-glb.py in.glb bram.glb --trim Left_Slash=0.4:1.1 --drop Walking --glow

If Meshy gave one file per animation, pull the clips together with --add, and if there is no idle,
stand the hero still on one frame of another clip. --turn fixes a clip that faces sideways:

  python3 tools/shrink-glb.py walk.glb tull.glb --add attack.glb --add cast.glb --idle Heavy_Hammer_Swing:0 --flat

Then pack the result for download with tools/pack-glb.py.

Shrinks the texture to a JPEG, drops unused clips, cuts a long clip down to one move, and with --glow
makes the hot orange and red parts of the texture light up by themselves. --flat drops the normal
and metal maps, which a small hero on a phone does not need. Needs Pillow."""
import argparse, io, json, math, struct
from PIL import Image, ImageChops

SIZE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
BYTES = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}

ap = argparse.ArgumentParser()
ap.add_argument('src'), ap.add_argument('out')
ap.add_argument('--tex', type=int, default=1024)
ap.add_argument('--trim', action='append', default=[], metavar='CLIP=FROM:TO')
ap.add_argument('--drop', action='append', default=[], metavar='CLIP')
ap.add_argument('--glow', action='store_true')
ap.add_argument('--flat', action='store_true')
ap.add_argument('--add', action='append', default=[], metavar='MORE.glb', help='take the clips from another file of the same model')
ap.add_argument('--turn', action='append', default=[], metavar='CLIP=DEGREES', help='a clip that faces off to one side')
ap.add_argument('--idle', metavar='CLIP:SECONDS', help='make an Idle clip from this moment of another clip')
a = ap.parse_args()

def read(path):
    data = open(path, 'rb').read()
    n = struct.unpack_from('<I', data, 12)[0]
    g = json.loads(data[20:20 + n])
    blob = data[28 + n:]
    return g, [blob[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in g['bufferViews']]

g, views = read(a.src)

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

g.setdefault('animations', [])
for path in a.add:
    other, other_views = read(path)
    assert [x.get('name') for x in other['nodes']] == [x.get('name') for x in g['nodes']], path + ' has a different skeleton'
    moved = {}
    for clip in other.get('animations', []):
        for s in clip['samplers']:
            for k in ('input', 'output'):
                if s[k] not in moved:
                    acc = dict(other['accessors'][s[k]])
                    v = other['bufferViews'][acc['bufferView']]
                    assert 'byteStride' not in v, 'unexpected animation layout'
                    acc['bufferView'] = add_view(other_views[acc['bufferView']])
                    g['accessors'].append(acc)
                    moved[s[k]] = len(g['accessors']) - 1
                s[k] = moved[s[k]]
        g['animations'].append(clip)

names = [c.get('name') for c in g['animations']]
for want in [t.split('=')[0] for t in a.trim] + a.drop:
    assert want in names, 'no clip called %s; the file has %s' % (want, names)
g['animations'] = [c for c in g.get('animations', []) if c.get('name') not in a.drop]

def qmul(p, q):
    (x1, y1, z1, w1), (x2, y2, z2, w2) = p, q
    return (w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2, w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2,
            w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2, w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2)

for t in a.turn:  # swing the hips (and so the whole body) back to face forward
    name, deg = t.split('=')
    assert name in names, 'no clip called %s' % name
    hips = next(i for i, x in enumerate(g['nodes']) if x.get('name') == 'Hips')
    r = tuple(next((x.get('rotation') for x in g['nodes'] if hips in x.get('children', [])), None) or (0, 0, 0, 1))
    half = math.radians(float(deg)) / 2
    q = qmul(qmul((-r[0], -r[1], -r[2], r[3]), (0, math.sin(half), 0, math.cos(half))), r)  # in the hips' own frame
    back = (-q[0], -q[1], -q[2], q[3])
    for clip in g['animations']:
        if clip.get('name') != name:
            continue
        for ch in clip['channels']:
            if ch['target']['node'] != hips or ch['target']['path'] not in ('rotation', 'translation'):
                continue
            s = clip['samplers'][ch['sampler']]
            kind = g['accessors'][s['output']]['type']
            if ch['target']['path'] == 'rotation':
                new = [qmul(q, v) for v in floats(s['output'])]
            else:
                new = [qmul(qmul(q, (*v, 0)), back)[:3] for v in floats(s['output'])]
            s['output'] = add_floats(new, kind)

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

if a.idle:  # a still pose, sinking a touch and rising again so the hero seems to breathe
    name, at = a.idle.rsplit(':', 1)
    clip = next(c for c in g['animations'] if c.get('name') == name)
    hips = next(i for i, x in enumerate(g['nodes']) if x.get('name') == 'Hips')
    samplers, channels = [], []
    for ch in clip['channels']:
        s = clip['samplers'][ch['sampler']]
        times, vals = [r[0] for r in floats(s['input'])], floats(s['output'])
        pose = vals[max([0] + [k for k, x in enumerate(times) if x <= float(at)])]
        keys = [pose, pose, pose]
        if ch['target']['node'] == hips and ch['target']['path'] == 'translation':
            keys[1] = (pose[0], pose[1] * .985, pose[2])
        channels.append({'sampler': len(samplers), 'target': ch['target']})
        samplers.append({'input': add_floats([(0.0,), (1.2,), (2.4,)], 'SCALAR'),
                         'output': add_floats(keys, g['accessors'][s['output']]['type'])})
    g['animations'].append({'name': 'Idle', 'samplers': samplers, 'channels': channels})

if a.flat:
    for m in g.get('materials', []):
        m.pop('normalTexture', None)
        pbr = m.get('pbrMetallicRoughness', {})
        pbr.pop('metallicRoughnessTexture', None)
        pbr['metallicFactor'], pbr['roughnessFactor'] = 0, .8
    keep = sorted({g['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source'] for m in g['materials']})
    for t in g['textures']:
        t['source'] = keep.index(t['source']) if t['source'] in keep else 0
    g['images'] = [g['images'][i] for i in keep]
    used_tex = [m['pbrMetallicRoughness']['baseColorTexture'] for m in g['materials']]
    old = g['textures']
    order = sorted({u['index'] for u in used_tex})
    g['textures'] = [old[i] for i in order]
    for u in used_tex:
        u['index'] = order.index(u['index'])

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
