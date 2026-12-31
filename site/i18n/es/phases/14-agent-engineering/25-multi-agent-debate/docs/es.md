# Debate y colaboración multiagente

> Du et al. (ICML 2024, "Society of Minds") ejecutan N instancias del modelo que proponen respuestas de forma independiente y luego se critican entre sí iterativamente durante R rondas hasta converger. Mejora la factualidad, el seguimiento de reglas y el razonamiento. La topología dispersa supera a la malla completa en costo de tokens.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 12 (Patrones de flujo de trabajo), Fase 14 · 05 (Self-Refine y CRITIC)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Explicar el protocolo de debate: N proponentes, R rondas, convergencia en una respuesta compartida.
- Describir por qué el debate mejora la factualidad, el seguimiento de reglas y el razonamiento.
- Explicar la topología dispersa: no todo debatedor necesita ver a todos los demás.
- Implementar un debate con la stdlib sobre un LLM simulado con variantes de malla completa y dispersa; medir costo de tokens vs precisión.

## El problema

Self-Refine (Lección 05) es un solo modelo que se critica a sí mismo — riesgo de pensamiento grupal. CRITIC (Lección 05) fundamenta la crítica en herramientas externas — no siempre disponibles. El debate introduce un tercer modo: múltiples instancias, crítica cruzada, convergencia por desacuerdo.

## El concepto

### Society of Minds (Du et al., ICML 2024)

- N instancias del modelo proponen respuestas de forma independiente a la misma pregunta.
- Durante R rondas, cada modelo lee las propuestas de los demás y las critica.
- Los modelos actualizan sus respuestas a partir de las críticas.
- Tras R rondas, se devuelve la respuesta convergente.

Los experimentos originales usaron N=3, R=2 por costo. La precisión mejora con más agentes y más rondas en problemas difíciles (MMLU, GSM8K, Chess Move Validity, generación de biografías).

Las combinaciones entre modelos superan a los debates de un solo modelo: ChatGPT + Bard juntos > cualquiera por separado.

### Topología dispersa

"Improving Multi-Agent Debate with Sparse Communication Topology" (arXiv:2406.11776, 2024-2025) mostró que el debate en malla completa no siempre es óptimo. Las topologías dispersas (en estrella, en anillo, hub-and-spoke) pueden igualar la precisión con menor costo de tokens. Cada debatedor ve solo a un subconjunto de sus pares.

Implicaciones:

- Malla completa N=5, R=3 = 5 × 3 = 15 propuestas, cada una lee 4 pares = 60 operaciones de crítica.
- Estrella N=5, R=3 (un hub + 4 radios) = 15 propuestas, los radios leen solo al hub = 12 operaciones de crítica.

### Cuándo ayuda el debate

- **Factualidad.** N propuestas independientes; la verificación cruzada reduce las alucinaciones.
- **Seguimiento de reglas.** Validez de movimientos de ajedrez — un modelo pasa por alto una regla, otros la detectan.
- **Razonamiento abierto.** Múltiples encuadres convergen hacia la respuesta correcta.

### Cuándo perjudica el debate

- **UX sensible a la latencia.** N × R rondas en serie es una latencia que quizá no puedas permitirte.
- **Escala sensible al costo.** N × R tokens por pregunta.
- **Búsquedas factuales simples.** Una búsqueda cuesta menos que cinco debates.

### Instanciaciones prácticas en 2026

- **Anthropic orchestrator-workers** (Lección 12) — una variante del debate con un paso de síntesis.
- **LangGraph supervisor** (Lección 13) — un enrutador central + agentes especialistas pueden implementar el debate como un nodo.
- **OpenAI Agents SDK** (Lección 16) — los agentes hacen handoff entre sí para crítica iterativa.
- **Evaluaciones multiagente** — combinar debate + evaluator-optimizer para obtener señal de evaluación.

### Dónde falla este patrón

- **Colapso de convergencia.** Todos los agentes convergen en la primera respuesta incorrecta. Mitigar con rondas de desacuerdo obligatorias.
- **Fallo del hub.** En una topología en estrella, un hub defectuoso corrompe a todos. Rotar o usar varios hubs.
- **Homogeneización de prompts.** Todos los agentes usan el mismo prompt; producen las mismas respuestas. Usar prompts y/o modelos diversos.

```figure
debate-converge
```

## Constrúyelo

`code/main.py` implementa un debate con la stdlib:

- clase `Debater` (LLM simulado con deriva de opinión por debatedor).
- ejecutores `FullMeshDebate` y `SparseDebate`.
- Tres preguntas: una factual, una basada en reglas, una de razonamiento.
- Métricas: respuesta convergente, rondas hasta la convergencia, total de operaciones de crítica.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida: precisión y costo por protocolo; la topología dispersa iguala a la malla completa en 2/3 preguntas con menor costo.

## Úsalo

- **Anthropic orchestrator-workers** para debates simples de 2-3 workers.
- **LangGraph** para debate multi-ronda con estado y checkpointing.
- **Personalizado** para investigación o garantías de corrección especializadas.

## Envíalo

`outputs/skill-debate.md` genera el esqueleto de un debate multiagente con topología configurable, N, R y una regla de convergencia.

## Ejercicios

1. Implementa una regla de "desacuerdo forzado": en la ronda 1, cada debatedor debe producir una propuesta distinta. Mide el efecto sobre la velocidad de convergencia.
2. Añade una agregación ponderada por confianza: los debatedores devuelven (respuesta, confianza); el agregador pondera por la confianza. ¿Ayuda?
3. Sustituye un "agente" por otro LLM simulado con opiniones distintas. ¿Mejora la heterogeneidad la precisión?
4. Mide el costo de tokens de la malla completa vs la dispersa en tus 3 preguntas. Grafica costo vs precisión.
5. Lee el paper de Society of Minds. Lleva tu implementación de juguete a N=5, R=3. ¿Qué se rompe? ¿Qué mejora?

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|--------|----------------------|----------------------------|
| Debate | "Crítica multiagente" | N proponentes, R rondas de crítica cruzada, convergen |
| Malla completa | "Todos leen a todos" | Cada debatedor lee a cada par en cada ronda |
| Topología dispersa | "Vista limitada de los pares" | Los debatedores leen solo a un subconjunto de pares |
| Hub-and-spoke | "Topología en estrella" | Un debatedor central, N-1 radios leen solo al hub |
| Convergencia | "Acuerdo" | Los debatedores convergen en una respuesta compartida |
| Society of Minds | "Paper de debate de Du et al." | Método de debate multiagente de ICML 2024 |

## Lecturas adicionales

- [Du et al., Improving Factuality and Reasoning in Language Models through Multiagent Debate (arXiv:2305.14325)](https://arxiv.org/abs/2305.14325) — el paper canónico de debate multiagente
- [Sparse Communication Topology (arXiv:2406.11776)](https://arxiv.org/abs/2406.11776) — resultados de topología dispersa
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents) — orchestrator-workers como variante del debate
- [Madaan et al., Self-Refine (arXiv:2303.17651)](https://arxiv.org/abs/2303.17651) — el contrapunto de autocrítica de un solo modelo