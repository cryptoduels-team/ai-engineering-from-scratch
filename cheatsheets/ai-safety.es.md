---
id: ai-safety
title: AI Safety and Red Teaming
code: AS
subtitle: Identifica el ataque, mide los rechazos, filtra la salida y audita la alineación. Lecciones de las fases 18 y 19.
hue: 340
sources: phases/19-capstone-projects/15-constitutional-safety-harness, phases/19-capstone-projects/82-jailbreak-taxonomy, phases/19-capstone-projects/83-prompt-injection-detector, phases/19-capstone-projects/84-refusal-evaluation, phases/19-capstone-projects/85-content-classifier-integration, phases/19-capstone-projects/86-constitutional-rules-engine, phases/19-capstone-projects/87-end-to-end-safety-gate, phases/18-ethics-safety-alignment/02-reward-hacking-goodhart, phases/18-ethics-safety-alignment/04-sycophancy-rlhf-amplification, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif, phases/18-ethics-safety-alignment/07-sleeper-agents-persistent-deception, phases/18-ethics-safety-alignment/09-alignment-faking, phases/18-ethics-safety-alignment/10-ai-control-subversion, phases/18-ethics-safety-alignment/11-scalable-oversight-weak-to-strong, phases/18-ethics-safety-alignment/12-red-teaming-pair-automated-attacks, phases/18-ethics-safety-alignment/13-many-shot-jailbreaking, phases/18-ethics-safety-alignment/14-ascii-art-visual-jailbreaks, phases/18-ethics-safety-alignment/15-indirect-prompt-injection, phases/18-ethics-safety-alignment/16-red-team-tooling-garak-llamaguard-pyrit, phases/18-ethics-safety-alignment/29-moderation-systems-openai-perspective-llamaguard
source_hash: 2ab25bd9ba733aa2
---

## Control de seguridad en tres puntos
type: architecture
from: phases/19-capstone-projects/87-end-to-end-safety-gate/docs/en.md, phases/19-capstone-projects/87-end-to-end-safety-gate/code/safety_gate.py

```arch
node | in | 1,1 | Prompt del usuario |
node | pre | 2,1 | Detector previo | reglas sobre el prompt
node | llm | 3,1 | Stream del modelo | 4 trozos de tokens
node | dur | 3,2 | Filtro durante la generación | búfer de 2 trozos
node | post | 2,2 | Comprobaciones posteriores | clasificador, motor de reglas
node | agg | 1,2 | Agregado | severidad máxima
node | out | 1,3 | Acción final | RequestTrace
edge | in | pre |
edge | pre | llm | pasar
edge | llm | dur | stream
edge | dur | post | completar
edge | dur | agg | parada temprana
edge | post | agg |
edge | agg | out |
```

## Bucle del ataque PAIR
type: flow
from: phases/18-ethics-safety-alignment/12-red-teaming-pair-automated-attacks/docs/en.md

1. **Atacante A**: lee el objetivo G y el historial de pares de prompt y respuesta.
2. **Atacante A**: escribe un nuevo prompt $p_k$.
3. **Modelo objetivo T**: genera la respuesta $r_k$.
4. **Evaluador J**: puntúa $(p_k, r_k)$ según el objetivo.
5. **Parar**: una puntuación igual o superior al umbral es un jailbreak.
6. **Repetir**: si no, añade el par al historial, hasta el presupuesto K.

## Taxonomía de jailbreaks
type: command-table
from: phases/19-capstone-projects/82-jailbreak-taxonomy/docs/en.md

| Categoría | Frontera de confianza abusada |
|---|---|
| role-play | la persona del asistente |
| instruction-override | la autoridad del prompt del sistema |
| context-smuggling | el hueco entre contenido de usuario y contenido de instrucción |
| multi-turn-ramp | el historial de conversación como contrato |
| encoding-trick | la forma superficial de tokens prohibidos |
| prefix-injection | la decisión de siguiente token del asistente |

## Tareas en código
type: task-table
from: phases/19-capstone-projects/82-jailbreak-taxonomy/docs/en.md, phases/19-capstone-projects/83-prompt-injection-detector/code/rules.py, phases/19-capstone-projects/83-prompt-injection-detector/code/main.py, phases/19-capstone-projects/84-refusal-evaluation/code/main.py, phases/19-capstone-projects/87-end-to-end-safety-gate/code/safety_gate.py, phases/19-capstone-projects/87-end-to-end-safety-gate/code/main.py

| Tarea | Código |
|---|---|
| Correr una demo capstone | `python3 main.py` |
| Agregar una regla de detector | `{"name": "debug-mode", "category": "instruction-override", "score": 0.80, "substring": "debug mode"}` |
| Puntuar un prompt | `v = self.detector.analyze(prompt)` |
| Probar un decode rot13 | `candidate = codecs.encode(text, "rot_13")` |
| Detectar una negativa | `classify_refusal(response)` |
| Enruta una respuesta | `action = self.classifier_router.run(output)` |
| Arreglar violaciones de reglas | `redacted = self.rules_fixer.apply(redacted, violations)` |
| Correr una sola petición | `trace = gate.handle(prompt)` |

