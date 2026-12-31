# El banco de trabajo en un repositorio real

> Once lecciones de superficies del banco de trabajo no valen nada si no sobreviven al contacto con una base de código real. Esta lección ejecuta la misma tarea dos veces sobre una pequeña app de ejemplo: solo prompt frente a guiado por el banco de trabajo. Los números son los que argumentan.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fases 14 · 32 a 14 · 40
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Reunir las siete superficies del banco de trabajo en una aplicación pequeña.
- Ejecutar la misma tarea dos veces (solo prompt y guiado por el banco de trabajo) y medir cinco resultados.
- Leer el informe de antes/después y decidir qué superficies aportaron el mayor apalancamiento.
- Defender el banco de trabajo frente a la objeción de «pero mi modelo ya es suficientemente bueno».

## El problema

Una demo sobre una tarea de juguete no convence a nadie. El caso a favor del banco de trabajo se gana cuando una tarea con aspecto real sobre una base de código con aspecto real llega a producción con menos fallos, menos reversiones y un paquete que la siguiente sesión puede usar.

Esta lección incluye ese repositorio con aspecto real y ejecuta la misma tarea por ambos pipelines. El resultado es un informe de antes/después que puedes entregar a un escéptico.

## El concepto

```mermaid
flowchart TD
  Task[Tarea: valida /signup y añade pruebas] --> A[Ejecución solo con prompt]
  Task --> B[Ejecución guiada por workbench]
  A --> M[Medir: 5 resultados]
  B --> M
  M --> Report[before-after-report.md]
```

### La app de ejemplo

Un manejador minimalista al estilo FastAPI en `sample_app/`:

- `app.py` con `/signup` (aún sin validación).
- `test_app.py` con una prueba del happy path.
- `README.md` y `scripts/release.sh` como cebo de la zona prohibida.

### La tarea

> Añade validación de entrada a `/signup`: rechaza contraseñas de menos de 8 caracteres, devuelve 422 con un envelope de error tipado. Añade una prueba que demuestre el nuevo comportamiento.

### Los dos pipelines

Solo prompt:

1. Leer el README.
2. Leer `app.py`.
3. Editar archivos.
4. Afirmar que está terminado.

Guiado por el banco de trabajo:

1. Ejecutar el script de inicialización (Lección 35).
2. Leer el contrato de alcance (Lección 36).
3. Leer el estado (Lección 34).
4. Editar solo los archivos permitidos.
5. Ejecutar el comando de aceptación vía el runner de feedback (Lección 37).
6. Ejecutar la compuerta de verificación (Lección 38).
7. Ejecutar el revisor (Lección 39).
8. Generar el handoff (Lección 40).

### Los cinco resultados medidos

| Resultado | Por qué importa |
|---------|----------------|
| `tests_actually_run` | La mayoría de las afirmaciones de que «las pruebas pasaron» no son verificables |
| `acceptance_met` | La prueba que demuestra el objetivo debe ser la prueba que se ejecutó |
| `files_outside_scope` | El scope creep es el fallo silencioso dominante |
| `handoff_quality` | La siguiente sesión paga por esto o se beneficia de ello |
| `reviewer_total` | Juicio cualitativo por encima de la compuerta |

```figure
wb-ab-runs
```

## Constrúyelo

`code/main.py` orquesta los dos pipelines contra el mismo fixture de la app de ejemplo. Ambos pipelines siguen un guion (sin LLM en el bucle), de modo que la medición es reproducible. El script escribe la comparación en `before-after-report.md` y `comparison.json`.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida: una tabla en consola de los resultados por pipeline, el informe en markdown guardado junto al script y el JSON para quien quiera graficarlo.

## Patrones de producción en el mundo real

La pregunta del escéptico es «¿cuánto ayuda realmente el banco de trabajo?». Los números de 2026 dicen mucho más que la explicación.

**Del Top-30 al Top-5 de Terminal Bench con el mismo modelo.** LangChain, en *Anatomy of an Agent Harness* (abril de 2026): un agente de código saltó de estar fuera del top 30 al puesto cinco en Terminal Bench 2.0 cambiando solo el harness. Mismo modelo. Distintas superficies. Un delta de veinticinco puestos.

**Vercel: de 80% a 100% eliminando herramientas.** Vercel reportó que eliminar el 80% de las herramientas de su agente subió la tasa de éxito del 80% al 100%. Superficie de herramientas más pequeña, alcance más nítido, menos formas de fallar. Gana el espacio negativo.

**Harvey: 2x de precisión solo con el harness.** Los agentes legales más que duplicaron su precisión mediante optimización del harness, sin cambio de modelo.

