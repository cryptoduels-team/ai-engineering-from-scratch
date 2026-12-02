#!/usr/bin/env python3
"""Post-translation validation for i18n/es lesson docs.

Checks per lesson: sentinel roundtrip vs English, placeholder leaks, and
glossary violations (the "No aceptar" column of i18n/es/GLOSSARY.md).
Exit 1 on any failure; prints a summary line per lesson problem.
"""
import re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
NO_ACEPTAR = [
    (r'\bembebedidos\b', 'embebedidos'), (r'\bEmbedings\b', 'Embedings'),
    (r'agente de la trampa', 'trampa'), (r'\bsuave máxima\b', 'suave maxima'),
    (r'\(\s*Primero,?\s*1957\s*\)', 'Firth->Primero'), (r'\ballucinación\b', 'allucinacion'),
    (r'\bprompto\b', 'prompto'), (r'\binstantánea de prompt\b', 'instantanea-prompt'),
    (r'\bcargadora\b', 'cargadora'), (r'\baddición\b', 'addicion'),
    (r'\bmesa de apuestas\b', 'mesa apuestas'), (r'\breformulaendo\b', 'reformulaendo'),
    (r'\bcoberta\b', 'coberta'), (r'la geometría se cae', 'geometria-se-cae'),
    (r'\b_vector de una sola calidez\b', 'one-hot-calidad'),
]

def failed_lessons(lang='es'):
    problems = []
    for es in sorted((ROOT/'i18n'/lang/'phases').glob('**/docs/es.md')):
        lesson_dir = es.parent.parent
        en = lesson_dir/'docs'/'en.md'
        if not en.is_file(): continue
        E, S = en.read_text(encoding='utf-8'), es.read_text(encoding='utf-8')
        issues = []
        if E.count('⁣') != S.count('⁣'):
            issues.append(f"sentinel-mismatch en={E.count('⁣')} es={S.count('⁣')}")
        if re.search(r'PROTECT\d+', S):
            issues.append('placeholder-leak')
        hits = [label for pat, label in NO_ACEPTAR if re.search(pat, S, re.I)]
        if hits: issues.append('glossary:' + ','.join(hits))
        if issues: problems.append((str(es.relative_to(ROOT)), issues))
    return problems

if __name__ == '__main__':
    probs = failed_lessons()
    for path, issues in probs:
        print(f"FAIL {path} :: {issues}")
    print(f"total problems: {len(probs)}")
    sys.exit(1 if probs else 0)
