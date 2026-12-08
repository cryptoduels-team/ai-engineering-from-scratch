#!/usr/bin/env python3
"""Local preview: bake Spanish UI strings + hero copy directly into the served HTML/JS.

The upstream site translates chrome at runtime from /i18n/<lang>/ui.json; for the
local preview we also rewrite static index.html copy (hero, taglines) that is not
in the UI dictionary. Run AFTER site/build.js. Scope: index.html only."""
import json, re, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
strings = json.loads((ROOT/'site'/'ui-strings.json').read_text(encoding='utf-8'))
es = strings['overrides']['es']
html = ROOT/'site'/'index.html'
s = html.read_text(encoding='utf-8')
count = 0
for en, es_t in sorted(es.items(), key=lambda kv: -len(kv[0])):
    if re.search(r'^[A-Z@\[]', en) and en in s:
        # replace text nodes only (between tags), longest first already
        new = s.replace('>'+en+'<', '>'+es_t+'<')
        if new != s:
            count += s.count('>'+en+'<')
            s = new
html.write_text(s, encoding='utf-8', newline='\n')
print(f'baked {count} replacements into index.html')
