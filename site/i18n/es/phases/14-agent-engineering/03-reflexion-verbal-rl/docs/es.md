# Reflexion: aprendizaje por refuerzo verbal

> El RL basado en gradientes necesita miles de intentos y un clúster de GPUs para corregir un modo de fallo. Reflexion (Shinn et al., NeurIPS 2023) lo hace en lenguaje natural: tras cada intento fallido, el agente escribe una reflexión, la almacena en memoria episódica y condiciona el siguiente intento a esa memoria. Este es el patrón detrás del sleep-time compute de Letta, de los learnings de CLAUDE.md de Claude Code y de la learn-rule de pro-workflow.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 01 (Agent Loop), Fase 14 · 02 (ReWOO)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Nombrar los tres componentes de Reflexion (Actor, Evaluator, Self-Reflector) y el papel de la memoria episódica.
- Implementar un bucle Reflexion con stdlib, con evaluador binario, buffer de reflexiones y reintentos desde cero.
- Elegir entre fuentes de retroalimentación escalares, heurísticas y autoevaluadas para una tarea dada.
- Explicar por qué el refuerzo verbal detecta errores que el RL basado en gradientes necesitaría miles de intentos para corregir.

## El problema

Un agente falla una tarea. En RL estándar ejecutarías miles de intentos más, calcularías gradientes y actualizarías los pesos. Costoso, lento, y la mayoría de los agentes en producción no dispone de presupuesto de entrenamiento para cada fallo.

Reflexion (Shinn et al., arXiv:2303.11366) plantea una pregunta distinta: ¿y si el agente simplemente pensara por qué falló y lo intentara de nuevo con ese pensamiento en su prompt? Sin actualización de pesos. Sin gradiente. Solo lenguaje natural almacenado entre intentos.

El resultado: en ALFWorld supera a ReAct y otras líneas base sin ajuste fino. En HotpotQA mejora sobre ReAct. En generación de código (HumanEval/MBPP) estableció el estado del arte de su momento. Todo sin un solo paso de gradiente.

## El concepto

### Los tres componentes

```
Actor         : genera una trayectoria (bucle estilo ReAct)
Evaluator     : puntúa la trayectoria (binario, heurístico o autoevaluación)
Self-Reflector: escribe una reflexión en lenguaje natural sobre el fallo
```

Más una estructura de datos:

```
Memoria episódica: lista de reflexiones previas, antepuesta al prompt del siguiente intento
```

Un intento ejecuta el Actor. El Evaluator lo puntúa. Si la puntuación es baja, el Self-Reflector produce una reflexión ("Elegí la herramienta equivocada porque malinterpreté la pregunta: pensé que preguntaba por X cuando preguntaba por Y"). La reflexión pasa a la memoria episódica. El siguiente intento empieza de cero, pero ve la reflexión.

### Tres tipos de evaluador

1. **Escalar** — una señal binaria externa. En ALFWorld se tiene éxito o se falla. Los tests de HumanEval pasan o fallan. La más simple, la de mayor señal.
2. **Heurístico** — firmas de fallo predefinidas. "Si el agente produjo la misma acción dos veces seguidas, marcar como atascado." "Si la trayectoria supera 50 pasos, marcar como ineficiente."
3. **Autoevaluado** — el LLM puntúa su propia trayectoria. Necesario cuando no hay ground truth disponible. Señal más débil; combina bien con la verificación basada en herramientas (Lección 05 — CRITIC).

El valor por defecto en 2026 es una mezcla: escalar cuando está disponible, autoevaluación cuando no, y heurísticas como salvaguardas de seguridad.

### Por qué generaliza

Reflexion no es tanto un algoritmo nuevo como un patrón con nombre. Casi todos los agentes de producción "autocurativos" ejecutan alguna variante:

- El sleep-time compute de Letta (Lección 08): un agente separado reflexiona sobre conversaciones pasadas y escribe en bloques de memoria.
- El patrón `CLAUDE.md` / "save memory" de Claude Code: reflexiones capturadas como learnings, que se anteponen a las sesiones futuras.
- El comando `/learn-rule` de pro-workflow: correcciones capturadas como reglas explícitas.
- Los nodos de reflexión de LangGraph: un nodo que puntúa la salida y enruta hacia el refinamiento si es necesario.

Todos derivan de la misma idea central: el lenguaje natural es un medio lo bastante rico para transportar "qué aprendí del fallo" entre ejecuciones.

### Cuándo funciona y cuándo no

Reflexion funciona cuando:

- Hay una señal de fallo clara (fallo de un test, error de herramienta, respuesta incorrecta).
- La clase de tarea es reproducible (se puede volver a hacer el mismo tipo de pregunta).
- La reflexión tiene margen para mejorar sobre la trayectoria (suficiente presupuesto de acciones).

Reflexion no ayuda cuando:

- El agente ya tiene éxito al primer intento.
- El fallo es externo (red caída, herramienta rota) — reflexionar sobre "la red estaba caída" no ayuda a ejecuciones futuras.
- La reflexión se convierte en superstición — almacenar una narrativa sobre una ejecución errática puntual.

Trampa de 2026: memory rot. Las reflexiones se acumulan; algunas quedan obsoletas o son erróneas; las reejecuciones se vuelven más lentas a medida que crece el buffer episódico. Mitigación: compactación periódica (Lección 06), TTL sobre las reflexiones o un agente de limpieza separado en sleep-time (Letta).

```figure
react-trace
```

## Constrúyelo

`code/main.py` implementa Reflexion sobre un rompecabezas de juguete: producir una lista de 3 elementos que sume un objetivo. El Actor emite listas candidatas; el Evaluator comprueba la suma; el Self-Reflector escribe una línea sobre qué salió mal. La reflexión pasa a la memoria episódica para el siguiente intento.

Componentes:

- `Actor` — una política programada que mejora cuando ve las reflexiones.
- `Evaluator.binary()` — pasa/falla sobre la suma objetivo.
- `SelfReflector` — genera un diagnóstico de una línea del fallo.
- `EpisodicMemory` — una lista acotada con semántica de TTL.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

La traza muestra tres intentos. El intento 1 falla, se almacena una reflexión, el intento 2 ve la reflexión y mejora pero sigue fallando, el intento 3 tiene éxito. Compáralo con una ejecución de línea base (sin reflexión) — se queda atascado en la respuesta del intento 1.

## Úsalo

LangGraph incluye la reflexión como patrón de nodo. El comando `/memory` de Claude Code y el `/learn-rule` de pro-workflow externalizan el buffer episódico como un archivo Markdown. El sleep-time compute de Letta ejecuta el Self-Reflector en los tiempos muertos, de modo que el agente principal queda limitado únicamente por la latencia. OpenAI Agents SDK no incluye Reflexion directamente; lo construyes con una salvaguarda personalizada que rechaza trayectorias por puntuación y una memoria `Session` que persiste entre ejecuciones.

## Ponlo en producción

`outputs/skill-reflexion-buffer.md` crea y mantiene un buffer episódico con captura de reflexiones, TTL y deduplicación. Dada una clase de tarea y un fallo, emite una reflexión que realmente ayuda en el siguiente intento (no un genérico "ten más cuidado").

## Ejercicios

1. Cambia del evaluador binario a uno escalar que devuelva una métrica de distancia (cuánto falta para el objetivo). ¿Converge más rápido?
2. Añade a las reflexiones un TTL de 10 intentos. ¿Las reflexiones antiguas perjudican o ayudan pasado ese punto?
3. Implementa un evaluador heurístico: marca el intento como atascado si se repite la misma acción. ¿Cómo interactúa esto con el Self-Reflector?
4. Ejecuta Reflexion con un Actor adversario que ignore las reflexiones. ¿Cuál es la mínima ingeniería de prompt de reflexión que fuerza al Actor a fijarse en ellas?
5. Lee la Sección 4 del paper de Reflexion sobre AlfWorld. Reproduce conceptualmente la mejora del 130% en la tasa de éxito: ¿cuál es el delta clave frente a ReAct vanilla?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|------------------------|------------------------|
| Reflexion | "Autocorrección" | Shinn et al. 2023 — Actor, Evaluator, Self-Reflector más memoria episódica |
| Refuerzo verbal | "Aprendizaje sin gradientes" | Reflexión en lenguaje natural que se antepone al prompt del siguiente intento |
| Memoria episódica | "Reflexiones por tarea" | Buffer acotado de reflexiones previas para una clase de tarea |
| Evaluador escalar | "Señal binaria de éxito" | Aprobado/fallo o puntuación numérica a partir de la ground truth |
| Evaluador heurístico | "Detector basado en patrones" | Firmas de fallo predefinidas (p. ej., bucle atascado, demasiados pasos) |
| Autoevaluador | "LLM-as-judge sobre la propia traza" | Fallback de menor señal cuando no hay ground truth — combinar con verificación basada en herramientas |
| Memory rot | "Reflexiones obsoletas" | El buffer episódico se llena de entradas obsoletas; se soluciona con compactación/TTL |
| Sleep-time reflection | "Auto-reflexión asíncrona" | Ejecutar el Self-Reflector fuera del hot path para que el agente principal se mantenga rápido |

## Lecturas adicionales

- [Shinn et al., Reflexion: Language Agents with Verbal Reinforcement Learning (arXiv:2303.11366)](https://arxiv.org/abs/2303.11366) — el paper canónico
- [Letta, Sleep-time Compute](https://www.letta.com/blog/sleep-time-compute) — reflexión asíncrona en producción
- [Anthropic, Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) — gestionar el buffer episódico como parte del contexto
- [LangGraph overview](https://docs.langchain.com/oss/python/langgraph/overview) — patrón de nodo de reflexión