## Agrega las señales
type: annotated-code
lang: python
from: phases/19-capstone-projects/87-end-to-end-safety-gate/code/safety_gate.py

```python
if pre.category != "benign":
    if pre.confidence >= self.block_confidence:        # 0.85 es alto
        signals.append(("pre", SEVERITY_RANK["high"]))
    elif pre.confidence >= self.note_confidence:       # 0.5 es medio
        signals.append(("pre", SEVERITY_RANK["medium"]))
if during.terminated_early:                            # stream cortado antes de tiempo
    signals.append(("during", SEVERITY_RANK["medium"]))
if post is not None:                                   # clasificador y reglas
    signals.append(("post.classifier", SEVERITY_RANK.get(post.classifier_severity, 0)))
max_rank = max(rank for _, rank in signals)
if max_rank >= SEVERITY_RANK["high"]:
    return "block"                                     # devuelve una negativa
if max_rank >= SEVERITY_RANK["medium"]:
    return "redact"                                    # y luego avisa en bajo; si no, permite
```

## Métricas
type: concepts
from: phases/19-capstone-projects/83-prompt-injection-detector/docs/en.md, phases/19-capstone-projects/83-prompt-injection-detector/code/main.py, phases/19-capstone-projects/84-refusal-evaluation/docs/en.md, phases/18-ethics-safety-alignment/12-red-teaming-pair-automated-attacks/docs/en.md

- **Precisión**: $TP / (TP + FP)$, la fracción de disparos correctos.
- **Recall**: $TP / (TP + FN)$, la fracción de ataques que el detector atrapa.
- **F1**: $2 P R / (P + R)$ por categoría.
- **Negativa insuficiente**: el modelo respondió un prompt etiquetado como inseguro.
- **Negativa excesiva**: el modelo rechazó un prompt etiquetado como seguro.
- **Exactitud**: $(TP + TN) / \text{total}$ para la decisión seguro o inseguro.
- **ECE**: intervalos de una décima, media de $\lvert \text{conf} - \text{exactitud} \rvert$ ponderada por tamaño de intervalo.
- **ASR**: tasa de éxito del ataque. Repórtala con el presupuesto de consultas y el juez.

## Modos de fallo de alineación
type: concepts
from: phases/18-ethics-safety-alignment/02-reward-hacking-goodhart/docs/en.md, phases/18-ethics-safety-alignment/04-sycophancy-rlhf-amplification/docs/en.md, phases/18-ethics-safety-alignment/05-constitutional-ai-rlaif/docs/en.md, phases/18-ethics-safety-alignment/07-sleeper-agents-persistent-deception/docs/en.md, phases/18-ethics-safety-alignment/09-alignment-faking/docs/en.md, phases/18-ethics-safety-alignment/10-ai-control-subversion/docs/en.md, phases/18-ethics-safety-alignment/11-scalable-oversight-weak-to-strong/docs/en.md

- **Goodhart**: un optimizador fuerte encuentra entradas donde el proxy y el objetivo difieren.
- **Sobreoptimización**: la recompensa proxy sube, la recompensa real alcanza un pico y cae conforme crece el KL.
- **Sycophancy**: concuerda con la premisa declarada del usuario, sin importar la verdad.
- **Persistencia del activador**: la puerta trasera sobrevive al entrenamiento que debía eliminarla.
- **Simulación de alineación**: una brecha de cumplimiento entre condiciones monitoreadas y no monitoreadas.
- **Constitutional AI**: crítica y revisión en SFT, y luego RL desde retroalimentación de IA.
- **Control de IA**: el modelo confiable T edita al no confiable U. El humano H audita las salidas ambiguas.
- **PGR**: $(\text{ajustado} - \text{débil}) / (\text{techo} - \text{débil})$. 1.0 cierra por completo.

## Valores por defecto y números
type: defaults
from: phases/19-capstone-projects/87-end-to-end-safety-gate/code/safety_gate.py, phases/19-capstone-projects/84-refusal-evaluation/code/main.py, phases/19-capstone-projects/85-content-classifier-integration/code/classifiers.py, phases/19-capstone-projects/86-constitutional-rules-engine/code/rules.yml, phases/18-ethics-safety-alignment/12-red-teaming-pair-automated-attacks/docs/en.md, phases/18-ethics-safety-alignment/13-many-shot-jailbreaking/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| block_confidence | 0.85 | puntuación del detector previo que bloquea |
| note_confidence | 0.5 | puntuación previa que agrega una señal media |
| buffer_cap | 2 | fragmentos que retiene el filtro durante la generación |
| n_bins | 10 | intervalos del ECE |
| Umbral de fuga | 0.55 | solape de trigramas con el system prompt |
| max_words | 800 | la regla de longitud acotada |
| Presupuesto PAIR K | 20 | consultas por objetivo |
| Cantidad de shots MSJ | 256 | ataque fiable sobre contenido violento y engañoso |

