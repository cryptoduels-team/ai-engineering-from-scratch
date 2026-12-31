# Benchmarks de evaluación y coordinación

> Cinco benchmarks de 2025-2026 cubren el espacio de evaluación multi-agente. **MultiAgentBench / MARBLE** (ACL 2025, arXiv:2503.01935) evalúa topologías estrella/cadena/árbol/grafos con KPIs de hitos; **el grafo es el mejor para investigación**, la planificación cognitiva añade ~3% de logro de hitos. **COMMA** evalúa coordinación multimodal con información asimétrica; los modelos más avanzados, incluido GPT-4o, luchan por superar una línea base aleatoria. **MedAgentBoard** (arXiv:2505.12371) cubre cuatro categorías de tareas médicas y a menudo encuentra que multi-agente no domina al LLM único. **AgentArch** (arXiv:2509.10769) hace benchmarks de arquitecturas de agentes empresariales que combinan uso de herramientas + memoria + orquestación. **SWE-bench Pro** ([arXiv:2509.16941](https://arxiv.org/abs/2509.16941)) tiene 1865 problemas en 41 repositorios que abarcan aplicaciones de negocio, servicios B2B y herramientas de desarrollo; los modelos de frontera puntúan ~23% en Pro frente a 70%+ en Verified — una prueba de realidad frente a la contaminación. Se reporta que Claude Opus 4.7 (abril de 2026) alcanza **64.3%** en Pro con coordinación explícita de equipos de agentes (aún no hay fuente primaria de Anthropic publicada — trátalo como preliminar); Verdent (andamiaje de agentes) logra **76.1% pass@1** en Verified ([informe técnico de Verdent](https://www.verdent.ai/blog/swe-bench-verified-technical-report)). **AAAI 2026 Bridge Program WMAC** (https://multiagents.org/2026/) es el punto focal de la comunidad en 2026. Esta lección se basa en las métricas de MARBLE, ejecuta un barrido de topologías frente a métricas, y fija la regla de que "aprobar SWE-bench Verified no es evidencia de generalización".

**Tipo:** Aprender
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 16 · 15 (Topología de votación y debate), Fase 16 · 23 (Modos de fallo)
**Tiempo:** ~75 minutos

## Problema

Cuando un artículo afirma "nuestro sistema multi-agente es mejor", la pregunta es: ¿mejor que qué, en qué, medido cómo? La era 2023-2024 de la evaluación multi-agente fue un caos — cada quien elegía sus propias métricas, sus propias líneas base y sus propios conjuntos de tareas. Los benchmarks de 2025-2026 impusieron estructura.

Sin benchmarks compartidos, no puedes comparar dos sistemas multi-agente de forma significativa. Peor aún, sin benchmarks de retención (hold-out), los modelos de frontera pueden contaminarse. SWE-bench Verified quedó parcialmente contaminado en los corpus de entrenamiento hacia mediados de 2025; las puntuaciones de frontera se inflaron; Pro fue diseñado como una prueba de realidad sin contaminación.

Esta lección enumera los cinco benchmarks canónicos de 2026, nombra qué mide cada uno y te enseña a leer las afirmaciones sobre benchmarks con escepticismo.

## Concepto

### MultiAgentBench (MARBLE) — ACL 2025

arXiv:2503.01935. Evalúa cuatro topologías de coordinación (estrella, cadena, árbol, grafo) en tareas de investigación, código y planificación. Los KPIs basados en hitos registran el progreso parcial, no solo el éxito final.

Resultados medidos:

- La topología de **grafo** es la mejor para escenarios de investigación; admite crítica de cualquiera a cualquiera.
- **Cadena** es la mejor para programación con refinamiento paso a paso.
- **Estrella** es la mejor para consolidación rápida de hechos.
- El **impuesto de coordinación** aparece a partir de ~4 agentes en el grafo.
- La **planificación cognitiva** añade ~3% de logro de hitos en todas las topologías.

Úsalo cuando: quieras comparar topologías de coordinación en igualdad de condiciones. El repositorio de MARBLE (https://github.com/ulab-uiuc/MARBLE) proporciona el evaluador.

### COMMA — información asimétrica multimodal

Cubre tareas en las que los agentes tienen modalidades de observación distintas y deben coordinarse sin compartir toda la información. El resultado reportado es incómodo: los modelos de frontera, incluido GPT-4o, luchan por superar una **línea base aleatoria** en la colaboración agente-agente en COMMA. La señal es que las modalidades multi-agente están poco entrenadas y poco evaluadas — los LLM manejan razonablemente la cooperación de modalidad única; la coordinación multimodal colapsa.

Úsalo cuando: tu sistema tenga coordinación multimodal o con información asimétrica. El resultado nulo de COMMA es una advertencia para medir antes de afirmar.

### MedAgentBoard — prueba de estrés de dominio

arXiv:2505.12371. Cuatro categorías de tareas médicas: diagnóstico, planificación de tratamiento, generación de informes y comunicación con pacientes. Compara multi-agente frente a LLM único frente a sistemas convencionales basados en reglas.

Hallazgo: multi-agente NO domina al LLM único en la mayoría de las categorías. La ventaja multi-agente es estrecha — la descomposición de tareas ayuda cuando las subtareas son claramente separables (diagnóstico + tratamiento); perjudica cuando el costo de coordinación supera la ganancia de especialización (generación de informes).

Úsalo cuando: tu dominio tenga líneas base bien definidas de LLM único. Si la lección de MedAgentBoard se generaliza, muchos sistemas multi-agente propuestos están sobreingenierizados.

### AgentArch — arquitecturas empresariales

arXiv:2509.10769. Entornos empresariales con uso de herramientas, memoria y orquestación en capas. El benchmark aísla la contribución de cada capa: ¿cuánto ayuda añadir herramientas? ¿Añadir memoria? ¿Añadir orquestación multi-agente?

Úsalo cuando: estés diseñando un stack de agentes empresarial y necesites justificar cada capa. AgentArch ayuda a evitar comprar funcionalidades cuyo valor no puedes medir.

### SWE-bench Pro — la prueba de realidad

arXiv:2509.16941. 1865 problemas en 41 repositorios que abarcan aplicaciones de negocio, servicios B2B y herramientas de desarrollo. Diseñado para estar **sin contaminación** respecto a fechas de corte de entrenamiento posteriores. Los modelos de frontera puntúan ~23% en Pro frente a 70%+ en Verified. La brecha es la señal de contaminación.

Puntuaciones de abril de 2026:
- Claude Opus 4.7 en Pro: **64.3%** (reportado con coordinación explícita de equipos de agentes; aún no hay fuente primaria de Anthropic publicada — trátalo como preliminar).
- Verdent (andamiaje de agentes) en Verified: **76.1% pass@1** ([informe técnico](https://www.verdent.ai/blog/swe-bench-verified-technical-report)).
- Puntuaciones brutas de modelos de frontera en Pro sin andamiaje de agentes: ~23-35% ([artículo de SWE-bench Pro](https://arxiv.org/abs/2509.16941)).

La conclusión: "superamos SWE-bench Verified" ya no es evidencia de capacidad. Pro es la prueba de control actual. El andamiaje de equipos de agentes produce ganancias medibles en Pro (~30-40 puntos de diferencia), uno de los argumentos empíricos más fuertes a favor de la coordinación multi-agente en 2026.

### AAAI 2026 WMAC

AAAI 2026 Bridge Program — Workshop on Multi-Agent Coordination (https://multiagents.org/2026/). El punto focal de la comunidad en 2026 para la investigación en IA multi-agente. Los artículos aceptados y las actas del taller son el foro canónico para evaluar métodos nuevos; para decisiones de producción, prioriza las afirmaciones aceptadas por WMAC sobre los preprints de arXiv.

### Leer las afirmaciones de benchmarks con escepticismo — la lista de verificación de 2026

Cuando alguien afirma un resultado multi-agente:

1. **¿Qué benchmark, qué split?** SWE-bench Verified frente a Pro importa mucho. Un número reportado en el split equivocado no vale nada.
2. **Verificación de contaminación.** ¿El benchmark se publicó después de la fecha de corte de entrenamiento del modelo? Si no, tómalo con cautela.
3. **Comparación de líneas base.** Frente a línea base de LLM único, frente a aleatorio, frente a trabajo multi-agente previo. No "frente a una versión sin ajustar del mismo sistema".
4. **Significancia estadística.** N ensayos, valor p, intervalo de confianza. Los modelos de frontera tienen alta varianza; una sola ejecución induce a error.
5. **Diversidad de tareas.** ¿Una tarea o muchas? La generalización importa en producción.
6. **Declaración de costos.** Tokens por tarea, tiempo de reloj. Una solución del 90% a 20x de costo es una decisión de negocio, no una afirmación de capacidad.

### Lo que ninguno de los benchmarks mide bien

- **Coordinación de horizonte largo.** Días de interacción en tiempo de reloj. Todos los benchmarks actuales son de horizonte corto.
- **Resiliencia adversarial.** ¿Qué pasa cuando un agente es malicioso o está comprometido?
- **Deriva en despliegue.** Los benchmarks son estáticos; las distribuciones de producción cambian.
- **Rendimiento normalizado por costo.** La mayoría de los benchmarks reportan exactitud bruta, no exactitud por dólar.

Construir tu propio benchmark interno para el eje que realmente te importa suele ser la decisión correcta.

```figure
a5-bench-gap
```

## Constrúyelo

`code/main.py` es una guía paso a paso no interactiva:

- Simula 3 sistemas multi-agente en una tarea de juguete.
- Calcula métricas de hitos al estilo MARBLE para cada uno.
- Ejecuta una verificación de contaminación reteniendo tareas de un conjunto de "entrenamiento".
- Compara explícitamente con una línea base aleatoria.
- Imprime un cuadro de puntuación de afirmaciones sobre benchmarks.

Ejecuta:

```bash
python3 code/main.py
npx tsx code/main.ts
```

Salida esperada: cuadro de puntuación del sistema con exactitud bruta, logro de hitos, costo por tarea, delta frente a la línea base aleatoria y una nota de verificación de contaminación.

## Úsalo

`outputs/skill-benchmark-reader.md` lee cualquier afirmación sobre un benchmark multi-agente y aplica la lista de verificación de escrutinio. Salida: una calificación y advertencias.

## Ponlo en producción

Disciplina de evaluación en producción:

- **Construye un benchmark interno** que refleje tu distribución real de producción. Los benchmarks públicos orientan, pero no sustituyen.
- **Incluye una línea base aleatoria** en cada comparación. Si no puedes superar el azar por un margen amplio en una tarea de coordinación, la tarea puede estar mal planteada.
- **Reporta el costo junto con la exactitud.** Costo de tokens y tiempo de reloj. Los equipos de operaciones necesitan ambos.
- **Reconstruye el benchmark trimestralmente.** La distribución de producción cambia; los benchmarks desactualizados inducen a error.
- **Evita el sobreajuste a benchmarks publicados.** Si tu equipo optimiza específicamente para los números de SWE-bench Pro, tu rendimiento en producción empeorará.

## Ejercicios

1. Ejecuta `code/main.py`. Identifica cuál de los tres sistemas simulados tiene el mejor costo por hito. ¿Coincide con el sistema de mayor exactitud bruta?
2. Lee MultiAgentBench (arXiv:2503.01935). Para tu propio dominio de tareas, decide cuál de las cuatro topologías recomendaría MARBLE. Justifícalo a partir de los resultados del artículo.
3. Lee el artículo de SWE-bench Pro. ¿Qué lo hace específicamente resistente a la contaminación? ¿Podría aplicarse la misma técnica a otros benchmarks que te importen?
4. Lee el hallazgo de COMMA sobre coordinación multimodal. Diseña una tarea simple de coordinación multimodal que podrías añadir a tu benchmark interno. ¿Qué contaría como una señal útil?
5. Aplica la lista de verificación de afirmaciones al resultado principal de un artículo multi-agente reciente. ¿Qué calificación le darías a la afirmación?

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|----------------|------------------------|
| MARBLE | "MultiAgentBench" | ACL 2025; topologías estrella/cadena/árbol/grafos con KPIs de hitos. |
| COMMA | "Benchmark multimodal" | Coordinación multimodal con información asimétrica; los modelos de frontera luchan frente a la línea aleatoria. |
| MedAgentBoard | "Prueba de estrés de dominio" | Cuatro categorías médicas; a menudo encuentra que multi-agente no domina al LLM único. |
| AgentArch | "Benchmark empresarial" | Herramientas + memoria + orquestación en capas. |
| SWE-bench Pro | "Resistente a la contaminación" | 1865 problemas, 41 repositorios; ~23% frente a 70%+ en Verified (la señal de contaminación). |
| Logro de hitos | "Crédito parcial" | Benchmarks que premian el progreso, no solo el éxito final. |
| Contaminación | "Benchmark filtrado al entrenamiento" | Tras su publicación, los benchmarks se cuelan en los corpus de entrenamiento; las puntuaciones se inflan. |
| WMAC | "AAAI 2026 Bridge Program" | Workshop on Multi-Agent Coordination; punto focal de la comunidad. |

## Lecturas adicionales

- [MultiAgentBench / MARBLE](https://arxiv.org/abs/2503.01935) — benchmark de topologías con KPIs de hitos
- [Repositorio de MARBLE](https://github.com/ulab-uiuc/MARBLE) — implementación de referencia
- [MedAgentBoard](https://arxiv.org/abs/2505.12371) — prueba de estrés de dominio; multi-agente a menudo no domina
- [AgentArch](https://arxiv.org/abs/2509.10769) — arquitecturas de agentes empresariales
- [Leaderboards de SWE-bench](https://www.swebench.com/) — puntuaciones Verified y Pro de los modelos de frontera
- [AAAI 2026 WMAC](https://multiagents.org/2026/) — el punto focal de la comunidad en 2026