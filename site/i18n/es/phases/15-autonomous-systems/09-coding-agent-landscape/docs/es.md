# El panorama de los agentes de código autónomos (2026)

> SWE-bench Verified pasó del 4% al 80.9% en menos de tres años. El mismo Claude Sonnet 4.5 obtuvo un 43.2% en SWE-agent v1 y un 59.8% en Cline autónomo — el andamiaje alrededor del modelo importa ahora tanto como el modelo mismo. OpenHands (antes OpenDevin) es la plataforma con licencia MIT más activa y su bucle CodeAct ejecuta acciones en Python directamente en un sandbox en lugar de llamadas a herramientas JSON. Las cifras destacadas ocultan un problema metodológico: 161 de las 500 tareas de SWE-bench Verified requieren solo un cambio de 1–2 líneas, y SWE-bench Pro (tareas de 10+ líneas) se sitúa en 23–59% para los mismos modelos frontera.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, comparación CodeAct vs llamadas a herramientas JSON)
**Prerrequisitos:** Fase 14 · 07 (Uso de herramientas), Fase 15 · 01 (Agentes de horizonte largo)
**Tiempo:** ~45 minutos

## El problema

«¿Cuál es el mejor agente de código?» es la pregunta equivocada. La pregunta correcta es: sobre una distribución de tareas que coincida con mi trabajo, con el andamiaje que ejecutaré en producción, ¿qué fiabilidad de extremo a extremo obtengo?

Entre 2022 y 2026 el campo aprendió que el andamiaje —la capa de recuperación, el planificador, el sandbox, el bucle de edición-verificación, el formato de retroalimentación— es estructural. Claude Sonnet 4.5 sobre SWE-agent v1 obtuvo un 43.2% en SWE-bench Verified; el mismo modelo dentro del andamiaje autónomo de Cline obtuvo un 59.8%. 16.6 puntos absolutos de diferencia, con los mismos pesos. El modelo base es un componente; el bucle es el producto.

El problema complementario es que la saturación de los benchmarks oculta regresiones. SWE-bench Verified está cerca de saturarse, y la cola de tareas fáciles (161 de 500 tareas que requieren ≤2 líneas) infla las puntuaciones máximas. La calidad en el mundo real se mide mejor en distribuciones como SWE-bench Pro (cambios de 10+ líneas), donde los mismos líderes siguen en 23–59%.

## El concepto

### SWE-bench, en un párrafo

SWE-bench (Jimenez et al.) toma issues reales de GitHub con parches de referencia y pide a un agente producir un parche que haga pasar la suite de pruebas. SWE-bench Verified (OpenAI, 2024) es un subconjunto curado por humanos de 500 tareas con las tareas ambiguas y rotas eliminadas. SWE-bench Pro es el sucesor más difícil —tareas que requieren cambios de 10+ líneas—, donde los agentes frontera actuales se sitúan en 23–59%.

### Lo que realmente muestra la curva 2022 → 2026

- **2022**: modelos de investigación en torno al ~4% en SWE-bench crudo.
- **2024**: GPT-4 + andamiaje estilo Devin en torno al ~14%; SWE-agent en ~12%.
- **2025**: Claude 3.5/3.7 Sonnet dentro de Aider y de SWE-agent alcanzan el rango de 40–55%.
- **2026**: Claude Sonnet 4.5 y competidores frontera en 70–80%+ en SWE-bench Verified. El leaderboard de Epoch AI hace seguimiento en tiempo real.

La pendiente provino de tres fuentes que se acumulan: mejores modelos base, mejor andamiaje (CodeAct, reflexión, bucles verificadores) y mejores benchmarks (Verified eliminando el ruido).

### CodeAct vs llamadas a herramientas JSON

OpenHands (All-Hands-AI, arXiv:2407.16741, antes OpenDevin) hizo una apuesta arquitectónica concreta: en lugar de que el modelo emita llamadas a herramientas JSON que un host decodifica y ejecuta, el modelo emite código Python y un kernel estilo Jupyter lo ejecuta en un sandbox. El agente puede iterar sobre archivos, encadenar herramientas y capturar sus propias excepciones dentro de una sola acción.

La contrapartida:

- **Llamadas a herramientas JSON**: cada acción es un turno; fácil de auditar; composicionalidad limitada; seguro por defecto porque cada llamada pasa por un validador explícito.
- **CodeAct**: una acción puede ser un programa completo; composicional; requiere un sandbox reforzado (OpenHands usa aislamiento con Docker); los modos de fallo incluyen cualquier cosa que el runtime del sandbox permita.

Ambas arquitecturas están en producción. CodeAct es dominante en plataformas abiertas (OpenHands, smolagents). Las llamadas a herramientas JSON siguen siendo dominantes en servicios administrados (Anthropic Managed Agents, OpenAI Assistants), donde el proveedor controla el ejecutor.

### Andamiajes en el panorama de 2026

| Andamiaje | Licencia | Modelo de ejecución | Propiedad destacable |
|---|---|---|---|
| OpenHands (OpenDevin) | MIT | CodeAct en Docker | Plataforma abierta más activa; event-stream reproducible |
| SWE-agent | MIT | Agent-Computer Interface (ACI) | Primer andamiaje SWE-bench de extremo a extremo |
| Aider | Apache-2 | edición vía diff en repositorio local | Andamiaje mínimo, fuerte estabilidad frente a regresiones |
| Cline | Apache-2 | agente de VS Code con política de herramientas | Andamiaje abierto con mayor puntuación sobre Sonnet 4.5 |
| Devin (Cognition) | Propietaria | VM administrada + planificador | Primera categoría de producto de «ingeniero de software IA» |
| Claude Code | Propietaria | Modos de permisos + rutinas | La Lección 10 cubre el bucle del agente en detalle |

