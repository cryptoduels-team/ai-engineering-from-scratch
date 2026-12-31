# Uso de herramientas y llamada a funciones

> Toolformer (Schick et al., 2023) inició la anotación auto-supervisada de herramientas. Berkeley Function Calling Leaderboard V4 (Patil et al., 2025) marca el listón de 2026: 40% agéntico, 30% multi-turno, 10% en vivo, 10% no en vivo, 10% alucinación. El turno único está resuelto. La memoria, la toma de decisiones dinámica y las cadenas de herramientas de horizonte largo, no.

**Tipo:** Construir
**Lenguajes:** Python (stdlib)
**Prerrequisitos:** Fase 14 · 01 (Bucle de agente), Fase 13 · 01 (Llamada a funciones en profundidad)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Explicar la señal de entrenamiento auto-supervisada de Toolformer: conservar las anotaciones de herramientas solo cuando la ejecución reduce la pérdida del siguiente token.
- Nombrar las cinco categorías de evaluación de BFCL V4 y qué mide cada una.
- Implementar un registro de herramientas con la stdlib que incluya validación de esquema, coerción de argumentos y aislamiento (sandboxing) de la ejecución.
- Diagnosticar los tres problemas abiertos de 2026: el encadenado de herramientas de horizonte largo, la toma de decisiones dinámica y la memoria.

## El problema

El uso temprano de herramientas preguntaba: ¿puede el modelo predecir una llamada de función correcta? El uso moderno de herramientas pregunta: ¿puede el modelo encadenar herramientas a lo largo de 40 pasos, con memoria, con observabilidad parcial, con recuperación ante fallos de herramientas, sin alucinar herramientas que no existen?

Toolformer estableció la línea base: los modelos pueden aprender cuándo llamar a herramientas con auto-supervisión. BFCL V4 define el objetivo de evaluación de 2026. La brecha entre ambos es el espacio en el que viven los agentes de producción.

## El concepto

### Toolformer (Schick et al., NeurIPS 2023)

Idea: dejar que el modelo anote su propio corpus de preentrenamiento con llamadas a la API candidatas. Para cada candidata, ejecutarla. Conservar la anotación solo si incluir el resultado de la herramienta reduce la pérdida en el siguiente token. Hacer ajuste fino sobre el corpus filtrado.

Herramientas cubiertas: calculadora, sistema de preguntas y respuestas, buscadores, traductor, calendario. La señal de auto-supervisión se refiere puramente a si la herramienta ayuda a predecir texto — sin etiquetas humanas.

Resultado de escala: el uso de herramientas emerge a escala. Los modelos más pequeños salen perdiendo con las anotaciones de herramientas; los más grandes ganan. Por eso los modelos frontera de 2026 traen de serie un uso de herramientas sólido, mientras que la mayoría de los modelos de 7B necesitan un ajuste fino explícito para el uso de herramientas a fin de ser fiables.

### Berkeley Function Calling Leaderboard V4 (Patil et al., ICML 2025)

BFCL es la evaluación de facto de 2026. Composición de V4:

- **Agéntico (40%)** — trayectorias completas de agente: memoria, multi-turno, decisiones dinámicas.
- **Multi-Turno (30%)** — conversaciones interactivas con cadenas de herramientas.
- **En vivo (10%)** — prompts reales enviados por usuarios (distribución más difícil).
- **No en vivo (10%)** — casos de prueba sintéticos.
- **Alucinación (10%)** — detectar cuando no se debería llamar a ninguna herramienta.

V3 introdujo la evaluación basada en estado: tras una secuencia de herramientas, comprobar el estado real de la API (p. ej., «¿se creó el archivo?») en lugar de hacer coincidir el AST de las llamadas de herramientas. V4 añadió las categorías de búsqueda web, memoria y sensibilidad al formato.

Hallazgo clave de 2026: la llamada a funciones de un solo turno está casi resuelta. Los fallos se concentran en la memoria (llevar el contexto a través de los turnos), la toma de decisiones dinámica (elegir herramientas según los resultados previos), las cadenas de horizonte largo (deriva después de 20 o más pasos) y la detección de alucinación (negarse a llamar cuando ninguna herramienta encaja).

### Esquema de herramienta

Cada proveedor tiene un esquema. Difieren en los detalles pero comparten la misma forma:

```
name: string
description: string (what it does, when to use it)
input_schema: JSON Schema (properties, required, types, enums)
```

Anthropic usa `input_schema` directamente. OpenAI usa `function.parameters`. Ambos aceptan JSON Schema. Las descripciones son determinantes — el modelo las lee para elegir la herramienta correcta. Las malas descripciones de herramientas son la causa raíz número 1 de los fallos por elegir la herramienta equivocada.

### Validación de argumentos

No confíes en ninguna llamada de herramienta. Valida:

1. **Coerción de tipos.** El modelo puede devolver la cadena «5» cuando el esquema dice int. Coerciona si es inequívoco; rechaza si no.
2. **Validación de enum.** Si el esquema dice `status in {"open", "closed"}` y el modelo emite `"in_progress"`, rechaza con un error descriptivo.
3. **Campos obligatorios.** Campo obligatorio ausente -> observación de error inmediata de vuelta al modelo, no un crash.
4. **Validación de formato.** Fechas, correos electrónicos, URLs — valida con parsers concretos, no con regex.

