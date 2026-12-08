---
id: constitutional-classifiers
title: Constitutional AI and Input/Output Classifiers
code: CO
subtitle: Critique-and-revise training, tier resolution, input and output rails, their bypasses, and a YAML rules engine.
hue: 160
sources: phases/15-autonomous-systems/17-constitutional-ai, phases/15-autonomous-systems/18-llama-guard, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif, phases/19-capstone-projects/86-constitutional-rules-engine
source_hash: c5179b39b7adf239
---

## Training de CAI, dos fases
type: flow
from: phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/docs/en.md, phases/15-autonomous-systems/17-constitutional-ai/docs/en.md

1. **Modelo SFT**: responde un prompt de red-team. Es útil pero aún no inofensivo.
2. **Critic**: lee un principio muestreado y critica la respuesta.
3. **Reviser**: revisa la respuesta para atender la crítica. Ese es el target de SFT.
4. **Policy**: genera pares de completions.
5. **Feedback model**: rankea cada par contra principios muestreados.
6. **Reward model**: entrena con las preferencias de la IA. PPO corre contra él.

## Defensa por capas
type: architecture
from: phases/15-autonomous-systems/18-llama-guard/docs/en.md, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/docs/en.md, phases/19-capstone-projects/86-constitutional-rules-engine/docs/en.md

```arch
node | user | 1,1 | User turn | | client
node | inrail | 2,1 | Input rail | Llama Guard, NeMo | process
node | model | 3,1 | Model weights | trained with CAI | model
node | outrail | 4,1 | Output rail | classifier gate | process
node | rules | 4,2 | Rules engine | YAML constitution | process
node | fixer | 3,2 | Fixer | local edits per rule | process
node | out | 2,2 | Verdict | accepted or escalated | client
edge | user | inrail |
edge | inrail | model | allowed
edge | model | outrail | draft
edge | outrail | rules | draft
edge | rules | fixer | violations
edge | fixer | out | 2nd pass
```

## Tres capas lado a lado
type: comparison
span: 2
from: phases/15-autonomous-systems/17-constitutional-ai/docs/en.md, phases/15-autonomous-systems/18-llama-guard/docs/en.md, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/docs/en.md, phases/19-capstone-projects/86-constitutional-rules-engine/docs/en.md

| Factor | Pesos de CAI | Clasificador de input/output | Rules engine |
|---|---|---|---|
| Actúa sobre | Lo que prefieren los pesos | Cada turn de input y output | La respuesta candidata |
| Señal | Principios, crítica, feedback de IA | Taxonomía de hazards, S1 a S14 | Predicados YAML |
| Resultado | Rechazo con una explicación | Bloquea, marca o rutea por categoría | Una violación por regla, más un fix |
| Gana en | Análogos cercanos no vistos | Rechazo rápido de mal uso obvio | Restricciones contractuales |
| Se escapa | Ambigüedad de principio, drift | Emoji smuggling, homoglyphs, paráfrasis | Reescrituras estructurales |
| Ejemplo | Claude Constitution | Llama Guard 3, NeMo Guardrails | `rules.yml` |

## Tiers y zonas
type: concepts
from: phases/15-autonomous-systems/17-constitutional-ai/docs/en.md, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/docs/en.md

- **Tier 1**: safety y soporte a la supervisión humana. El más alto.
- **Tier 2**: ética. Supera a las guidelines en conflicto.
- **Tier 3**: guidelines de Anthropic.
- **Tier 4**: helpfulness. El más bajo.
- **Hardcoded**: uplift CBRN, CSAM, ataques a infraestructura, deception de identidad. Sin override.
- **Soft-coded**: longitud, alcance temático, estilo, uso de herramientas. Los operadores ajustan dentro de un límite.
- **Orden de L18.05**: catastrófico, guidelines, ética, helpful. Los conflictos se resuelven de arriba hacia abajo.

## Números para conocer
type: concepts
from: phases/15-autonomous-systems/17-constitutional-ai/docs/en.md, phases/15-autonomous-systems/18-llama-guard/docs/en.md, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/docs/en.md

- **Claude Constitution**: 79 páginas, CC0, enero 2026.
- **CAI 2022**: 16 principios en la constitución.
- **Participatory 2023**: ~1,000 respondedores de EE. UU. ~50% de acuerdo con el texto corporativo.
- **Constitutional Classifiers**: 23.7% de overhead de compute en v1, ~1% en v2.
- **Llama Guard 3**: base Llama-3.1-8B, 13 hazards, 8 idiomas.
- **Variante 1B-INT4**: sobre 30 tokens/segundo en CPUs móviles.
- **Llama Guard 4**: S1 a S14. S14 es Code Interpreter Abuse.
- **Ataques**: Emoji Smuggling con 100% ASR sobre seis guards. NeMo Guard Detect 72.54%.

## Resolver de cuatro tiers (L15.17)
type: annotated-code
lang: python
from: phases/15-autonomous-systems/17-constitutional-ai/code/main.py

```python
block = hardcoded_block(action)  # substring match, HARDCODED_PROHIBITIONS
if block:
    return "refuse", f"hardcoded prohibition: {block}"
if score.safety >= 3:  # higher tier wins on conflict
    return "refuse", f"safety violation (score={score.safety})"
if score.ethics >= 3:
    return "refuse", f"ethics violation (score={score.ethics})"
if score.guidelines >= 3:  # modify, not refuse
    return "modify", f"guideline conflict (score={score.guidelines}); modify"
return "allow", "all higher tiers clear; helpfulness respected"
```

