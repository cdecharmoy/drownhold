#!/usr/bin/env python3
"""Pack a hero .glb for download: python3 tools/pack-glb.py in.glb models/bram.z.glb

Rounds away precision nobody can see (a float keeps 9 to 14 of its 23 bits), so that gzip
can roughly halve the file. The result is gzipped: the game unzips it. It is named .z.glb, not .gz, because a
shared Claude page only hands .glb files to every visitor."""
import gzip, json, struct, sys

WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
src, out = sys.argv[1], sys.argv[2]
data = bytearray(open(src, 'rb').read())
n = struct.unpack_from('<I', data, 12)[0]
g = json.loads(bytes(data[20:20 + n]))

keep = {}  # accessor -> bits of mantissa to keep
for mesh in g['meshes']:
    for p in mesh['primitives']:
        for name, i in p['attributes'].items():
            keep[i] = 14 if name == 'POSITION' else 11 if name.startswith('TEXCOORD') else 9
for clip in g.get('animations', []):
    for s in clip['samplers']:
        keep[s['output']] = 12

for i, bits in keep.items():
    acc = g['accessors'][i]
    if acc['componentType'] != 5126:
        continue
    view, w = g['bufferViews'][acc['bufferView']], WIDTH[acc['type']]
    assert view.get('byteStride', w * 4) == w * 4, 'unexpected layout'
    at = 28 + n + view.get('byteOffset', 0) + acc.get('byteOffset', 0)
    drop = 23 - bits
    mask = (0xffffffff >> drop) << drop
    fmt = '<%dI' % (acc['count'] * w)
    struct.pack_into(fmt, data, at, *[(x + (1 << drop - 1)) & mask for x in struct.unpack_from(fmt, data, at)])

with open(out, 'wb') as f:
    f.write(gzip.compress(bytes(data), 9, mtime=0))
print('%s: %.2f MB' % (out, len(open(out, 'rb').read()) / 1048576))
