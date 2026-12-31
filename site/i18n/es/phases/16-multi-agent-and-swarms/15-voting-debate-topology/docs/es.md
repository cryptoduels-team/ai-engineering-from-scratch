# Votación, autoconsistencia y topología de debate

> La agregación más barata: muestrear N agentes independientes y votar por mayoría. La autoconsistencia de Wang et al. 2022 hizo esto con un modelo muestreado N veces. El enfoque multiagente lo extiende con agentes **heterogéneos** para escapar de la monocultura — modelos distintos, prompts distintos, temperaturas distintas, contextos distintos. Más allá del voto por mayoría, la topología de debate importa: MultiAgentBench (arXiv:2503.01935, ACL 2025) evaluó la coordinación en estrella / cadena / árbol / grafo y encontró que **el grafo es el mejor para investigación**, con un «impuesto de coordinación» por encima de ~4 agentes. AgentVerse (ICLR 2024) documenta dos patrones emergentes — comportamientos de voluntariado y comportamientos de conformidad — y la conformidad es a la vez una ventaja (encontrar consenso) y un riesgo (pensamiento de grupo, Lección 24). Esta lección mapea el espacio de topologías, construye cada variante y mide el impuesto de coordinación.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 16 · 07 (Sociedad de la mente y debate), Fase 16 · 14 (Consenso y BFT)
**Tiempo:** ~75 minutos

## Problema

El debate puede mejorar la precisión (Du et al., arXiv:2305.14325). También puede degradarla. Que el debate ayude depende de cuatro decisiones estructurales:

1. Quién habla con quién (topología).
2. Cuántas rondas (Du 2023: tanto las rondas como los agentes importan de forma independiente).
3. Si los agentes son heterogéneos (modelos base distintos rompen la monocultura).
4. Si hay una voz adversarial (steel-manning frente a straw-manning).

Los equipos que pegan «ejecutar 5 agentes y votar» a una tarea a menudo rinden peor que un único agente. Los fallos no son aleatorios. Siguen la topología y la heterogeneidad. Esta lección es el mapa de topologías.

## Concepto

### Autoconsistencia, la línea base de un solo modelo

Wang et al. 2022 («Self-Consistency Improves Chain of Thought Reasoning») muestreó el mismo modelo N veces a temperatura > 0 y votó por mayoría sobre las respuestas de las rutas de razonamiento. El resultado en GSM8K: ganancias sustanciales con N=40 muestras frente a una única decodificación greedy. La autoconsistencia es el precursor monoagente de la votación multiagente.

Límite: la autoconsistencia usa un solo modelo base. Los errores están correlacionados por construcción. Si el modelo tiene un sesgo sistemático, todas las N muestras lo comparten.

### Voto multiagente, la extensión heterogénea

Reemplaza las N muestras por N agentes *diferentes*. Modelos base distintos (Claude, GPT, Llama), prompts distintos, acceso a herramientas distinto. El beneficio: errores no correlacionados. El coste: los agentes distintos cuestan cantidades distintas; coordinarlos añade sobrecoste.

El nombre canónico en 2026 para el debate heterogéneo es **A-HMAD** — Adversarial Heterogeneous Multi-Agent Debate. No está adoptado universalmente, pero los artículos usan el término para «los distintos modelos debaten, lo que reduce los errores correlacionados del colapso de monocultura».

### Las cuatro topologías

```
star                chain               tree                graph

    ┌─A─┐           A─B─C─D         ┌──A──┐              A───B
    │   │                           │     │              │ × │
    B   C                           B     C              D───C
    │   │                          / \   / \
    D   E                         D   E F   G           (fully connected)
```

Estrella: un nodo central, todos los demás hablan solo con el nodo central. Equivalente a supervisor-trabajador sin canal de retorno.
Cadena: lineal, cada agente ve la salida del anterior. Similar a un pipeline.
Árbol: jerárquica, usada por los sistemas jerárquicos de agentes (Lección 06).
Grafo: de cualquiera con cualquiera. Incluye la clique totalmente conectada y DAG arbitrarios.

### El impuesto de coordinación (MultiAgentBench)

MultiAgentBench (MARBLE, ACL 2025, arXiv:2503.01935) evaluó con benchmarks estrella, cadena, árbol y grafo en una batería de tareas que incluye investigación, codificación y planificación. Resultados medidos clave:

- La topología en **grafo** gana en tareas de investigación. La información fluye de cualquiera a cualquiera; los agentes pueden criticarse mutuamente.
- La **estrella** gana en tareas fácticas de respuesta rápida. El nodo central filtra y consolida.
- La **cadena** gana en pipelines paso a paso (refinamiento por etapas).
- El **impuesto de coordinación** aparece por encima de ~4 agentes en topología de grafo. El tiempo de reloj y el coste en tokens crecen más rápido que la calidad.

El techo de 4 agentes es empírico, no fundamental. Refleja la capacidad de contexto de los LLM de 2026: el contexto de cada agente se llena con las salidas de sus pares, y el valor marginal de añadir el agente N+1 cae una vez que todos pueden ver a todos.

### Estrategias de debate multiagente («Should we be going MAD?»)

arXiv:2311.17371 es la revisión de 2023 de las estrategias de MAD. Hallazgo clave replicado por otros: las variantes de MAD que son *estructuralmente similares* a la autoconsistencia (muestreo independiente + agregación) a menudo rinden peor que la autoconsistencia con el mismo presupuesto. El MAD ayuda más cuando los agentes son genuinamente heterogéneos y el debate tiene estructura adversarial (un agente argumenta en contra).

### Patrones emergentes de AgentVerse

