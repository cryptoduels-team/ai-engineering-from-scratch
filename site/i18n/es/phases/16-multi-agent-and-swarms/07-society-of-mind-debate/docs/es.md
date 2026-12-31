# Society of Mind y Debate Multi-Agente

> La premisa de Minsky de 1986 — que la inteligencia es una sociedad de especialistas — se redescubre cada década. En 2023 Du et al. la convirtieron en un algoritmo concreto: múltiples instancias de LLM proponen respuestas, leen las respuestas de las demás, critican y actualizan. A lo largo de N rondas convergen hacia un consenso que supera a zero-shot CoT y a la reflexión en seis tareas de razonamiento y factualidad. Dos hallazgos importan: tanto **múltiples agentes** como **múltiples rondas** contribuyen de forma independiente. La sociedad supera al monólogo de un solo agente; el intercambio multi-ronda supera a la votación de una sola vez.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 16 · 04 (Modelo Primitivo)
**Tiempo:** ~60 minutos

## Problema

La self-consistency — muestrear un modelo muchas veces y tomar la respuesta por mayoría — es la mejora de razonamiento más barata que puedes añadir. Funciona, pero se satura rápido. Puedes duplicar tus muestras y no ver otro salto significativo.

El debate rompe la saturación. En lugar de N muestras independientes de un modelo, N agentes leen el razonamiento de los demás y revisan. La correlación entre muestras baja (dejan de ser i.i.d.) y el punto de convergencia a menudo es correcto donde la votación i.i.d. estaba confiadamente equivocada.

## Concepto

### El algoritmo de Du et al. 2023

De arXiv:2305.14325 (ICML 2024):

1. Cada uno de los N agentes produce una respuesta inicial a la pregunta.
2. Para la ronda r = 2..R: se muestra a cada agente las respuestas de la ronda r-1 de los otros agentes y se le pide: 'considerando estas, da tu respuesta actualizada.'
3. Tras R rondas, se hace una votación por mayoría de las respuestas finales.

El artículo evalúa en MMLU, GSM8K, biografías, MATH y benchmarks de factualidad. El debate supera de manera consistente a CoT y a Self-Reflection.

### Dos palancas independientes

Ablaciones del mismo artículo:

- **Solo el número de agentes** (1 ronda, voto mayoritario de N) supera al agente único en la mayoría de las tareas, pero se estanca.
- **Solo el número de rondas** (1 agente que ve su propio razonamiento previo) apenas ayuda — la debilidad conocida de la reflexión.
- **Ambos juntos** produce los grandes saltos. El intercambio multi-ronda entre múltiples agentes genera la ganancia.

### Por qué funciona

Dos mecanismos:

1. **Exposición al desacuerdo.** Cuando un agente ve la cadena de razonamiento de otro agente con una conclusión distinta, tiene que justificarla o actualizarse. En cualquier caso, el contexto de la ronda r+1 es más rico que el de la ronda r.
2. **Reducción del error correlacionado.** En self-consistency, todas las muestras provienen del mismo modelo, así que los errores se correlacionan — promedias hacia una respuesta confiadamente equivocada. Modelos diferentes o semillas diferentes descorrelacionan. Las *perspectivas debatidas* distintas descorrelacionan aún más.

### Debate heterogéneo

A-HMAD y trabajos derivados relacionados usan *modelos base diferentes* para agentes diferentes. Que debatan Llama + Claude + GPT reduce el colapso por monocultivo (Lección 26) porque los errores correlacionados de una familia de modelos no se comparten con los demás.

Desventaja: un modelo débil que participa en un debate puede arrastrar el consenso hacia su respuesta equivocada (véase 'Should we be going MAD?', arXiv:2311.17371).

### NLSOM — la extensión de 129 agentes

Zhuge et al. ('Mindstorms in Natural Language-Based Societies of Mind,' arXiv:2305.17066) escalaron esta idea a sociedades de 129 miembros. El resultado: la especialización y la autoorganización emergen con la escala, y el sistema supera al de agente único en tareas como visual question answering.

### Modos de fallo

- **Cascada de sycophancy.** Todos los agentes ceden ante el agente que suena más seguro. El debate colapsa hacia la voz más fuerte. Pedir mediante prompts roles adversariales ('un agente debe argumentar la contra-posición') ayuda.
- **Deriva del tema.** Los debates a lo largo de muchas rondas se desvían de la pregunta original. Mitigación: reinyectar la pregunta en cada ronda.
- **Explosión de cómputo.** N agentes × R rondas = N·R llamadas al LLM, cada una con un contexto que crece. Un debate de 5 agentes y 5 rondas son 25 llamadas con contexto creciente. El costo por pregunta puede exceder 10× una única llamada de CoT.