### Por qué el andamiaje domina

Una ejecución de programación es una trayectoria de horizonte largo (Lección 1). La fiabilidad se acumula a lo largo de los pasos. Tres lugares donde el andamiaje gana puntos:

1. **Recuperación**: encontrar los archivos correctos que leer es el cuello de botella silencioso. El ACI de SWE-agent, el índice de archivos de OpenHands y el repo-map de Aider atacan todos esto.
2. **Bucle verificador**: ejecutar pruebas, leer stack traces y reintentar supone un delta de más de 10 puntos en SWE-bench.
3. **Contención de fallos**: un sandbox que revierte ante un error evita que el daño se acumule. El mismo modelo con y sin bucle verificador parece dos productos distintos.

### Saturación del benchmark y la distribución real

Los autores de OpenHands y Epoch AI señalan ambos que SWE-bench Verified tiene una cola fácil: 161 de 500 tareas necesitan solo cambios de 1–2 líneas. Las puntuaciones altas se explican en parte por esta cola. SWE-bench Pro se restringe a cambios de 10+ líneas y devuelve puntuaciones en el rango 23–59% incluso para sistemas frontera. Tu distribución de producción casi con seguridad está más cerca de Pro que de Verified.

Implicación al elegir un agente: ejecuta un subconjunto tipo Pro sobre tu propio backlog de bugs. La puntuación que importa es la de las tareas representativas de lo que pones en producción.

```figure
a5-scaffold-delta
```

## Úsalo

`code/main.py` compara dos andamiajes de agente de juguete sobre una distribución fija de mini-tareas:

1. Un andamiaje de **llamada a herramientas JSON** que toma una acción por turno.
2. Un andamiaje **CodeAct** que puede emitir un pequeño fragmento de Python por acción.

Ambos usan un «modelo» de stub (reglas deterministas), de modo que la comparación aísla el andamiaje de la calidad del modelo. La salida muestra que el andamiaje CodeAct resuelve más tareas en menos turnos, a costa de un mayor radio de impacto por acción.

## Llévalo a producción

`outputs/skill-scaffold-audit.md` te ayuda a auditar un andamiaje propuesto de agente de código antes de adoptarlo: calidad de la recuperación, presencia de verificador, aislamiento del sandbox y ajuste entre benchmark y distribución.

## Ejercicios

1. Ejecuta `code/main.py`. ¿Cuántos turnos toma cada andamiaje en el mismo conjunto de tareas? ¿Cuál es el radio de impacto por acción de cada uno?

2. Lee el paper de OpenHands (arXiv:2407.16741). El paper sostiene que CodeAct supera a las llamadas a herramientas JSON en tareas complejas. Identifica un modo de fallo que el paper reconozca y escribe una frase sobre cuándo ese modo dominaría en producción.

3. Elige una tarea de tu backlog de bugs que requiera más de 10 líneas de cambio en dos archivos. Estima la probabilidad de éxito de extremo a extremo para un modelo frontera bajo (a) llamadas a herramientas JSON y (b) CodeAct. Justifica la brecha.

4. SWE-bench Verified tiene 161 tareas de un solo archivo de 1–2 líneas. Construye una puntuación que las excluya. ¿Cómo se reordena el leaderboard?

5. Lee «Introducing SWE-bench Verified» (OpenAI). Explica la metodología específica usada para eliminar las tareas ambiguas, y nombra una categoría que la curación dejaría fuera.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|---|---|---|
| SWE-bench | «Benchmark de código» | Issues reales de GitHub con parches de referencia y suites de pruebas |
| SWE-bench Verified | «Subconjunto limpiado» | 500 tareas curadas por humanos, con la cola fácil presente |
| SWE-bench Pro | «Subconjunto más difícil» | Cambios de 10+ líneas; los frontera se sitúan en 23–59% |
| CodeAct | «Código como acción» | El agente emite Python; un kernel estilo Jupyter lo ejecuta en un sandbox |
| Llamada a herramienta JSON | «Function calling» | Cada acción es un payload JSON estructurado validado antes de la ejecución |
| Andamiaje | «Framework de agente» | Recuperación + planificador + ejecutor + bucle verificador alrededor del modelo base |
| ACI (Agent-Computer Interface) | «El formato de SWE-agent» | Conjunto de comandos diseñado para la ergonomía de los LLM, no de las shells humanas |
| Bucle verificador | «Probar y reintentar» | Ejecutar pruebas, leer la salida, revisar el parche; la mayor ganancia de fiabilidad no atribuible al modelo |

## Lecturas adicionales

- [Jimenez et al. — SWE-bench](https://www.swebench.com/) — el benchmark original y su metodología.
- [OpenAI — Introducing SWE-bench Verified](https://openai.com/index/introducing-swe-bench-verified/) — cómo se construyó el subconjunto curado.
- [Wang et al. — OpenHands: An Open Platform for AI Software Developers](https://arxiv.org/abs/2407.16741) — arquitectura CodeAct y diseño del event-stream.
- [Epoch AI — SWE-bench leaderboard](https://epoch.ai/benchmarks) — puntuaciones con seguimiento en tiempo real.
- [Anthropic — Measuring agent autonomy](https://www.anthropic.com/research/measuring-agent-autonomy) — marco sobre la fiabilidad de agentes de código de horizonte largo.