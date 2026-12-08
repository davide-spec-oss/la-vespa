"""Sposta il 'moov' dell'MP4 prima dei dati (come ffmpeg -movflags +faststart).
Il browser legge subito durata e fotogrammi e il video parte senza scaricare tutto il file.
  python blender/scripts/faststart.py img/forno/forno-loop.mp4
"""
import struct, sys

def scatole(d, s, e):
    while s < e:
        n, t = struct.unpack(">I4s", d[s:s + 8]); h = 8
        if n == 1: n = struct.unpack(">Q", d[s + 8:s + 16])[0]; h = 16
        if n == 0: n = e - s
        yield t, s, h, n
        s += n

CONTENITORI = {b"moov", b"trak", b"mdia", b"minf", b"stbl", b"edts"}

def sposta_offset(moov, delta):
    m = bytearray(moov)
    def giro(s, e):
        for t, a, h, n in scatole(m, s, e):
            if t in CONTENITORI: giro(a + h, a + n)
            elif t == b"stco":
                k = struct.unpack(">I", m[a + h + 4:a + h + 8])[0]
                for i in range(k):
                    p = a + h + 8 + 4 * i
                    struct.pack_into(">I", m, p, struct.unpack(">I", m[p:p + 4])[0] + delta)
            elif t == b"co64":
                k = struct.unpack(">I", m[a + h + 4:a + h + 8])[0]
                for i in range(k):
                    p = a + h + 8 + 8 * i
                    struct.pack_into(">Q", m, p, struct.unpack(">Q", m[p:p + 8])[0] + delta)
    giro(8, len(m))
    return bytes(m)

f = sys.argv[1]
d = open(f, "rb").read()
parti = [(t, d[a:a + n]) for t, a, h, n in scatole(d, 0, len(d))]
ordine = [t for t, _ in parti]
print("prima:", [x.decode("latin1") for x in ordine])
if ordine.index(b"moov") < ordine.index(b"mdat"):
    print("già pronto"); sys.exit(0)
moov = next(b for t, b in parti if t == b"moov")
moov = sposta_offset(moov, len(moov))   # i dati scendono della lunghezza del moov
testa = [b for t, b in parti if t == b"ftyp"]
resto = [b for t, b in parti if t not in (b"ftyp", b"moov")]   # stesso ordine: tutto scende di len(moov)
assert ordine[0] == b"ftyp"
open(f, "wb").write(b"".join(testa) + moov + b"".join(resto))
print("dopo: ftyp, moov, ... ->", f)
