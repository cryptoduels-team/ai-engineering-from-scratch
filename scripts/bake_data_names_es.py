"""Genera mapa ES para site/data.js: name -> H1 y summary -> blockquote de es.md."""
import json, pathlib

ROOT = pathlib.Path(__file__).parents[1]
out = {}
phases = ROOT / 'i18n' / 'es' / 'phases'
for phase in sorted(p for p in phases.iterdir() if p.is_dir()):
    for lesson in sorted(l for l in phase.iterdir() if l.is_dir()):
        es_md = lesson / 'docs' / 'es.md'
        if not es_md.is_file():
            continue
        h1 = None
        quote = None
        for line in es_md.read_text(encoding='utf-8').splitlines():
            if h1 is None and line.startswith('# '):
                h1 = line[2:].strip()
            if quote is None and line.startswith('>'):
                quote = line.lstrip('> ').strip()
            if h1 and quote:
                break
        if h1:
            out[f"phases/{phase.name}/{lesson.name}"] = {
                'name_es': h1,
                'summary_es': quote or h1,
            }
print('pairs found:', len(out))
dest = ROOT / 'i18n' / 'es' / 'site' / 'data-names.json'
dest.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding='utf-8')
