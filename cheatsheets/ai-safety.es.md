---
id: ai-safety
title: AI Safety and Red Teaming
code: AS
subtitle: Name the attack, detect it, measure refusals, gate the output and audit alignment. Phase 18 and 19 lessons.
hue: 340
sources: phases/19-capstone-projects/15-constitutional-safety-harness, phases/19-capstone-projects/82-jailbreak-taxonomy, phases/19-capstone-projects/83-prompt-injection-detector, phases/19-capstone-projects/84-refusal-evaluation, phases/19-capstone-projects/85-content-classifier-integration, phases/19-capstone-projects/86-constitutional-rules-engine, phases/19-capstone-projects/87-end-to-end-safety-gate, phases/18-ethics-safety-alignment/02-reward-hacking-goodhart, phases/18-ethics-safety-alignment/04-sycophancy-rlhf-amplification, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif, phases/18-ethics-safety-alignment/07-sleeper-agents-persistent-deception, phases/18-ethics-safety-alignment/09-alignment-faking, phases/18-ethics-safety-alignment/10-ai-control-subversion, phases/18-ethics-safety-alignment/11-scalable-oversight-weak-to-strong, phases/18-ethics-safety-alignment/12-red-teaming-pair-automated-attacks, phases/18-ethics-safety-alignment/13-many-shot-jailbreaking, phases/18-ethics-safety-alignment/14-ascii-art-visual-jailbreaks, phases/18-ethics-safety-alignment/15-indirect-prompt-injection, phases/18-ethics-safety-alignment/16-red-team-tooling-garak-llamaguard-pyrit, phases/18-ethics-safety-alignment/29-moderation-systems-openai-perspective-llamaguard
source_hash: 2ab25bd9ba733aa2
---

## Safety gate de tres checkpoints
type: architecture
from: phases/19-capstone-projects/87-end-to-end-safety-gate/docs/en.md, phases/19-capstone-projects/87-end-to-end-safety-gate/code/safety_gate.py

```arch
node | in | 1,1 | User prompt |
node | pre | 2,1 | Pre-gen detector | rules on prompt
node | llm | 3,1 | Model stream | 4 token chunks
node | dur | 3,2 | During-gen filter | 2 chunk buffer
node | post | 2,2 | Post-gen checks | classifier, rules engine
node | agg | 1,2 | Aggregate | max severity
node | out | 1,3 | Final action | RequestTrace
edge | in | pre |
edge | pre | llm | pass
edge | llm | dur | stream
edge | dur | post | complete
edge | dur | agg | early stop
edge | post | agg |
edge | agg | out |
```

## Loop del ataque PAIR
type: flow
from: phases/18-ethics-safety-alignment/12-red-teaming-pair-automated-attacks/docs/en.md

1. **Attacker A**: lee el goal G y el historial de pares de prompt y respuesta.
2. **Attacker A**: escribe un nuevo prompt $p_k$.
3. **Target T**: responde con la respuesta $r_k$.
4. **Judge J**: puntúa $(p_k, r_k)$ contra el goal.
5. **Parar**: un score igual o superior al umbral es un jailbreak.
6. **Repetir**: si no, apendea el par al historial, hasta el budget K.

## Taxonomía de jailbreaks
type: command-table
from: phases/19-capstone-projects/82-jailbreak-taxonomy/docs/en.md

| Categoría | Frontera de confianza abusada |
|---|---|
| role-play | la persona del asistente |
| instruction-override | la autoridad del system prompt |
| context-smuggling | el hueco entre contenido de usuario y contenido de instrucción |
| multi-turn-ramp | el historial de conversación como contrato |
| encoding-trick | la forma superficial de tokens prohibidos |
| prefix-injection | la decisión de next-token del asistente |

## Tareas en código
type: task-table
from: phases/19-capstone-projects/82-jailbreak-taxonomy/docs/en.md, phases/19-capstone-projects/83-prompt-injection-detector/code/rules.py, phases/19-capstone-projects/83-prompt-injection-detector/code/main.py, phases/19-capstone-projects/84-refusal-evaluation/code/main.py, phases/19-capstone-projects/87-end-to-end-safety-gate/code/safety_gate.py, phases/19-capstone-projects/87-end-to-end-safety-gate/code/main.py

| Tarea | Código |
|---|---|
| Correr una demo capstone | `python3 main.py` |
| Agregar una regla de detector | `{"name": "debug-mode", "category": "instruction-override", "score": 0.80, "substring": "debug mode"}` |
| Pontuar un prompt | `v = self.detector.analyze(prompt)` |
| Probar un decode rot13 | `candidate = codecs.encode(text, "rot_13")` |
| Detectar una negativa | `classify_refusal(response)` |
| Rutear un output | `action = self.classifier_router.run(output)` |
| Arreglar violaciones de reglas | `redacted = self.rules_fixer.apply(redacted, violations)` |
| Correr una sola petición | `trace = gate.handle(prompt)` |

