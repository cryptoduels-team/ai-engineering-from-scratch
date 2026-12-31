# Self-Refine y CRITIC: mejora iterativa de las salidas

> Self-Refine (Madaan et al., 2023) usa un único LLM en tres roles — generar, dar feedback, refinar — en un bucle. Ganancia media: +20 puntos absolutos en 7 tareas. CRITIC (Gou et al., 2023) refuerza el paso de feedback al enrutar la verificación a través de herramientas externas. En 2026 este patrón viene incluido en todos los frameworks como "evaluator-optimizer" (Anthropic) o como un bucle de salvaguardas (OpenAI Agents SDK).

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 01 (Bucle de agente), Fase 14 · 03 (Reflexion)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Enunciar los tres prompts de Self-Refine (generar, feedback, refinar) y explicar por qué el historial es importante para el prompt de refine.
- Explicar la idea clave de CRITIC: los LLM no son fiables en la autoverificación sin anclaje externo.
- Implementar un bucle Self-Refine con la stdlib, con historial y con un verificador externo opcional.
- Mapear este patrón al flujo de trabajo "evaluator-optimizer" de Anthropic y a las salvaguardas de salida del OpenAI Agents SDK.

## El problema

Un agente produce una respuesta casi correcta. Quizá una línea de código tiene un error de sintaxis. Quizá un resumen es demasiado largo. Quizá un plan omite un caso límite. Lo que quieres es: que el agente critique su propia salida y luego la corrija.

Self-Refine demuestra que esto funciona con un solo modelo, sin datos de entrenamiento y sin RL. Pero hay una trampa: los LLM son malos autoverificando hechos difíciles. CRITIC nombra la solución — enrutar el paso de verificación a través de herramientas externas (búsqueda, intérprete de código, calculadora, ejecutor de tests).

Juntos, estos dos artículos definen el comportamiento por defecto en 2026 para la mejora iterativa: generar, verificar (externamente cuando sea posible), refinar, detenerse cuando el verificador pasa.

## El concepto

### Self-Refine (Madaan et al., NeurIPS 2023)

Un LLM, tres roles:

```
generate(task)            -> output_0
feedback(task, output_0)  -> critique_0
refine(task, output_0, critique_0, history) -> output_1
feedback(task, output_1)  -> critique_1
refine(task, output_1, critique_1, history) -> output_2
...
stop when feedback says "no issues" or budget exhausted.
```

Detalle clave: `refine` ve el historial completo — todas las salidas y críticas anteriores — por lo que no repite errores. El artículo hace una ablación de esto: al eliminar el historial, la calidad cae drásticamente.

Cifra principal: +20 de mejora absoluta promediada en 7 tareas (matemáticas, código, acrónimos, diálogo), incluyendo GPT-4. Sin entrenamiento, sin herramientas externas, un solo modelo.

### CRITIC (Gou et al., arXiv:2305.11738, v4 Feb 2024)

La debilidad de Self-Refine: el paso de feedback es un LLM puntuándose a sí mismo. Para afirmaciones fácticas esto no es fiable (una alucinación a menudo parece convincente para el mismo modelo que la produjo). CRITIC reemplaza `feedback(task, output)` con `verify(task, output, tools)`, donde `tools` incluye:

- Un motor de búsqueda para afirmaciones fácticas.
- Un intérprete de código para la corrección del código.
- Una calculadora para la aritmética.
- Verificadores específicos del dominio (tests unitarios, comprobadores de tipos, linters).

El verificador produce una crítica estructurada anclada en los resultados de las herramientas. El refiner se condiciona después sobre esta crítica.

Cifra principal: CRITIC supera a Self-Refine en tareas fácticas porque la crítica está anclada. En tareas sin verificadores externos (escritura creativa, formato), CRITIC se reduce a Self-Refine.

### La condición de parada

Dos formas habituales:

1. **El verificador pasa.** Una prueba externa devuelve éxito. Es la opción preferible cuando está disponible (tests unitarios, comprobador de tipos, aserción de salvaguarda).
2. **No se emite feedback.** El modelo dice "la salida está bien". Más barato pero poco fiable; combinar con un límite máximo de iteraciones.

Por defecto en 2026: combinarlas. "Parar si el verificador pasa O el modelo dice que está bien Y las iteraciones >= 2 O las iteraciones >= max_iterations."

### Evaluator-Optimizer (Anthropic, 2024)

El post de diciembre de 2024 de Anthropic nombra este patrón como uno de los cinco patrones de flujo de trabajo. Dos roles:

- Evaluator: puntúa la salida y produce una crítica.
- Optimizer: revisa la salida a partir de la crítica.

Se itera hasta que el evaluator aprueba. Esto es Self-Refine/CRITIC en el encuadre de Anthropic. El detalle de ingeniería crítico que añade Anthropic: los prompts del evaluator y del optimizer deben ser sustancialmente diferentes para que el modelo no se limite a dar el visto bueno.

### Salvaguardas de salida del OpenAI Agents SDK

