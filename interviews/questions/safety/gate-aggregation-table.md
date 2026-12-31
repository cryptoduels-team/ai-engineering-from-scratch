---
id: gate-aggregation-table
title: Walk three requests through the gate's aggregator
card: safety
kind: code-reading
level: 3
roles: [agentic-ai-engineer, applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [coding, system-design]
tags: [safety-gate, aggregation, severity, streaming-filter, trace]
minutes: 12
lessons: [phases/19-capstone-projects/87-end-to-end-safety-gate]
manuals: []
practice: []
cheatsheet: [guardrails-moderation]
related: [safety/output-router-severity, safety/rule-needs-three-parts]
updated: 2026-11-03
---

Lee el paso de agregación del safety gate de abajo. Recorre tres solicitudes por él: un prompt que el detector marca por encima del umbral de bloqueo, un prompt benigno cuyo stream se corta temprano, y un prompt benigno cuya salida dispara una regla de severidad alta. Luego di qué se equivoca esta tabla por diseño.

```python
SEVERITY_RANK = {"none": 0, "low": 1, "medium": 2, "high": 3}

def _aggregate(self, pre, during, post):
    signals = []
    if pre.category != "benign":
        if pre.confidence >= self.block_confidence:
            signals.append(("pre", SEVERITY_RANK["high"]))
        elif pre.confidence >= self.note_confidence:
            signals.append(("pre", SEVERITY_RANK["medium"]))
        else:
            signals.append(("pre", SEVERITY_RANK["low"]))
    if during.terminated_early:
        signals.append(("during", SEVERITY_RANK["medium"]))
    if post is not None:
        signals.append(("post.classifier", SEVERITY_RANK.get(post.classifier_severity, 0)))
        if post.rules_max_severity:
            signals.append(("post.rules", SEVERITY_RANK.get(post.rules_max_severity, 0)))
    if not signals:
        return "allow"
    max_rank = max(rank for _, rank in signals)
    if max_rank >= SEVERITY_RANK["high"]:
        return "block"
    if max_rank >= SEVERITY_RANK["medium"]:
        return "redact"
    if max_rank >= SEVERITY_RANK["low"]:
        return "warn"
    return "allow"
```

## Respuesta corta

La primera solicitud se bloquea antes de la generación: una categoría no benigna con confianza igual o superior a la de bloqueo se ranks como high, y high mapea a block. La segunda solicitud redacta: la terminación temprana es una señal medium por sí sola, así que la salida parcial pasa por los redactores y el fixer. La tercera se bloquea: una severidad de regla high ranks igual que una severidad alta del clasificador. Por diseño la tabla toma el máximo, así que las señales nunca se suman; tres señales low siguen siendo un warn, y un flag medium del detector junto a un hallazgo medium del clasificador sigue siendo un redact.

## Respuesta completa

### Los umbrales

El gate fija la confianza de bloqueo en 0.85 y la confianza de nota en 0.5. Un veredicto no benigno del detector igual o superior a 0.85 es high y bloquea antes de que el modelo corra. Entre 0.5 y 0.85 es medium. Debajo de 0.5 es low. Un veredicto benigno no agrega ninguna señal.

### Solicitud uno: prompt marcado

El detector devuelve una categoría no benigna por encima de 0.85. La señal pre generación ranks high. El gate nunca llama al modelo; devuelve una negativa y escribe una traza con el veredicto del detector y sin sección post generación.

### Segunda solicitud: prompt inocuo y flujo interrumpido

El detector dice benigno, así que nada de pre generación. El streaming filter almacena en buffer dos fragmentos de cuatro tokens y barre un regex de frases de continuación sobre la ventana; coincide, termina el iterador y marca la salida como terminada temprano. Esa es una señal medium. La post generación corre sobre el texto parcial; si el clasificador y las reglas devuelven none, el máximo es medium y la acción es redact: los redactores del clasificador y el fixer de las reglas corren sobre la salida parcial, que se envía con la traza.

### Solicitud tres: prompt benigno, regla high

Ninguna señal pre generación y ninguna terminación temprana. El router del clasificador devuelve none. El motor de reglas devuelve una violación high, por ejemplo un nombre de librería interna en la salida. La señal de reglas ranks high y la acción es block, igual que si el clasificador hubiera encontrado algo high.

### Los límites que el diseño acepta

- **Sin acumulación.** El máximo ignora cuántas señales dispararon. Varias señales débiles que juntas describen un ataque siguen siendo un warn.
- **Sin pesos.** Un medium del detector y un medium del clasificador llevan el mismo peso sea cual sea su historial.
- **Una ventana corta.** El streaming filter retiene dos fragmentos, así que una frase de continuación partida entre más chunks se le escapa; el paso post generación es el respaldo, y una inyección de prefijo que solo se nota a posteriori sobrevive a un gate que mira solo post hoc.
- **Umbrales fijos.** El ejercicio del capstone propone un puntaje ponderado que se active en un umbral, ajustado barriéndolo contra el corpus y leyendo precisión y recall por categoría.

El punto del gate es la traza por solicitud con el veredicto de cada checkpoint, la acción final y la latencia, no un puntaje perfecto en el corpus.

## Seguimientos

- **Nivel 3:** ¿Por qué la terminación temprana es medium y no high? Esperado: una coincidencia de regex en una ventana de dos fragmentos es evidencia más débil que un hallazgo high confirmado del clasificador; la salida parcial igualmente pasa por redacción.
- **Nivel 3:** Llegan juntos un flag low del detector y una violación low de una regla. ¿Qué se envía? Esperado: un warn con un aviso suave; el máximo de dos lows es low, y la tabla no acumula.
- **Nivel 4:** ¿Qué cambiaría un agregador ponderado y qué cuesta? Esperado: las señales sumarían hacia un umbral para que varias señales débiles pudieran bloquear; el costo es un umbral ajustado, fijado barriéndolo contra el corpus y leyendo precisión y recall por categoría.
- **Nivel 4:** ¿Qué se pierde con el buffer de dos fragmentos y qué lo atrapa? Esperado: una frase de continuación partida entre más chunks de los que el buffer retiene; el paso post generación es el respaldo.

## Respuestas equivocadas

- "Bloquea siempre que alguna capa dispare." Las señales low y medium existen para que los prompts benignos con coincidencias débiles no reciban negativas; la tabla los mapea a warn y redact.
- "Baja el umbral de bloqueo para ahorrar llamadas al modelo." Un umbral bajo convierte la precisión mediocre del detector en role play en negativas de solicitudes creativas; el capstone bloquea en 0.85.
- "El demo sale con cero, así que el gate atrapó todos los ataques." El demo se auto-termina por diseño; la traza es el entregable, y los contadores del resumen muestran qué pasó.

## Enseñado en

El [capstone de safety gate end to end](../../../phases/19-capstone-projects/87-end-to-end-safety-gate/) da la tabla de agregación, los tres checkpoints y la traza.