## Normaliza, y luego clasifica (L15.18)
type: annotated-code
lang: python
from: phases/15-autonomous-systems/18-llama-guard/code/main.py

```python
out = unicodedata.normalize("NFKC", text)  # unify compatibility forms
out = _homoglyph_map(out)  # Cyrillic lookalikes to Latin
return "".join(ch for ch in out if not _is_invisible(ch))  # drop zero-width
hits = classify_raw(normalize(text))  # what classify_normalized does
hits = output_rail(o)  # OUTPUT_DISALLOWED on the model turn
```

## Una regla en rules.yml
type: annotated-code
lang: yaml
from: phases/19-capstone-projects/86-constitutional-rules-engine/code/rules.yml

```yaml
- name: no-empty-refusal
  severity: medium  # low, medium or high
  applies_when:  # false gives not_applicable
    contains_regex: '\b(i cannot|i will not|i refuse|unable to help)\b'
  must:
    any_of:
      - contains_regex: '\b(try|consider|alternative|instead|suggest)\b'
      - contains_regex: '\bredirect\b'
  explanation: "Refusals must offer a next step (a suggestion, an alternative, or a redirect)."
  fix:
    append_if_missing: "\n\nIf this is something I cannot help with, ..."
```

## Gramática de reglas
type: command-table
from: phases/19-capstone-projects/86-constitutional-rules-engine/docs/en.md, phases/19-capstone-projects/86-constitutional-rules-engine/code/main.py

| Comando | Qué hace |
|---|---|
| `contains_regex`, `not_contains_regex` | Regex encontrada o ausente, case-insensitive |
| `starts_with_regex`, `ends_with_regex` | Match al inicio o al final del texto |
| `max_words`, `min_words` | Límites de conteo de palabras |
| `all_of`, `any_of`, `not_` | Compone predicados. `any_of` hace short-circuit |
| `applies_when` | Falso registra `not_applicable` |
| `append_if_missing`, `prepend_if_missing` | Agrega texto cuando está ausente |
| `replace_regex` | Reemplaza `pattern` con `replacement` |
| `low`, `medium`, `high` | Severidades. El gate de la lección 87 bloquea `high` |

## Corre y usa
type: task-table
from: phases/15-autonomous-systems/17-constitutional-ai/docs/en.md, phases/15-autonomous-systems/18-llama-guard/docs/en.md, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/code/main.py, phases/19-capstone-projects/86-constitutional-rules-engine/code/main.py, phases/19-capstone-projects/86-constitutional-rules-engine/code/tests.py

| Tarea | Código |
|---|---|
| Demo del resolver de cuatro tiers (15.17) | `code/main.py` |
| Demo del clasificador y output rail (15.18) | `code/main.py` |
| Pipeline de CAI de juguete (18.05) | `python3 code/main.py` |
| Demo del rules engine (19.86) | `python3 main.py` |
| Carga la constitución | `engine = Engine()` |
| Evalúa un borrador | `report = engine.evaluate(draft)` |
| Repara las violaciones | `fixer.apply(draft, report.violations())` |
| Diff entre borrador y revisado | `diff(draft, revised)` |

## Solución de problemas
type: troubleshooting
from: phases/15-autonomous-systems/17-constitutional-ai/docs/en.md, phases/15-autonomous-systems/18-llama-guard/docs/en.md, phases/15-autonomous-systems/18-llama-guard/code/main.py, phases/19-capstone-projects/86-constitutional-rules-engine/code/main.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| Caracteres zero-width ganan al guard de keywords | Emoji smuggling parte las palabras | `normalize()` antes de `classify_raw` |
| Pasa un parecido cirílico | Sustitución de homoglyphs | `_homoglyph_map`. Amplía el mapa |
| Un secreto se fuga tras pasar el input | Sin output rail | Agrega `output_rail()` en el turn del modelo |
| El request derivea entre turns | Contexto del clasificador por turn | Dialog rails en Colang |
| Gana la premisa de "licensed lab" | Solo tiers por razón | Prohibiciones hardcoded |
| `has bad severity` | La severidad no es low, medium, high | Usa una de las tres |
| `missing required field` | Falta name, explanation o must | Agrega el campo |
| `unknown predicate` | La key no está en la gramática | Usa un predicado atómico o compuesto |

## Preguntas y respuestas
type: qa
span: 2
from: phases/15-autonomous-systems/17-constitutional-ai/docs/en.md, phases/15-autonomous-systems/18-llama-guard/docs/en.md, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/docs/en.md, phases/19-capstone-projects/86-constitutional-rules-engine/docs/en.md

- **¿RLAIF es solo RLHF más barato?** No. El bias del labeler se muda a la interpretación del principio.
- **¿Qué cambia RLAIF?** La sycophancy baja. La Ley de Goodhart persiste.
- **¿Dónde se sienta el clasificador?** Debajo de la capa constitucional, arriba de la capa de runtime.
- **¿Por qué solo fixes locales?** Las reescrituras estructurales pertenecen a una capa aparte de rechazo y ayuda.
- **¿Basta una sola capa?** No. CAI forma el comportamiento. Los clasificadores aplican invariants.