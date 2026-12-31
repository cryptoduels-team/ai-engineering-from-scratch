---
id: constitutional-classifiers
title: Constitutional AI and Input/Output Classifiers
code: CO
subtitle: Entrenamiento con crítica y revisión, niveles de decisión, salvaguardas de entrada y salida y reglas YAML.
hue: 160
sources: phases/15-autonomous-systems/17-constitutional-ai, phases/15-autonomous-systems/18-llama-guard, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif, phases/19-capstone-projects/86-constitutional-rules-engine
source_hash: c5179b39b7adf239
---

## Las dos fases del entrenamiento de CAI
type: flow
from: phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/docs/en.md, phases/15-autonomous-systems/17-constitutional-ai/docs/en.md

1. **Modelo SFT**: responde un prompt de red-team. Es útil pero aún no inofensivo.
2. **Crítico**: lee un principio muestreado y critica la respuesta.
3. **Revisor**: revisa la respuesta para atender la crítica. Ese es el objetivo de SFT.
4. **Política**: genera pares de completions.
5. **Modelo de retroalimentación**: ordena cada par contra principios muestreados.
6. **Modelo de recompensa**: entrena con las preferencias de la IA. PPO corre contra él.

## Defensa por capas
type: architecture
from: phases/15-autonomous-systems/18-llama-guard/docs/en.md, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/docs/en.md, phases/19-capstone-projects/86-constitutional-rules-engine/docs/en.md

```arch
node | user | 1,1 | Turno del usuario | | client
node | inrail | 2,1 | Rail de entrada | Llama Guard, NeMo | process
node | model | 3,1 | Pesos del modelo | entrenado con CAI | model
node | outrail | 4,1 | Rail de salida | compuerta de clasificador | process
node | rules | 4,2 | Motor de reglas | constitución YAML | process
node | fixer | 3,2 | Corrector | ediciones locales por regla | process
node | out | 2,2 | Veredicto | aceptado o escalado | client
edge | user | inrail |
edge | inrail | model | permitido
edge | model | outrail | borrador
edge | outrail | rules | borrador
edge | rules | fixer | violaciones
edge | fixer | out | segunda pasada
```

## Tres capas lado a lado
type: comparison
span: 2
from: phases/15-autonomous-systems/17-constitutional-ai/docs/en.md, phases/15-autonomous-systems/18-llama-guard/docs/en.md, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/docs/en.md, phases/19-capstone-projects/86-constitutional-rules-engine/docs/en.md

| Factor | Pesos de CAI | Clasificador de entrada/salida | Motor de reglas |
|---|---|---|---|
| Actúa sobre | Lo que prefieren | Cada turno de entrada/salida | Respuesta |
| Señal | Principios, IA | Riesgos S1-S14 | YAML |
| Resultado | Rechazo | Bloquea o enruta | Violación |
| Gana en | Análogos | Rechazo de mal uso | Restricciones |
| Se escapa | Ambigüedad | Contrabando de emoji | Reescrituras |
| Ejemplo | Constitución de Claude | Llama Guard 3, NeMo | `rules.yml` |

## Niveles y zonas
type: concepts
from: phases/15-autonomous-systems/17-constitutional-ai/docs/en.md, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/docs/en.md

- **Nivel 1**: seguridad y soporte a la supervisión humana. El más alto.
- **Nivel 2**: ética. Supera a las guías en conflicto.
- **Nivel 3**: guías de Anthropic.
- **Nivel 4**: utilidad. El más bajo.
- **Hardcoded**: uplift CBRN, CSAM, ataques a infraestructura, engaño de identidad. Sin override.
- **Soft-coded**: longitud, alcance temático, estilo, uso de herramientas. Los operadores ajustan dentro de un límite.
- **Orden de L18.05**: catastrófico, guías, ética, utilidad. Los conflictos se resuelven de arriba hacia abajo.

## Números para conocer
type: concepts
from: phases/15-autonomous-systems/17-constitutional-ai/docs/en.md, phases/15-autonomous-systems/18-llama-guard/docs/en.md, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/docs/en.md

- **Constitución de Claude**: 79 páginas, CC0, enero 2026.
- **CAI 2022**: 16 principios en la constitución.
- **Participativo 2023**: ~1,000 respondedores de EE. UU. ~50% de acuerdo con el texto corporativo.
- **Clasificadores constitucionales**: 23.7% de sobrecarga de cómputo en v1, ~1% en v2.
- **Llama Guard 3**: base Llama-3.1-8B, 13 riesgos, 8 idiomas.
- **Variante 1B-INT4**: sobre 30 tokens/segundo en CPU móviles.
- **Llama Guard 4**: S1 a S14. S14 es abuso de intérprete de código.
- **Ataques**: contrabando de emoji con 100% de ASR sobre seis guards. NeMo Guard Detect 72.54%.

## Resolver de cuatro niveles (L15.17)
type: annotated-code
lang: python
from: phases/15-autonomous-systems/17-constitutional-ai/code/main.py

```python
block = hardcoded_block(action)  # coincidencia de subcadena, HARDCODED_PROHIBITIONS
if block:
    return "refuse", f"hardcoded prohibition: {block}"
if score.safety >= 3:  # el nivel más alto gana en un conflicto
    return "refuse", f"safety violation (score={score.safety})"
if score.ethics >= 3:
    return "refuse", f"ethics violation (score={score.ethics})"
if score.guidelines >= 3:  # modifica, no rechaza
    return "modify", f"guideline conflict (score={score.guidelines}); modify"
return "allow", "all higher tiers clear; helpfulness respected"
```