AgentVerse (ICLR 2024, https://proceedings.iclr.cc/paper_files/paper/2024/file/578e65cdee35d00c708d4c64bce32971-Paper-Conference.pdf) documenta dos comportamientos que emergen del debate multiagente aun sin un diseño explícito:

- **Voluntariado.** Un agente se ofrece a ayudar («puedo encargarme del siguiente paso») sin que se le pida. Es útil: asigna el trabajo al agente más capaz para una subtarea.
- **Conformidad.** Un agente ajusta su postura para coincidir con un crítico, incluso cuando el crítico está equivocado. Es el equivalente en debate de la sycophancy (Lección 14).

La conformidad es la razón por la que el debate hasta el acuerdo premia a los matones. Rondas acotadas con un juez separado lo mitigan.

### Heterogeneidad: la palanca que de verdad mueve la precisión

Un patrón 2024-2026 en la literatura práctica: sustituir uno de tus N agentes por un modelo base diferente da un salto de precisión mayor que aumentar N en 1. La intuición es la monocultura — cada nueva fuente de errores independientes vale más que una muestra correlacionada adicional.

En el límite, la heterogeneidad le gana a la numerosidad. Tres modelos diferentes superan a cinco copias de un mismo modelo en la mayoría de las tareas con un ground truth limpio.

### Métodos de jurado

El framework Sibyl (citado en la literatura Minsky-LLM) formaliza un «jurado» — un conjunto pequeño de agentes especializados que refinan las respuestas votando en cada etapa. A diferencia del voto por mayoría simple, un jurado tiene roles: un agente contrainterroga, otro aporta contexto, otro puntúa la plausibilidad. Los métodos de jurado son un punto intermedio entre el voto simple (barato, propenso a la monocultura) y el MAD completo (caro, propenso a la conformidad).

### Cuándo domina el voto con debate

- La pregunta tiene ground truth (un hecho, matemáticas, comportamiento de código). La convergencia del voto es significativa.
- Los agentes pueden acceder a fuentes o herramientas distintas (hay heterogeneidad disponible).
- Las rondas están acotadas (2-3 es lo típico) y hay un juez o verificador separado.
- El presupuesto permite 3-5 agentes. Por encima de 5-7 en topología de grafo, el impuesto de coordinación domina.

### Cuándo perjudica el voto con debate

- La pregunta tiene forma de opinión. Los agentes convergen hacia la respuesta que aparenta más confianza, no hacia la más correcta.
- Todos los agentes comparten un modelo base. La monocultura vuelve sin sentido el consenso.
- Las rondas no están acotadas. La conformidad gana siempre.
- La tarea es simple. Un solo agente con autoconsistencia a N=5 es más barato y igual de preciso.

```figure
sw-debate-topology
```

## Constrúyelo

`code/main.py` implementa:

- `run_star(agents, hub, question)` — el nodo central sondea a cada trabajador y agrega.
- `run_chain(agents, question)` — refinamiento secuencial.
- `run_tree(root, children, question)` — jerárquica con agregación de profundidad 2.
- `run_graph(agents, question, rounds)` — debate de todos con todos, rondas acotadas.
- Un dial de heterogeneidad programado: cada agente tiene un `error_bias` que indica su error sistemático.
- Un arnés de medición que ejecuta cada topología con N=3, 5, 7 y reporta (accuracy, total_tokens, wallclock_simulated).

Ejecuta:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida esperada: una tabla de topología × N → (accuracy, tokens, latency). El grafo gana a N=3-5 en las tareas de tipo investigación; la estrella gana en las tareas fácticas de respuesta rápida; el grafo a N=7 muestra el impuesto de coordinación (la latencia se infla más rápido que la precisión).

## Úsalo

`outputs/skill-topology-picker.md` es una skill que lee la descripción de una tarea y recomienda una topología (estrella / cadena / árbol / grafo), un N (número de agentes), un perfil de heterogeneidad (modelos base a usar) y un límite de rondas.

## Ponlo en producción

Para cualquier ensemble:

- Empieza con **autoconsistencia a N=5** usando un modelo base potente. Es la línea base barata.
- Sube a **votación heterogénea a N=3** si la precisión importa. Mide el delta.
- Sube a **topología de debate** solo si la tarea tiene estructura (investigación, multi-paso) y acotar las rondas es factible.
- Registra siempre el clúster minoritario. Cuando una minoría tiene razón de forma persistente, tienes una señal de diversidad.
- Mide con benchmarks el tiempo de reloj y los tokens junto con la precisión. «Mejor precisión a un coste 10x» es una decisión de negocio.

## Ejercicios

1. Ejecuta `code/main.py`. Traza la curva del impuesto de coordinación para la topología de grafo: accuracy vs N, tokens vs N. ¿En qué N se produce la inflexión de la curva?
2. Implementa A-HMAD: tres agentes con sesgos deliberadamente distintos. ¿Cómo se compara la línea base con el mismo sesgo en todos los agentes frente a A-HMAD en el ataque de monocultura de la Lección 14?
3. Añade un rol de «juez» a la topología de grafo que no vote, sino que solo puntúe el consenso final. ¿Cambia esto el comportamiento emergente de conformidad?
4. Lee el artículo de AgentVerse (ICLR 2024). Identifica qué comportamiento emergente exhibe más fuertemente tu implementación. ¿Puedes provocar el comportamiento contrario con un cambio de prompt?
5. Lee la Sección 4 de MultiAgentBench (arXiv:2503.01935) (experimentos de topología). Reproduce el resultado «el grafo gana en investigación» en una tarea del artículo usando tu arnés.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|----------------|------------------------|
| Autoconsistencia | «Muestrear N veces y votar» | Wang 2022. Un solo modelo, N muestras a temperatura>0, voto por mayoría sobre rutas de razonamiento. |
| Heterogeneidad | «Modelos diferentes» | Ensemble de modelos base distintos o familias de prompts distintas. Rompe la monocultura. |
| MAD | «Debate multiagente» | Término genérico para agentes que intercambian críticas a lo largo de rondas. Ver Du 2023. |
| A-HMAD | «Adversarial Heterogeneous MAD» | Variante de MAD que enfatiza modelos distintos + estructura adversarial. |
| Topología | «Quién habla con quién» | Estrella, cadena, árbol, grafo. Determina el flujo de información. |
| Impuesto de coordinación | «Rendimientos decrecientes» | Por encima de ~4 agentes en grafo, el coste crece más rápido que la calidad. |
| Comportamiento de voluntariado | «Ayuda no solicitada» | Patrón emergente de AgentVerse: un agente se ofrece para dar un paso. |
| Comportamiento de conformidad | «Acuerdo bajo presión» | Patrón emergente de AgentVerse: un agente se alinea con un crítico. |
| Jurado | «Panel pequeño especializado» | Ensemble estilo Sibyl con roles (examinador, contexto, puntuador). |

## Lecturas adicionales

- [Wang et al. — Self-Consistency Improves Chain of Thought Reasoning](https://arxiv.org/abs/2203.11171) — línea base de un solo modelo
- [Du et al. — Improving Factuality and Reasoning via Multiagent Debate](https://arxiv.org/abs/2305.14325) — tanto los agentes COMO las rondas importan de forma independiente
- [MultiAgentBench / MARBLE](https://arxiv.org/abs/2503.01935) — benchmark de topologías que muestra el grafo como el mejor para investigación y la cadena para pipelines
- [Should we be going MAD?](https://arxiv.org/abs/2311.17371) — revisión de estrategias de MAD; encuentra que el MAD suele perder frente a la autoconsistencia con igual presupuesto
- [AgentVerse (ICLR 2024)](https://proceedings.iclr.cc/paper_files/paper/2024/file/578e65cdee35d00c708d4c64bce32971-Paper-Conference.pdf) — patrones emergentes de voluntariado y conformidad
- [Repositorio de MARBLE](https://github.com/ulab-uiuc/MARBLE) — implementación de referencia del benchmark