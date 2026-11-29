"""Builds the Word test fixtures used by tests/wordImport.test.ts (python-docx + LibreOffice for .doc)."""
import os, subprocess, shutil
from docx import Document
from docx.enum.text import WD_COLOR_INDEX
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

OUT = os.path.join(os.path.dirname(__file__), '..', 'tests', 'fixtures')
os.makedirs(OUT, exist_ok=True)
P = lambda name: os.path.join(OUT, name)

# 1. numbered text in many styles
d = Document()
d.add_heading('7-sinf. Tarix testi', 1)
for line in ['1. Amir Temur qachon tug‘ilgan?', 'A) 1320', 'B) 1336', 'C) 1370', 'D) 1405', 'Javob: B', 'Izoh: Amir Temur 1336-yilda Kesh yaqinida tug‘ilgan.',
             '2) Qoraqalpog‘iston poytaxti qaysi shahar?', 'A) Xiva  B) Buxoro  C) Nukus  D) Toshkent', 'To‘g‘ri javob: C',
             'Savol 3: Buyuk Ipak yo‘li nimani bog‘lagan?', 'A. Shimol va Janubni', '*B. Sharq va G‘arbni', 'C. Faqat Xitoyni', 'D. Faqat Rimni',
             'Tushuntirish: Ipak yo‘li Xitoydan O‘rta yer dengizigacha cho‘zilgan', 'savdo yo‘li edi.']:
    d.add_paragraph(line)
d.add_paragraph('4. Mustaqillik qachon e’lon qilingan?')
for t, bold in [('a) 1989', False), ('b) 1990', False), ('c) 1991', True), ('d) 1992', False)]:
    r = d.add_paragraph().add_run(t); r.bold = bold
for line in ['5. Javobi ko‘rsatilmagan savol?', 'A) bir', 'B) ikki', 'C) uch', 'D) to‘rt',
             '6. Bitta variantli savol?', 'A) yolg‘iz', 'Javob: A',
             '7-savol. Uch variantli savol?', 'A) x', 'B) y', 'C) z ✓', 'Izoh — belgi bilan.']:
    d.add_paragraph(line)
d.save(P('numbered.docx'))

# 2. Word automatic numbering (decimal questions, lettered options) + answer key at the end
d = Document()
numbering = d.part.numbering_part.element
abstract = OxmlElement('w:abstractNum'); abstract.set(qn('w:abstractNumId'), '90')
for ilvl, fmt, text in [(0, 'decimal', '%1.'), (1, 'upperLetter', '%2)')]:
    lvl = OxmlElement('w:lvl'); lvl.set(qn('w:ilvl'), str(ilvl))
    for tag, val in [('w:start', '1'), ('w:numFmt', fmt), ('w:lvlText', text)]:
        e = OxmlElement(tag); e.set(qn('w:val'), val); lvl.append(e)
    abstract.append(lvl)
numbering.insert(0, abstract)
num = OxmlElement('w:num'); num.set(qn('w:numId'), '90'); a = OxmlElement('w:abstractNumId'); a.set(qn('w:val'), '90'); num.append(a); numbering.append(num)
def listed(text, ilvl):
    p = d.add_paragraph(text); pPr = p._p.get_or_add_pPr(); numPr = OxmlElement('w:numPr')
    e = OxmlElement('w:ilvl'); e.set(qn('w:val'), str(ilvl)); numPr.append(e)
    e = OxmlElement('w:numId'); e.set(qn('w:val'), '90'); numPr.append(e); pPr.append(numPr)
listed('Kolumb qaysi yili Amerikaga yetib borgan?', 0)
for o in ['1453', '1492', '1519', '1600']: listed(o, 1)
listed('Ikkinchi jahon urushi qachon tugagan?', 0)
for o in ['1945', '1941', '1939', '1950']: listed(o, 1)
d.add_paragraph('Javoblar: 1-B, 2-A')
d.save(P('autonumber.docx'))

# 3. a question table
d = Document()
d.add_paragraph('Test jadval ko‘rinishida')
rows = [['Savol', 'A', 'B', 'C', 'D', 'Javob', 'Izoh'],
        ['Tuproqqal’a qayerda?', 'Farg‘ona', 'Qoraqalpog‘iston', 'Toshkent', 'Samarqand', 'B', 'Ellikqal’a tumanida'],
        ['Avesto qaysi dinning kitobi?', 'Zardushtiylik', 'Buddaviylik', 'Islom', 'Xristianlik', 'A', ''],
        ['Javobsiz qator', 'x', 'y', 'z', 'w', '', '']]
t = d.add_table(rows=len(rows), cols=len(rows[0]))
for i, r in enumerate(rows):
    for j, v in enumerate(r): t.cell(i, j).text = v
d.save(P('table.docx'))

# 4. Russian, Cyrillic option letters
d = Document()
for line in ['Вопрос 1. В каком году родился Амир Темур?', 'А) 1320', 'Б) 1336', 'В) 1370', 'Г) 1405', 'Ответ: Б', 'Пояснение: в 1336 году близ Кеша.',
             'Вопрос 2. Столица Каракалпакстана?', 'А) Хива', 'Б) Бухара', 'В) Нукус', 'Г) Ташкент', 'Ответ: В']:
    d.add_paragraph(line)
d.save(P('russian.docx'))

# 5. plain option lines after the question, marked by * and by highlight
d = Document()
d.add_paragraph('Teshiktosh g‘ori qaysi viloyatda?')
for o in ['Xorazm', '*Surxondaryo', 'Navoiy', 'Andijon']: d.add_paragraph(o)
d.add_paragraph('Qaysi biri yozma manba?')
for o, hl in [('Sopol idish', False), ('Qo‘lyozma', True), ('Tosh bolta', False), ('Qal’a devori', False)]:
    r = d.add_paragraph().add_run(o)
    if hl: r.font.highlight_color = WD_COLOR_INDEX.YELLOW
d.save(P('plain.docx'))

# 6. real Word 97–2003 .doc files and an RTF saved as .doc
tmp = os.path.join(OUT, '_tmp'); os.makedirs(tmp, exist_ok=True)
for src in ['numbered.docx', 'table.docx', 'russian.docx']:
    subprocess.run(['soffice', '--headless', '--convert-to', 'doc', '--outdir', tmp, P(src)], check=True, capture_output=True)
subprocess.run(['soffice', '--headless', '--convert-to', 'rtf', '--outdir', tmp, P('numbered.docx')], check=True, capture_output=True)
for f in ['numbered.doc', 'table.doc', 'russian.doc']: shutil.move(os.path.join(tmp, f), P(f))
shutil.move(os.path.join(tmp, 'numbered.rtf'), P('rtf-as.doc'))
shutil.rmtree(tmp)

# 7. broken files
with open(P('broken.docx'), 'wb') as f: f.write(open(P('numbered.docx'), 'rb').read()[:900])
with open(P('broken.doc'), 'wb') as f: f.write(bytes([0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1]) + os.urandom(1500))
with open(P('notword.doc'), 'wb') as f: f.write(b'\x00\x01garbage binary that is not a word document' * 20)
print('ok', sorted(os.listdir(OUT)))
