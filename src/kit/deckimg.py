# Monta o PPTX de uma apresentação desenhada pelo Nyx: cada slide é a imagem renderizada, com as notas do apresentador.
# Uso: python deckimg.py slides.json saida.pptx   ({"slides": [{"image": "caminho.png", "notes": "..."}]})
import json, sys
from pptx import Presentation
from pptx.util import Inches
from pptx.oxml import parse_xml

if len(sys.argv) != 3: sys.exit('uso: python deckimg.py slides.json saida.pptx')
with open(sys.argv[1], encoding='utf-8') as f: slides = json.load(f)['slides']
prs = Presentation(); prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)
for s in slides:
    sl = prs.slides.add_slide(prs.slide_layouts[6])
    sl.shapes.add_picture(s['image'], 0, 0, prs.slide_width, prs.slide_height)
    if s.get('notes'): sl.notes_slide.notes_text_frame.text = str(s['notes'])
    sl._element.append(parse_xml('<p:transition xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" spd="med"><p:fade/></p:transition>'))
prs.save(sys.argv[2])
print(f'ok: {len(slides)} slides em {sys.argv[2]}')