```figure
multi-agent-debate
```

## Constrúyelo

`code/main.py` ejecuta un debate de 3 agentes × 3 rondas sobre una pregunta de matemáticas donde cada agente parte de una respuesta distinta (posiblemente equivocada). Los agentes están programados — cada uno 'actualiza' promediando las respuestas de los vecinos ponderadas por una confianza prefijada en el script. La convergencia es visible en el log ronda a ronda.

La demo muestra dos efectos clave:

- Una sola ronda de intercambio acerca a los agentes a la respuesta correcta.
- Las rondas extra más allá de la ronda 2 muestran retornos decrecientes (coincide con el estancamiento observado por Du et al.).

Ejecuta:

```
python3 code/main.py
npx tsx code/main.ts
```

## Úsalo

`outputs/skill-debate-configurator.md` configura un debate para una tarea nueva: número de agentes, número de rondas, heterogeneidad (mismo modelo vs mixto), asignación de roles (simétrico vs uno-adversarial). También estima el costo en tokens antes de que lo ejecutes.

## Ponlo en producción

Si pones el debate en producción:

- **Limita las rondas a 3.** Du et al. muestran que 3 rondas capturan la mayor parte de la ganancia. Más es costo, no calidad.
- **Limita los agentes a 5.** Más allá de 5, la inflación del contexto y el costo dominan.
- **Heterogéneo por defecto.** Al menos dos modelos base diferentes en el pool.
- **Espacio adversarial.** Un agente al que se le da un prompt para discrepar sin condiciones. Rompe la sycophancy.
- **Registra cada ronda.** Los sistemas de debate que ocultan las rondas intermedias no se pueden depurar ni auditar.

## Ejercicios

1. Ejecuta `code/main.py` y luego fija el número de rondas en 5 y observa los retornos decrecientes. ¿En qué ronda deja de producirse convergencia adicional?
2. Añade un cuarto agente con un rol adversarial: siempre en desacuerdo con la mayoría actual. ¿Esto rompe o mejora la convergencia?
3. Grafica (imprime) la puntuación de acuerdo por ronda (fracción de agentes con la respuesta mayoritaria). ¿Cuándo llega a 1.0 y es eso equivalente a 'correcto'?
4. Lee las ablaciones de la Sección 4 de Du et al. Replica el resultado de 'solo agentes' vs 'solo rondas' vs 'ambos' usando este código.
5. Lee 'Should we be going MAD?' (arXiv:2311.17371) y enumera dos variantes de debate más allá del round-robin — p. ej., dirigido por juez, chain-of-debate, adversarial.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|------------------------|
| Society of Mind | 'La idea de Minsky' | La inteligencia como especialistas que interactúan; la formulación de 1986 ahora operacionalizada mediante debate de LLM. |
| Debate multi-agente | 'Los agentes discuten' | N agentes proponen, se critican entre sí, revisan a lo largo de R rondas, y se vota por mayoría. |
| Consenso | 'Están de acuerdo' | No es verdad epistémica — solo la fracción sobre la respuesta mayoritaria. Puede estar confiadamente equivocado. |
| Rondas | 'Pasos de intercambio' | Una ronda = cada agente lee a los demás y actualiza una vez. |
| Debate heterogéneo | 'Mezclar familias de modelos' | Usar modelos base diferentes para descorrelacionar errores. |
| Cascada de sycophancy | 'Todos concuerdan con el que más ruido hace' | Fallo del debate en el que los agentes ceden ante el agente más seguro sin importar la corrección. |
| NLSOM | 'Sociedad de 129 agentes' | Sociedad de la mente en lenguaje natural; la versión escalada de Zhuge et al. |
| Error correlacionado | 'Mismo modelo, mismo bug' | Por qué la self-consistency se satura; el debate entre perspectivas distintas descorrelaciona. |

## Lecturas adicionales

- [Du et al. — Improving Factuality and Reasoning in Language Models through Multiagent Debate](https://arxiv.org/abs/2305.14325) — el artículo de referencia, ICML 2024
- [Zhuge et al. — Mindstorms in Natural Language-Based Societies of Mind](https://arxiv.org/abs/2305.17066) — NLSOM de 129 agentes
- [Should we be going MAD? A Look at Multi-Agent Debate Strategies for LLMs](https://arxiv.org/abs/2311.17371) — hace benchmarking de las variantes de debate
- [Página del proyecto de debate](https://composable-models.github.io/llm_debate/) — el código, las demos y los detalles de ablaciones de Du et al.