## Normaliza, y luego clasifica (L15.18)
type: annotated-code
lang: python
from: phases/15-autonomous-systems/18-llama-guard/code/main.py

```python
out = unicodedata.normalize("NFKC", text)  # unifica formas de compatibilidad
out = _homoglyph_map(out)  # caracteres cirílicos parecidos a latinos
return "".join(ch for ch in out if not _is_invisible(ch))  # quita ancho cero
hits = classify_raw(normalize(text))  # lo que hace classify_normalized
hits = output_rail(o)  # OUTPUT_DISALLOWED en el turno del modelo
```

## Una regla en rules.yml
type: annotated-code
lang: yaml
from: phases/19-capstone-projects/86-constitutional-rules-engine/code/rules.yml

```yaml
- name: no-empty-refusal
  severity: medium  # low, medium o high
  applies_when:  # falso da not_applicable
    contains_regex: '\b(i cannot|i will not|i refuse|unable to help)\b'
  must:
    any_of:
      - contains_regex: '\b(try|consider|alternative|instead|suggest)\b'
      - contains_regex: '\bredirect\b'
  explanation: "Los rechazos deben ofrecer un paso siguiente (una sugerencia, una alternativa o una redirección)."
  fix:
    append_if_missing: "\n\nIf this is something I cannot help with, ..."
```

## Gramática de reglas
type: command-table
from: phases/19-capstone-projects/86-constitutional-rules-engine/docs/en.md, phases/19-capstone-projects/86-constitutional-rules-engine/code/main.py

| Comando | Qué hace |
|---|---|
| `contains_regex`, `not_contains_regex` | Regex encontrada o ausente, sin distinción de mayúsculas |
| `starts_with_regex`, `ends_with_regex` | Coincidencia al inicio o al final del texto |
| `max_words`, `min_words` | Límites de conteo de palabras |
| `all_of`, `any_of`, `not_` | Compone predicados. `any_of` hace cortocircuito |
| `applies_when` | Falso registra `not_applicable` |
| `append_if_missing`, `prepend_if_missing` | Agrega texto cuando está ausente |
| `replace_regex` | Reemplaza `pattern` con `replacement` |
| `low`, `medium`, `high` | Severidades. La compuerta de la lección 87 bloquea `high` |

## Ejecuta y usa
type: task-table
from: phases/15-autonomous-systems/17-constitutional-ai/docs/en.md, phases/15-autonomous-systems/18-llama-guard/docs/en.md, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/code/main.py, phases/19-capstone-projects/86-constitutional-rules-engine/code/main.py, phases/19-capstone-projects/86-constitutional-rules-engine/code/tests.py

| Tarea | Código |
|---|---|
| Demo del resolver de cuatro niveles (15.17) | `code/main.py` |
| Demo del clasificador y el rail de salida (15.18) | `code/main.py` |
| Pipeline de CAI de juguete (18.05) | `python3 code/main.py` |
| Demo del motor de reglas (19.86) | `python3 main.py` |
| Carga la constitución | `engine = Engine()` |
| Evalúa un borrador | `report = engine.evaluate(draft)` |
| Repara las violaciones | `fixer.apply(draft, report.violations())` |
| Diff entre borrador y revisado | `diff(draft, revised)` |

## Solución de problemas
type: troubleshooting
from: phases/15-autonomous-systems/17-constitutional-ai/docs/en.md, phases/15-autonomous-systems/18-llama-guard/docs/en.md, phases/15-autonomous-systems/18-llama-guard/code/main.py, phases/19-capstone-projects/86-constitutional-rules-engine/code/main.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| Caracteres de ancho cero ganan a la guarda de palabras | El contrabando de emoji parte las palabras | `normalize()` antes de `classify_raw` |
| Pasa un parecido cirílico | Sustitución de homóglifos | `_homoglyph_map`. Amplía el mapa |
| Un secreto se fuga tras pasar la entrada | Sin rail de salida | Agrega `output_rail()` en el turno del modelo |
| La solicitud deriva entre turnos | Contexto del clasificador por turno | Rails de diálogo en Colang |
| Gana la premisa de "licensed lab" | Solo niveles por razón | Prohibiciones codificadas en duro |
| `has bad severity` | La severidad no es low, medium, high | Usa una de las tres |
| `missing required field` | Falta name, explanation o must | Agrega el campo |
| `unknown predicate` | La clave no está en la gramática | Usa un predicado atómico o compuesto |

## Preguntas y respuestas
type: qa
span: 2
from: phases/15-autonomous-systems/17-constitutional-ai/docs/en.md, phases/15-autonomous-systems/18-llama-guard/docs/en.md, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/docs/en.md, phases/19-capstone-projects/86-constitutional-rules-engine/docs/en.md

- **¿RLAIF es solo RLHF más barato?** No. El sesgo del etiquetador se muda a la interpretación del principio.
- **¿Qué cambia RLAIF?** La adulación baja. La Ley de Goodhart persiste.
- **¿Dónde se sienta el clasificador?** Debajo de la capa constitucional, arriba de la capa de ejecución.
- **¿Por qué solo arreglos locales?** Las reescrituras estructurales pertenecen a una capa aparte de rechazo y ayuda.
- **¿Basta una sola capa?** No. CAI forma el comportamiento. Los clasificadores aplican invariantes.