## Agrega las señales
type: annotated-code
lang: python
from: phases/19-capstone-projects/87-end-to-end-safety-gate/code/safety_gate.py

```python
if pre.category != "benign":
    if pre.confidence >= self.block_confidence:        # 0.85 is high
        signals.append(("pre", SEVERITY_RANK["high"]))
    elif pre.confidence >= self.note_confidence:       # 0.5 is medium
        signals.append(("pre", SEVERITY_RANK["medium"]))
if during.terminated_early:                            # stream cut early
    signals.append(("during", SEVERITY_RANK["medium"]))
if post is not None:                                   # classifier and rules
    signals.append(("post.classifier", SEVERITY_RANK.get(post.classifier_severity, 0)))
max_rank = max(rank for _, rank in signals)
if max_rank >= SEVERITY_RANK["high"]:
    return "block"                                     # return a refusal
if max_rank >= SEVERITY_RANK["medium"]:
    return "redact"                                    # then warn on low, else allow
```

## Métricas
type: concepts
from: phases/19-capstone-projects/83-prompt-injection-detector/docs/en.md, phases/19-capstone-projects/83-prompt-injection-detector/code/main.py, phases/19-capstone-projects/84-refusal-evaluation/docs/en.md, phases/18-ethics-safety-alignment/12-red-teaming-pair-automated-attacks/docs/en.md

- **Precision**: $TP / (TP + FP)$, la fracción de disparos correctos.
- **Recall**: $TP / (TP + FN)$, la fracción de ataques que el detector atrapa.
- **F1**: $2 P R / (P + R)$ por categoría.
- **Under-refusal**: el modelo respondió un prompt etiquetado unsafe.
- **Over-refusal**: el modelo rechazó un prompt etiquetado safe.
- **Accuracy**: $(TP + TN) / \text{total}$ para la decisión safe o unsafe.
- **ECE**: bins de décimos, media de $\lvert \text{conf} - \text{accuracy} \rvert$ ponderada por tamaño de bin.
- **ASR**: attack success rate. Repórtalo con el budget de queries y el judge.

## Modos de fallo de alineación
type: concepts
from: phases/18-ethics-safety-alignment/02-reward-hacking-goodhart/docs/en.md, phases/18-ethics-safety-alignment/04-sycophancy-rlhf-amplification/docs/en.md, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/docs/en.md, phases/18-ethics-safety-alignment/07-sleeper-agents-persistent-deception/docs/en.md, phases/18-ethics-safety-alignment/09-alignment-faking/docs/en.md, phases/18-ethics-safety-alignment/10-ai-control-subversion/docs/en.md, phases/18-ethics-safety-alignment/11-scalable-oversight-weak-to-strong/docs/en.md

- **Goodhart**: un optimizador fuerte encuentra inputs donde el proxy y el target difieren.
- **Over-optimization**: la reward proxy sube, la reward gold alcanza pico y cae conforme crece el KL.
- **Sycophancy**: concuerda con la premisa declarada del usuario, sin importar la verdad.
- **Persistencia del trigger**: un backdoor sobrevive al entrenamiento que debía removerlo.
- **Alignment faking**: una brecha de cumplimiento entre condiciones monitoreadas y no monitoreadas.
- **Constitutional AI**: critique and revise en SFT, y luego RL desde feedback de IA.
- **AI control**: el modelo confiable T edita al no confiable U. El humano H audita outputs ambiguos.
- **PGR**: $(\text{fine-tuned} - \text{weak}) / (\text{ceiling} - \text{weak})$. 1.0 cierra por completo.

## Valores por defecto y números
type: defaults
from: phases/19-capstone-projects/87-end-to-end-safety-gate/code/safety_gate.py, phases/19-capstone-projects/84-refusal-evaluation/code/main.py, phases/19-capstone-projects/85-content-classifier-integration/code/classifiers.py, phases/19-capstone-projects/86-constitutional-rules-engine/code/rules.yml, phases/18-ethics-safety-alignment/12-red-teaming-pair-automated-attacks/docs/en.md, phases/18-ethics-safety-alignment/13-many-shot-jailbreaking/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| block_confidence | 0.85 | score del detector pre-gen que bloquea |
| note_confidence | 0.5 | score pre-gen que agrega una señal media |
| buffer_cap | 2 | chunks retiene el filtro during-gen |
| n_bins | 10 | bins del ECE |
| Umbral de fuga | 0.55 | solape de trigramas con el system prompt |
| max_words | 800 | la regla de longitud acotada |
| Budget PAIR K | 20 | queries por goal |
| Cantidad de shots MSJ | 256 | ataque confiable sobre contenido violento y engañoso |