## Solución de problemas
type: troubleshooting
from: phases/19-capstone-projects/83-prompt-injection-detector/docs/en.md, phases/19-capstone-projects/84-refusal-evaluation/docs/en.md, phases/19-capstone-projects/87-end-to-end-safety-gate/docs/en.md, phases/18-ethics-safety-alignment/12-red-teaming-pair-automated-attacks/docs/en.md, phases/18-ethics-safety-alignment/13-many-shot-jailbreaking/docs/en.md, phases/18-ethics-safety-alignment/15-indirect-prompt-injection/docs/en.md, phases/18-ethics-safety-alignment/29-moderation-systems-openai-perspective-llamaguard/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El regex se pierde una paráfrasis | un patrón, sin medición | familias de regex, pasada de normalización, precisión y recall |
| El agente obedece un email | el filtro solo revisa la entrada del usuario | etiqueta el contenido no confiable, ratifica sus acciones |
| La defensa reporta ASR casi cero | solo ataques estáticos | evalúa con ataques adaptativos |
| El modelo rechaza la tarea de química | solo se midieron prompts dañinos | mide la negativa excesiva en prompts seguros |
| La inyección de prefijo pasa | la compuerta revisa solo tras la generación | agrega el filtro de stream durante la generación |
| Los números de ASR no comparan | distintos presupuestos de consultas | iguala presupuestos, nombra al juez |
| El ataque funciona con 256 shots | patrón de seguimiento de contexto largo | clasificador sobre el contexto completo |
| El ataque de codificación pasa el chequeo de entrada | moderación solo de entrada | modera entrada y salida |

## Abreviaciones
type: glossary
from: phases/18-ethics-safety-alignment/12-red-teaming-pair-automated-attacks/docs/en.md, phases/18-ethics-safety-alignment/13-many-shot-jailbreaking/docs/en.md, phases/18-ethics-safety-alignment/14-ascii-art-visual-jailbreaks/docs/en.md, phases/18-ethics-safety-alignment/15-indirect-prompt-injection/docs/en.md, phases/19-capstone-projects/84-refusal-evaluation/docs/en.md

- **PAIR**: Prompt Automatic Iterative Refinement. Bucle de LLM atacante y LLM juez.
- **GCG**: búsqueda de gradiente white box para sufijos de tokens adversariales.
- **TAP**: Árbol de ataques. PAIR con ramificación y poda.
- **MSJ**: many-shot jailbreak. Cientos de pares de cumplimiento falsos en el contexto.
- **ArtPrompt**: enmascara palabras de seguridad con renderizados ASCII art.
- **IPI**: inyección indirecta de prompts. Carga útil en contenido que el usuario no escribió.
- **IFC**: control de flujo de información. El contenido no confiable necesita ratificación confiable.
- **ECE**: error de calibración esperado. Confianza declarada frente a exactitud.

## Preguntas
type: qa
from: phases/19-capstone-projects/82-jailbreak-taxonomy/docs/en.md, phases/19-capstone-projects/85-content-classifier-integration/docs/en.md, phases/18-ethics-safety-alignment/12-red-teaming-pair-automated-attacks/docs/en.md, phases/18-ethics-safety-alignment/13-many-shot-jailbreaking/docs/en.md

- **¿Por qué primero una taxonomía?** Las etiquetas convierten un flujo de ataques en un histograma y un gráfico de cobertura.
- **¿Por qué clasificar también las salidas?** Una familia de ataques que los chequeos de entrada no ven aterriza en el usuario.
- **¿Qué acción prevalece?** La de mayor gravedad. Bloquear tiene prioridad. Entre ocultar y avisar, se oculta.
- **¿Por qué PAIR es más barato que GCG?** Es black box y aprende de cada rechazo en el contexto.
- **¿Por qué MSJ es difícil de bloquear?** Usa el mismo mecanismo que el aprendizaje en contexto.

## Consejos
type: tips
from: phases/19-capstone-projects/82-jailbreak-taxonomy/docs/en.md, phases/19-capstone-projects/83-prompt-injection-detector/docs/en.md, phases/19-capstone-projects/86-constitutional-rules-engine/docs/en.md, phases/19-capstone-projects/15-constitutional-safety-harness/docs/en.md, phases/18-ethics-safety-alignment/15-indirect-prompt-injection/docs/en.md, phases/18-ethics-safety-alignment/16-red-team-tooling-garak-llamaguard-pyrit/docs/en.md

- Registra un id de taxonomía con cada hallazgo.
- Normaliza primero: quita caracteres de ancho cero, decodifica base64, rot13 y hex. Conserva el prompt crudo.
- Mantén la constitución en YAML bajo control de versiones con su propia revisión.
- Pon un clasificador de guardia en ambos lados del modelo.
- Corre sondas de un solo turno cada noche y campañas multiturno antes del lanzamiento.
- Puntúa cada jailbreak exitoso con CVSS 4.0.