Cada fallo de validación debería devolver una observación estructurada para que el modelo pueda reintentar con la forma correcta.

### Llamadas de herramientas en paralelo

Los proveedores modernos permiten llamadas de herramientas en paralelo en un solo turno del asistente. El bucle:

1. El modelo emite 3 llamadas de herramientas con `tool_use_id` distintos.
2. El runtime las ejecuta (en paralelo si son independientes).
3. Cada resultado vuelve en un bloque `tool_result` correlacionado por `tool_use_id`.

Regla de ingeniería: trata los IDs de correlación como críticos. Cámbialos y tendrás un enrutamiento en el que la herramienta equivocada recibe el resultado equivocado.

### Aislamiento (sandboxing)

La ejecución de herramientas es la frontera del sandbox. Consulta la Fase 13 · 26 para más detalle. Versión corta: cada herramienta debe especificar su superficie de lectura/escritura, acceso a red, timeout y límite de memoria. Un `run_shell(cmd)` genérico es una señal de alerta; un `git_status()` específico es más seguro.

```figure
tool-routing
```

## Constrúyelo

`code/main.py` implementa un registro de herramientas con forma de producción:

- Validador del subconjunto de JSON Schema (solo stdlib).
- Alta de herramientas con descripción, esquema de entrada, timeout y ejecutor.
- Coerción de argumentos y validación de enum.
- Despacho paralelo de herramientas con IDs de correlación.
- Observaciones de error como cadenas estructuradas.

Ejecútalo:

```
python3 code/main.py
```

La traza muestra un mini agente que llama a tres herramientas en un solo turno, con una llamada deliberadamente malformada que se rechaza con un error descriptivo sobre el que el modelo puede actuar.

## Úsalo

Cada proveedor tiene su propio esquema de herramientas — Anthropic, OpenAI, Gemini, Bedrock. Usa una capa de traducción (OpenAI Agents SDK, Vercel AI SDK, adaptador de herramientas de LangChain) si necesitas multi-proveedor. BFCL es el benchmark de referencia — ejecútalo contra tu agente antes de lanzar si el uso de herramientas es central para el producto.

## Lánzalo

`outputs/skill-tool-registry.md` genera un catálogo de herramientas, un esquema y un registro para un dominio de tarea dado. Incluye comprobaciones de calidad de las descripciones (¿la descripción de cada herramienta le dice al modelo cuándo usarla?).

## Ejercicios

1. Añade una herramienta «no-op» que permita al modelo negarse explícitamente a usar cualquier otra herramienta. Mide el resultado en una prueba de alucinación tipo BFCL.
2. Implementa la coerción de argumentos para int como cadena y float como cadena. ¿A partir de qué punto la coerción empieza a ocultar errores reales?
3. Añade un timeout por herramienta y un circuit breaker (rechazar la herramienta durante 60 s tras 3 fallos consecutivos). ¿Qué cambia esto en cómo se recupera el modelo?
4. Lee la descripción de BFCL V4. Elige una categoría (p. ej., «multi-turno») y ejecuta 10 prompts de ejemplo a través de tu agente. Informa de la tasa de acierto.
5. Migra el validador de stdlib a Pydantic o Zod. ¿Qué detectaron Pydantic/Zod que el validador de juguete pasó por alto?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|------------------------|------------------------|
| Llamada a funciones | «Uso de herramientas» | Invocación de herramientas con salida estructurada y esquema validado |
| Toolformer | «Anotación auto-supervisada de herramientas» | Schick 2023 — conservar las llamadas a herramientas cuyos resultados reducen la pérdida del siguiente token |
| BFCL | «Berkeley Function Calling Leaderboard» | Benchmark de 2026: 40% agéntico, 30% multi-turno, 10% en vivo, 10% no en vivo, 10% alucinación |
| Esquema de herramienta | «Firma de función para el modelo» | nombre, descripción, JSON Schema de los argumentos |
| tool_use_id | «ID de correlación» | Vincula una llamada de herramienta con su resultado; esencial para el despacho en paralelo |
| Detección de alucinación | «Saber cuándo no llamar» | Categoría de V4: negarse a llamar cuando ninguna herramienta encaja |
| Coerción de argumentos | «Reparación de cadena a entero» | Correcciones puntuales para desajustes de esquema predecibles; rechazar si es ambiguo |
| Aislamiento (sandboxing) | «Frontera de ejecución de herramientas» | Superficie de lectura/escritura por herramienta, red, timeout, límite de memoria |

## Lecturas adicionales

- [Schick et al., Toolformer (arXiv:2302.04761)](https://arxiv.org/abs/2302.04761) — anotación auto-supervisada de herramientas
- [Berkeley Function Calling Leaderboard (V4)](https://gorilla.cs.berkeley.edu/leaderboard.html) — benchmark de evaluación de 2026
- [Anthropic, documentación de uso de herramientas](https://platform.claude.com/docs/en/agent-sdk/overview) — esquema de herramientas de producción en el Claude Agent SDK
- [Documentación de OpenAI Agents SDK](https://openai.github.io/openai-agents-python/) — tipo de herramienta de función y Salvaguardas