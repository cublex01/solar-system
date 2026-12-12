# Makes the small copy of a model that visitors download: models/<name>.glb -> models/<name>.glb.gz
#   python tools/shrink.py            (every model)        python tools/shrink.py models/lab.glb
# Normals and vertex colours go into one byte a number and the frames of a walk into two (KHR_mesh_quantization, which
# three.js reads by itself), then the whole file is gzipped; src/world/glb.js unzips it in the browser.
# The Blender scripts call this through bl.export, so the small copy never falls behind the model.
import glob, gzip, json, os, struct, sys

FLOAT, BYTE, UBYTE, SHORT = 5126, 5120, 5121, 5122
SIZE = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
PARTS = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT2': 4, 'MAT3': 9, 'MAT4': 16}


def pack(path):
    data = open(path, 'rb').read()
    n = struct.unpack('<I', data[12:16])[0]
    doc = json.loads(data[20:20 + n])
    blob = data[28 + n:]
    views, out = [], bytearray()

    def add(raw, stride=None, target=None):
        while len(out) % 4: out.append(0)
        view = {'buffer': 0, 'byteOffset': len(out), 'byteLength': len(raw)}
        if stride: view['byteStride'] = stride
        if target: view['target'] = target
        out.extend(raw); views.append(view)
        return len(views) - 1

    def read(view, offset, count, width):
        v = doc['bufferViews'][view]
        start, step = v.get('byteOffset', 0) + offset, v.get('byteStride', width)
        if step == width: return blob[start:start + count * width]
        return b''.join(blob[start + i * step:start + i * step + width] for i in range(count))

    role = {}
    for mesh in doc.get('meshes', []):
        for prim in mesh['primitives']:
            a = prim['attributes']
            if 'NORMAL' in a: role[a['NORMAL']] = 'normal'
            if 'COLOR_0' in a: role[a['COLOR_0']] = 'colour'
            for target in prim.get('targets', []):
                if 'POSITION' in target: role[target['POSITION']] = 'frame'

    packed = False
    for index, acc in enumerate(doc.get('accessors', [])):
        parts, kind = PARTS[acc['type']], role.get(index)
        sparse = acc.get('sparse')
        count = sparse['count'] if sparse else acc['count']
        values = None
        view = sparse['values'] if sparse else acc
        if 'bufferView' in view:
            values = read(view['bufferView'], view.get('byteOffset', 0), count, parts * SIZE[acc['componentType']])
        new = None
        if kind and acc['componentType'] == FLOAT and values is not None:
            nums = struct.unpack('<%df' % (count * parts), values)
            if kind == 'normal': new = (BYTE, 'b', 127, -1.0)
            elif kind == 'colour': new = (UBYTE, 'B', 255, 0.0)
            elif max(map(abs, nums), default=0) <= 1.0: new = (SHORT, 'h', 32767, -1.0)   # a movement under a metre
        if new:
            ctype, code, top, low = new
            ints = [int(round(max(low, min(1.0, x)) * top)) for x in nums]
            width = parts * SIZE[ctype]
            stride = width if sparse else (width + 3) // 4 * 4   # sparse values are packed tight; the rest sit on fours
            gap = b'\0' * (stride - width)
            values = b''.join(struct.pack('<%d%s' % (parts, code), *ints[i:i + parts]) + gap for i in range(0, len(ints), parts))
            acc['componentType'] = ctype; acc['normalized'] = True
            for key, pick in (('min', min), ('max', max)):   # the bounds are in the stored whole numbers
                if key in acc:
                    whole = [pick(ints[c::parts]) for c in range(parts)]
                    if sparse and 'bufferView' not in acc: whole = [pick(w, 0) for w in whole]
                    acc[key] = whole
            packed = True
        else:
            stride = None
        step = stride if stride and not sparse and stride != parts * SIZE[acc['componentType']] else None
        if sparse:
            if 'bufferView' in acc: acc['bufferView'] = add(read(acc['bufferView'], acc.get('byteOffset', 0), acc['count'], parts * SIZE[acc['componentType']])); acc.pop('byteOffset', None)
            ix = sparse['indices']
            ix['bufferView'] = add(read(ix['bufferView'], ix.get('byteOffset', 0), count, SIZE[ix['componentType']])); ix.pop('byteOffset', None)
            sparse['values'] = {'bufferView': add(values)}
        elif values is not None:
            acc['bufferView'] = add(values, step); acc.pop('byteOffset', None)

    for image in doc.get('images', []):
        if 'bufferView' in image:
            v = doc['bufferViews'][image['bufferView']]
            image['bufferView'] = add(blob[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])

    doc['bufferViews'] = views
    while len(out) % 4: out.append(0)
    doc['buffers'] = [{'byteLength': len(out)}]
    if packed:
        for key in ('extensionsUsed', 'extensionsRequired'):
            doc[key] = sorted(set(doc.get(key, [])) | {'KHR_mesh_quantization'})
    text = json.dumps(doc, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    glb = struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(out)) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out)
    with open(path + '.gz', 'wb') as f: f.write(gzip.compress(glb, 9, mtime=0))
    return len(data), os.path.getsize(path + '.gz')


if __name__ == '__main__':
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models')
    before = after = 0
    for path in sys.argv[1:] or sorted(glob.glob(os.path.join(root, '*.glb'))):
        a, b = pack(path); before += a; after += b
        print('%9d -> %9d  %s' % (a, b, os.path.basename(path)))
    print('%9d -> %9d  all' % (before, after))
