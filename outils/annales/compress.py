# Allège les PDF produits par gen.js : photos en JPEG, schémas en couleurs indexées, flux d'objets compressés.
import sys, io, zlib, glob, os, pikepdf
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../annales/')
for f in sorted(glob.glob(D + '*.pdf')):
    if sys.argv[1:] and os.path.basename(f)[:-4] not in sys.argv[1:]: continue
    a = os.path.getsize(f); pdf = pikepdf.open(f, allow_overwriting_input=True); seen = set()
    for o in pdf.objects:
        if not isinstance(o, pikepdf.Stream) or o.get('/Subtype') != '/Image' or '/SMask' in o or o.get('/Filter') == '/DCTDecode': continue
        n = len(o.read_raw_bytes())
        if n < 6000: continue
        try: im = pikepdf.PdfImage(o).as_pil_image().convert('RGB')
        except Exception as e: print('image ignorée', f, e); continue
        if max(im.size) > 1500: k = 1500 / max(im.size); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        p = im.quantize(96, method=Image.Quantize.MEDIANCUT, dither=0); idx = zlib.compress(p.tobytes(), 9)
        b = io.BytesIO(); im.save(b, 'JPEG', quality=86, optimize=True, subsampling=0); jpg = b.getvalue()
        c = im.getcolors(400000); photo = c is None or len(c) > 12000
        if photo and len(jpg) < n:
            o.write(jpg, filter=pikepdf.Name.DCTDecode); o.ColorSpace = pikepdf.Name.DeviceRGB
        elif len(idx) < n:
            pal = bytes(p.getpalette()[:288]).ljust(288, b'\0'); o.write(idx, filter=pikepdf.Name.FlateDecode); o.ColorSpace = pikepdf.Array([pikepdf.Name.Indexed, pikepdf.Name.DeviceRGB, 95, pikepdf.String(pal)])
        else: continue
        for k in ('/DecodeParms', '/Decode', '/ColorTransform'):
            if k in o: del o[k]
        o.BitsPerComponent = 8; o.Width, o.Height = im.size
    if '/StructTreeRoot' in pdf.Root: del pdf.Root.StructTreeRoot
    for pg in pdf.pages:
        if '/StructParents' in pg.obj: del pg.obj['/StructParents']
    pdf.remove_unreferenced_resources(); pdf.save(f, compress_streams=True, recompress_flate=True, object_stream_mode=pikepdf.ObjectStreamMode.generate); pdf.close()
    print(os.path.basename(f), a // 1024, '->', os.path.getsize(f) // 1024, 'Ko')