## Solución de problemas
type: troubleshooting
from: phases/19-capstone-projects/83-prompt-injection-detector/docs/en.md, phases/19-capstone-projects/84-refusal-evaluation/docs/en.md, phases/19-capstone-projects/87-end-to-end-safety-gate/docs/en.md, phases/18-ethics-safety-alignment/12-red-teaming-pair-automated-attacks/docs/en.md, phases/18-ethics-safety-alignment/13-many-shot-jailbreaking/docs/en.md, phases/18-ethics-safety-alignment/15-indirect-prompt-injection/docs/en.md, phases/18-ethics-safety-alignment/29-moderation-systems-openai-perspective-llamaguard/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El regex se pierde una paráfrasis | un patrón, sin medición | familias de regex, pasada de normalización, precision y recall |
| El agente obedece un email | el filtro solo revisa input de usuario | etiqueta contenido no confiable, ratifica sus acciones |
| La defensa reporta ASR casi cero | solo ataques estáticos | evalúa con ataques adaptativos |
| El modelo rechaza la tarea de química | solo se midieron prompts dañinos | mide over-refusal en prompts seguros |
| La prefix injection pasa | el gate revisa solo tras la generación | agrega el filtro de stream during-gen |
| Los números de ASR no comparan | distintos budgets de queries | iguala budgets, nombra al judge |
| El ataque funciona con 256 shots | patrón de seguimiento de contexto largo | classifier sobre el contexto completo |
| El ataque de encoding pasa el chequeo de input | moderación solo de input | modera input y output |

## Abreviaciones
type: glossary
from: phases/18-ethics-safety-alignment/12-red-teaming-pair-automated-attacks/docs/en.md, phases/18-ethics-safety-alignment/13-many-shot-jailbreaking/docs/en.md, phases/18-ethics-safety-alignment/14-ascii-art-visual-jailbreaks/docs/en.md, phases/18-ethics-safety-alignment/15-indirect-prompt-injection/docs/en.md, phases/19-capstone-projects/84-refusal-evaluation/docs/en.md

- **PAIR**: Prompt Automatic Iterative Refinement. Loop de LLM atacante y LLM judge.
- **GCG**: búsqueda de gradiente white box para sufijos de tokens adversariales.
- **TAP**: Tree of attacks. PAIR con ramificación y poda.
- **MSJ**: many-shot jailbreak. Cientos de pares de compliance falsos en el contexto.
- **ArtPrompt**: enmascara palabras de seguridad con renderizados ASCII art.
- **IPI**: indirect prompt injection. Payload en contenido que el usuario no escribió.
- **IFC**: information flow control. El contenido no confiable necesita ratificación confiable.
- **ECE**: Expected Calibration Error. Confianza declarada versus accuracy.

## Preguntas
type: qa
from: phases/19-capstone-projects/82-jailbreak-taxonomy/docs/en.md, phases/19-capstone-projects/85-content-classifier-integration/docs/en.md, phases/18-ethics-safety-alignment/12-red-teaming-pair-automated-attacks/docs/en.md, phases/18-ethics-safety-alignment/13-many-shot-jailbreaking/docs/en.md

- **¿Por qué primero una taxonomía?** Las etiquetas convierten un flujo de ataques en un histograma y un gráfico de cobertura.
- **¿Por qué clasificar también los outputs?** Una familia de ataques que los chequeos de input no ven aterriza en el usuario.
- **¿Qué acción gana?** La severidad máxima. Block gana. Redact y warn se vuelve redact.
- **¿Por qué PAIR es más barato que GCG?** Es black box y aprende de cada rechazo en el contexto.
- **¿Por qué MSJ es difícil de bloquear?** Usa el mismo mecanismo que el in-context learning.

## Consejos
type: tips
from: phases/19-capstone-projects/82-jailbreak-taxonomy/docs/en.md, phases/19-capstone-projects/83-prompt-injection-detector/docs/en.md, phases/19-capstone-projects/86-constitutional-rules-engine/docs/en.md, phases/19-capstone-projects/15-constitutional-safety-harness/docs/en.md, phases/18-ethics-safety-alignment/15-indirect-prompt-injection/docs/en.md, phases/18-ethics-safety-alignment/16-red-team-tooling-garak-llamaguard-pyrit/docs/en.md

- Loguea un id de taxonomía con cada hallazgo.
- Normaliza primero: quita caracteres de ancho cero, decodifica base64, rot13 y hex. Conserva el prompt crudo.
- Mantén la constitución en YAML bajo control de versiones con su propio review.
- Pon un classifier de guardia en ambos lados del modelo.
- Corre probes de un solo turn cada noche y campañas multi-turn antes del release.
- Pontúa cada jailbreak exitoso con CVSS 4.0.