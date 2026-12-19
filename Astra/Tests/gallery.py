"""Build a local, offline index of the packaged screenshots collected by review.py."""
from html import escape
from pathlib import Path
import os
import re

output = Path(os.environ.get('ASTRA_OUTPUT', '.web-build/Astra')).resolve()
world = Path(__file__).resolve().parents[2] / 'Source/Nightward/WorldData.inl'
spells = re.findall(r'^    \{"([^"]+)", "', world.read_text().split('inline constexpr Hero roster[] = {')[1], re.M)[:40]
assert len(spells) == 40 and spells[-1] == 'Death Tide', spells
guardians = ['The Bell Prior', 'Sirocco', 'Asterion', 'Dawn & Dusk', 'Last Astronomer', 'Last Hour']
chapters = ['The bell rope', 'Under the waves', 'The rising tide', 'Above the clouds',
            'The clock ship', 'The hull breaks', 'Saltfall'] + guardians + ['The gold path']
sections = []
def row(title, views):
    cards = []
    for label, file in views:
        assert (output/file).is_file(), file
        cards.append(f'<figure><figcaption>{label}</figcaption><a href="{file}"><img loading="lazy" width="1344" height="776" src="{file}" alt="{escape(title)} — {label}"></a></figure>')
    sections.append(f'<article><h3>{escape(title)}</h3><div>{"".join(cards)}</div></article>')

wizards = ['Elara','Orren','Ivara','Sable']
for i, spell in enumerate(spells):
    if i % 10 == 0:
        wizard = wizards[i//10]
        sections.append(f'<h2 id="{wizard}">{wizard}</h2>')
    row(spell, [('Third person',f'cast{i:02}.png'),('First person',f'cast{i+40:02}.png')])
sections.append('<h2 id="Story">Crossings &amp; entrances</h2>')
for i in range(0,14,2):
    j = i+1 if i<12 else 25
    row(f'{i+1:02}  /  {i+2:02}',[(escape(chapters[i]),f'scene{i:02}.png'),(escape(chapters[i+1]),f'scene{j:02}.png')])
sections.append('<h2 id="Focus">Focus lock</h2>')
for i, boss in enumerate(guardians):
    row(boss,[('Third person',f'scene{i+13}.png'),('First person',f'scene{i+19}.png')])
nav = ''.join(f'<a href="#{k}">{k}</a>' for k in [*wizards,'Story','Focus'])
(output/'Review.html').write_text('''<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Nightward · Astra’s World</title>
<style>
body{margin:0 auto;padding:0 4vw 7vw;max-width:2200px;background:#08101b;color:#e4ecf2;font:16px system-ui}
header,h3,figcaption{letter-spacing:.13em;color:#e5c48c;text-transform:uppercase}
header{margin:4em 0 0}h1,h2{font:normal clamp(36px,5vw,78px) Georgia;margin:.25em 0}
h2{font-size:clamp(30px,3vw,46px);margin-top:1.6em;scroll-margin-top:84px}
nav{display:flex;gap:1.5em;position:sticky;top:0;background:#08101bf5;overflow:auto;border-bottom:1px solid #ab9354;padding:1em 0}
a{color:#8ad6dd;text-decoration:none}a:hover{text-decoration:underline}
article{padding:1em 0 2em;border-bottom:1px solid #405261}div{display:grid;gap:1.3em;grid-template-columns:1fr 1fr}
figure{margin:0}figcaption{color:#a2b4c6;font-size:.78em;margin-bottom:1em}
img{display:block;width:100%;height:auto}img:hover{outline:1px solid #deb877}
@media(max-width:900px){div{grid-template-columns:1fr}}
</style><header>Nightward &nbsp; · &nbsp; Unreal Engine</header><h1>Astra’s World</h1>
<p>40 spells in two views, the crossings and all six guardian encounters. Open any frame at full size.</p>
<nav>'''+nav+'</nav>'+''.join(sections)+'</html>')
print(output/'Review.html')