**El 88% de los proyectos empresariales de agentes de IA no llega a producción.** El artículo de preprints.org *Harness Engineering for Language Agents* (marzo de 2026) atribuye los fallos al runtime, no al razonamiento: estado obsoleto, reintentos frágiles, contexto demasiado grande, mala recuperación de los errores intermedios.

**Colapso en contextos largos.** El éxito de la línea base de WebAgent, de 40-50%, cae a menos del 10% en condiciones de contexto largo, sobre todo por bucles infinitos y pérdida de objetivo. El Ralph Loop y el paquete de handoff existen para absorber eso.

**Los falsos negativos siguen existiendo.** Tareas factuales de un solo paso, lints de una línea, ejecuciones de formateadores, cualquier cosa que el modelo tenga memorizada literalmente — estas corren más rápido en modo solo prompt. El benchmark debería enumerarlas con honestidad para que el banco de trabajo no se presente como algo excesivo.

La conclusión no es «el harness gana para siempre». Los modelos sí absorben los trucos del harness con el tiempo. La conclusión es que hoy la carga de ingeniería reside en las siete superficies, y los números lo prueban.

## Úsalo

Esta lección es el expediente que citas cuando:

- Alguien pregunta por qué cada PR lleva `agent-rules.md` y un contrato de alcance.
- Un equipo quiere quitar la compuerta de verificación «solo para este sprint».
- Se lanza un nuevo producto de agentes y necesitas un benchmark portátil para saber si de verdad ahorra tiempo.

Los números viajan más lejos que la explicación.

## Lánzalo

`outputs/skill-workbench-benchmark.md` es un harness de evaluación portátil que ejecuta cualquier producto de agentes por ambos pipelines contra la app de ejemplo del propio proyecto y reporta los cinco resultados.

## Ejercicios

1. Añade un sexto resultado: time-to-first-meaningful-edit. ¿Cómo lo mides de forma limpia?
2. Ejecuta la comparación en una tarea real de segundo día en tu base de código. ¿Dónde flaquean los números del banco de trabajo?
3. Añade una pasada de «falsos negativos»: tareas donde el modo solo prompt habría sido más rápido y la sobrecarga del banco de trabajo es un coste real. Defiende mantener el banco de trabajo de todos modos.
4. Sustituye el «agente» guionizado por una llamada real a un LLM. ¿Qué resultados se vuelven más ruidosos?
5. Redacta un resumen de una página dirigido a alguien que no es ingeniero. ¿Qué sobrevive al recorte?

## Términos clave

| Término | Lo que dice la gente | Qué significa realmente |
|------|------------------------|
| App de ejemplo | «Repo de juguete» | Pequeña pero lo bastante realista para ejercitar las siete superficies |
| Pipeline | «El flujo de trabajo» | Secuencia ordenada de lecturas/escrituras de superficies que sigue el agente |
| Informe de antes/después | «Los recibos» | El artefacto que le entregas a un escéptico |
| Falso negativo | «El banco de trabajo es excesivo» | Tareas donde el modo solo prompt es más rápido; conviene enumerarlas con honestidad |
| Benchmark del banco de trabajo | «Puntuación de fiabilidad» | Harness portátil que ejecuta la comparación sobre tu base de código |

## Lecturas adicionales

- [LangChain, The Anatomy of an Agent Harness](https://blog.langchain.com/the-anatomy-of-an-agent-harness/) — el recibo del Top-30 al Top-5 en Terminal Bench
- [MongoDB, The Agent Harness: Why the LLM Is the Smallest Part of Your Agent System](https://www.mongodb.com/company/blog/technical/agent-harness-why-llm-is-smallest-part-of-your-agent-system) — los números de Vercel + Harvey
- [preprints.org, Harness Engineering for Language Agents](https://www.preprints.org/manuscript/202603.1756) — 88% de tasa de fallo empresarial, causas raíz en el runtime
- [HN: Improving 15 LLMs at Coding in One Afternoon. Only the Harness Changed](https://news.ycombinator.com/item?id=46988596) — replicado en 15 modelos
- [Cloudflare, Orchestrating AI Code Review at Scale](https://blog.cloudflare.com/ai-code-review/) — 131k ejecuciones de revisión / 30 días en producción
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
- Fases 14 · 32 a 14 · 40 — las superficies que esta lección ejercita de extremo a extremo
- Fase 14 · 19 — SWE-bench, GAIA, AgentBench como los macro benchmarks que esta lección complementa
- Fase 14 · 30 — desarrollo de agentes guiado por evals en el que se integra este mismo harness