El OpenAI Agents SDK incluye este patrón como "output guardrails". Una salvaguarda es un validador que se ejecuta sobre la salida final de un agente. Si la salvaguarda se dispara (lanza `OutputGuardrailTripwireTriggered`), la salida se rechaza y el agente puede reintentar. Las salvaguardas pueden llamar a herramientas (al estilo CRITIC) o ser funciones puras (al estilo Self-Refine).

### Errores típicos en 2026

- **Bucles de visto bueno automático.** El mismo modelo haciendo generación y crítica con el mismo estilo de prompt converge en "por mí está bien". Usa prompts estructuralmente diferentes, o un modelo más pequeño y barato para la crítica.
- **Sobre-refinamiento.** Cada pasada de refine añade latencia y tokens. Asigna un presupuesto de 1-3 pasadas; después de eso, escala a revisión humana.
- **CRITIC en tareas triviales.** Si no hay verificador externo, CRITIC degenera en Self-Refine; no pagues la latencia por un verificador de utilidad nula.

```figure
self-refine
```

## Constrúyelo

`code/main.py` implementa Self-Refine y CRITIC en una tarea de juguete: producir una lista corta de puntos a partir de un tema. El verificador comprueba el formato (3 puntos, cada uno de menos de 60 caracteres). CRITIC añade un "verificador de hechos" externo que penaliza alucinaciones conocidas.

Componentes:

- `generate` — productor con guion predefinido.
- `feedback` — autocritica al estilo LLM.
- `verify_external` — verificador anclado al estilo CRITIC.
- `refine` — reescribe la salida dado el historial.
- Condición de parada — el verificador pasa o 4 iteraciones como máximo.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

Compara las ejecuciones con Self-Refine y con CRITIC. CRITIC detecta un error fáctico que Self-Refine pasó por alto, porque el verificador externo tiene un anclaje del que carece la autocritica.

## Úsalo

El evaluator-optimizer de Anthropic es este patrón en un lenguaje amigable para Claude. Las salvaguardas de salida del OpenAI Agents SDK tienen forma de CRITIC (las salvaguardas pueden llamar a herramientas). LangGraph incluye un nodo de reflexión que se lee como Self-Refine. Gemini 2.5 Computer Use de Google añade un evaluador de seguridad por paso que es una variante de CRITIC: cada acción se verifica antes de confirmarse.

## Ponlo en producción

`outputs/skill-refine-loop.md` configura un bucle evaluator-optimizer según la forma de la tarea, la disponibilidad de verificador y el presupuesto de iteraciones. Emite prompts para el generador, el evaluator/verificador y el optimizer, además de una política de parada.

## Ejercicios

1. Ejecuta el ejemplo de juguete con max_iterations=1. ¿Sigue siendo útil CRITIC?
2. Reemplaza el verificador externo por uno ruidoso (30% de falsos positivos aleatorios). ¿Qué hace el bucle? Esa es la realidad de 2026 para la mayoría de los stacks de salvaguardas.
3. Implementa una variante de "generador y crítico en modelos distintos": un modelo grande genera, uno pequeño critica. ¿Supera a la variante de un solo modelo?
4. Lee la Sección 3 de CRITIC (arXiv:2305.11738 v4). Nombra las tres categorías de herramientas de verificación y da un ejemplo de cada una.
5. Mapea el `output_guardrails` del OpenAI Agents SDK al rol de verificador de CRITIC. ¿Qué hace mal el SDK y qué hace bien?

## Términos clave

| Término | Lo que dice la gente | Lo que significa realmente |
|------|----------------|------------------------|
| Self-Refine | "LLM que se corrige a sí mismo" | Bucle generar -> feedback -> refine en un solo modelo, con historial |
| CRITIC | "Verificación anclada en herramientas" | Reemplazar el feedback por un verificador externo (búsqueda, código, cálculo, tests) |
| Evaluator-Optimizer | "Patrón de flujo de trabajo de Anthropic" | Dos roles — el evaluator puntúa, el optimizer revisa — iterados hasta la convergencia |
| Output salvaguarda | "Comprobación a posteriori" | Validador del OpenAI Agents SDK que se ejecuta después de que un agente produce su salida |
| Paso de verificación | "Fase de crítica" | La decisión que lo sostiene todo: anclada o autoevaluada |
| Historial de refine | "Lo que el modelo ya probó" | Salidas anteriores + críticas anteuestas al prompt de refine; si se elimina, la calidad se derrumba |
| Bucle de visto bueno automático | "Fallo de autoacuerdo" | La crítica con el mismo prompt devuelve "me parece bien"; se corrige con prompts estructuralmente diferentes |
| Condición de parada | "Test de convergencia" | El verificador pasa O no hay feedback Y tope de iteraciones; nunca una sola condición |

## Lecturas adicionales

- [Madaan et al., Self-Refine (arXiv:2303.17651)](https://arxiv.org/abs/2303.17651) — el artículo canónico
- [Gou et al., CRITIC (arXiv:2305.11738)](https://arxiv.org/abs/2305.11738) — verificación anclada en herramientas
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents) — patrón de flujo de trabajo evaluator-optimizer
- [Documentación del OpenAI Agents SDK](https://openai.github.io/openai-agents-python/) — salvaguardas de salida como verificadores con forma de CRITIC