"""Clip del forno senza stacco nel loop.

La clip vera (img/forno/forno-video.mp4) dura 97 fotogrammi: in loop salta ogni 3 secondi.
Qui la fine si dissolve nell'inizio: la striscia A parte dal fotogramma F, la striscia B (i primi F
fotogrammi) entra sopra la coda di A con una dissolvenza. L'ultimo fotogramma porta dritto al primo.

  & "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" -b -P blender/scripts/loop_video.py
Esce img/forno/forno-loop.mp4 (+ forno-loop.jpg, il primo fotogramma, per la locandina).
Poi lancia blender/scripts/faststart.py sul file, così il browser parte senza aspettare la fine.
"""
import bpy, os

RADICE = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SORGENTE = os.path.join(RADICE, "img", "forno", "forno-video.mp4")
USCITA = os.path.join(RADICE, "img", "forno", "forno-loop.mp4")
LOCANDINA = os.path.join(RADICE, "img", "forno", "forno-loop.jpg")
F = 20  # fotogrammi di dissolvenza (2/3 di secondo a 30 fps)

sc = bpy.context.scene
sc.render.fps, sc.render.fps_base = 30, 1
ed = sc.sequence_editor_create()
strisce = ed.strips if hasattr(ed, "strips") else ed.sequences

a = strisce.new_movie("A", SORGENTE, channel=1, frame_start=1)
N = a.frame_duration
L = N - F
print("fotogrammi sorgente", N, "loop", L, "dimensioni", a.elements[0].orig_width if a.elements else "?")
a.frame_start = 1 - F          # il fotogramma F della clip cade sul fotogramma 1 della scena
a.frame_final_start = 1        # i primi F fotogrammi tagliati: li porta la striscia B

b = strisce.new_movie("B", SORGENTE, channel=2, frame_start=1 + N - 2 * F)
b.frame_final_end = 1 + L      # solo i primi F fotogrammi della clip

def effetto():
    prove = [dict(length=F, input1=a, input2=b), dict(frame_end=1 + L, input1=a, input2=b),
             dict(frame_end=1 + L, seq1=a, seq2=b)]
    for kw in prove:
        try:
            return strisce.new_effect("Dissolvenza", "CROSS", channel=3, frame_start=1 + N - 2 * F, **kw)
        except TypeError:
            continue
    raise RuntimeError("new_effect: firma non riconosciuta")
effetto()

sc.frame_start, sc.frame_end = 1, L
w, h = a.elements[0].orig_width, a.elements[0].orig_height
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100

# colori come la clip: niente AgX/Filmic sul montaggio
sc.view_settings.view_transform = "Standard"
sc.view_settings.look = "None"
sc.view_settings.exposure, sc.view_settings.gamma = 0, 1
try: sc.sequencer_colorspace_settings.name = "sRGB"
except Exception: pass

im = sc.render.image_settings
if hasattr(im, "media_type"): im.media_type = "VIDEO"
im.file_format = "FFMPEG"
ff = sc.render.ffmpeg
ff.format, ff.codec = "MPEG4", "H264"
ff.constant_rate_factor = "HIGH"
ff.ffmpeg_preset = "BEST"
ff.gopsize = 30
ff.audio_codec = "NONE"
sc.render.filepath = USCITA
sc.render.use_file_extension = False
bpy.ops.render.render(animation=True)
print("scritto", USCITA, os.path.getsize(USCITA))

# locandina = primo fotogramma del loop
if hasattr(im, "media_type"): im.media_type = "IMAGE"
im.file_format, im.quality = "JPEG", 86
sc.frame_set(1)
sc.render.filepath = LOCANDINA
bpy.ops.render.render(write_still=True)
print("scritta", LOCANDINA, os.path.getsize(LOCANDINA))
