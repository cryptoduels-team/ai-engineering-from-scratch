# Inferencia asíncrona y Hogwild!

> La decodificación especulativa (Fase 10 · 15) paraleliza tokens dentro de una misma secuencia. Los frameworks multiagente paralelizan entre secuencias completas, pero fuerzan coordinación explícita (votación, división en subtareas). Hogwild! Inference (Rodionov et al., arXiv:2504.06261) hace algo distinto: ejecutar N instancias del mismo LLM en paralelo contra una caché de clave-valor COMPARTIDA. Cada worker ve al instante los tokens generados por todos los demás workers. Los modelos de razonamiento modernos — QwQ, DeepSeek-R1 — pueden autorcoordinarse a través de esa caché compartida sin ningún ajuste fino. El enfoque es experimental, pero abre un eje completamente nuevo de paralelismo de inferencia que resulta ortogonal al spec decode. Esta lección implementa un simulador de Hogwild! con dos workers en Python de stdlib y explica por qué la colaboración mediante caché compartida emerge de las capacidades de razonamiento que el modelo ya posee.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), Rust
**Prerrequisitos:** Fase 10 · 12 (optimización de inferencia), Fase 10 · 15 (decodificación especulativa)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Describir las tres topologías habituales de LLM en paralelo (votación, subtareas, Hogwild!) y señalar qué problemas aborda cada una.
- Enunciar la configuración central de Hogwild!: múltiples workers, una única caché KV compartida, coordinación emergente vía auto-prompting.
- Calcular el speedup en wall-time de Hogwild! en función del número de workers `N`, el paralelismo a nivel de tarea `p` y la sobrecarga de coordinación `c`.
- Implementar un simulador de Hogwild! con dos workers sobre un problema de juguete y observar la división de tareas emergente.

## El problema

Los LLM modernos resuelven problemas difíciles produciendo largas cadenas de razonamiento — 5000 tokens de lógica paso a paso es lo común, y en problemas de matemática profunda se alcanzan decenas de miles de tokens. A 35 tokens/seg de decodificación en un modelo de 70B, 50k tokens son 24 minutos. Interactivo, el modelo no es.

La decodificación especulativa (Fase 10 · 15) te da un speedup de 3-5x al paralelizar dentro de una secuencia. Más allá de eso, la dependencia secuencial de la decodificación autorregresiva es el techo duro. Cada token nuevo depende de todos los tokens anteriores.

La pregunta obvia: ¿podemos paralelizar entre secuencias? ¿Ejecutar varias copias del mismo modelo sobre el mismo problema, dejar que cooperen, hacer que dividan el trabajo?

Trabajos previos: ensambles por votación (ejecutar N modelos y elegir la respuesta mayoritaria), tree-of-thought (ramificar caminos de razonamiento y recombinarlos) y frameworks multiagente (asignar a cada agente una subtarea y usar un coordinador). Todos ayudan en dominios de tarea concretos. Todos también introducen maquinaria de coordinación explícita — reglas de votación, lógica de ramificar-y-podar, protocolos de mensajería entre agentes.

Hogwild! Inference adopta un enfoque distinto. N workers comparten una única caché KV. Cada worker ve inmediatamente los tokens generados por los demás workers, como si fueran su propio contexto. Los workers — sin ningún entrenamiento ni ajuste fino — descubren cómo dividir el trabajo. Los modelos de razonamiento modernos (QwQ, DeepSeek-R1, el modo de razonamiento de la familia Claude) pueden leer la caché compartida y decir cosas como "Veo que el worker 2 ya se encargó del caso base, así que trabajaré en el paso inductivo."

El speedup depende de la carga de trabajo y, a fecha de abril de 2026, es experimental. Pero la idea merece conocerse porque abre un nuevo eje de paralelismo de inferencia.

## El concepto

### La configuración

Inicializa N procesos worker, todos ejecutando el mismo LLM. En lugar de cachés KV por worker, mantén UNA caché compartida. Cuando el worker `i` genera el token `t_j`, el token se escribe en la caché compartida en la siguiente posición. Cuando el worker `k` da su siguiente paso, lee el estado actual de la caché (que incluye todo lo que los N workers han generado hasta ahora).

Al llegar el paso, los workers compiten por escribir tokens. No hay un índice de posición por worker — la caché es una única secuencia en crecimiento. El orden queda determinado por el tiempo de llegada de las escrituras.

### Por qué emerge la coordinación

Los workers comparten un prompt. Típicamente algo como: "Eres una de N instancias que trabajan juntas en este problema. Cada instancia lee la memoria compartida y puede ver lo que otras instancias han escrito. Evita el trabajo redundante." El prompt más la caché compartida bastan. Los modelos de razonamiento leen la caché, advierten qué partes del problema ya se han intentado y (a menudo, aunque no siempre) se reorientan hacia las partes inexploradas.

El paper de Hogwild! (Rodionov et al., 2025) reporta observaciones como:

- Los workers formulan planes y se los comunican a otros workers vía la caché.
- Los workers notan errores en el razonamiento de otros workers y los señalan.
- Los workers se adaptan cuando un plan falla y proponen alternativas.
- Cuando se les pide que comprueben si hay redundancia, la detectan y se reorientan.

Nada de esto requiere ajuste fino. El comportamiento emergente proviene de las capacidades de razonamiento que el modelo ya posee.

### El nombre

El nombre del paper es un guiño a Hogwild! SGD (Recht et al., 2011), un optimizador de actualizaciones asíncronas. La analogía: los workers asíncronos de SGD escriben todos en un vector de parámetros compartido; los workers de Hogwild! Inference escriben todos en una caché KV compartida. Ambos se apoyan en la convergencia empírica en lugar de garantías de sincronización.

### RoPE hace esto tratable

Las Rotary Position Embeddings (RoPE, Su et al. 2021) codifican la información de posición mediante rotaciones en los vectores Q y K. Como el score de atención entre un query rotado y una key rotada depende solo de su distancia relativa, un bloque entero de entradas cacheadas puede desplazarse a un nuevo offset sin recálculo: se rota el query en lugar de re-rotar cada key cacheada. Hogwild! Inference lo hace una vez por bloque de caché: para un query en la posición `i_q` y un bloque que empieza en `i_k` en la vista de ese worker, el query se rota por la distancia relativa `i_q - i_k`. Así es como cada worker ve los bloques de la caché compartida en su propio orden. El truco funciona para un desplazamiento uniforme de un bloque contiguo. Mover tokens individuales a posiciones distintas cambiaría sus rotaciones y seguiría necesitando recálculo.

En un modelo de posiciones aprendidas o posiciones absolutas, Hogwild! necesitaría invalidar la caché en cada escritura concurrente. RoPE deja que la caché se mantenga estable.

### Matemática del wall-time

Sea `T_serial` el tiempo que tarda un solo worker en resolver el problema en solitario. Sea `p` la fracción paralelizable a nivel de tarea. Sea `c` la sobrecarga de coordinación por paso (leer la caché extendida, decidir qué escribir).

Tiempo de un solo worker: `T_serial`.
Tiempo de Hogwild! con N workers, si la coordinación fuera gratis: `T_serial * ((1 - p) + p / N)`. Amdahl clásico.
Con sobrecarga de coordinación: `T_serial * ((1 - p) + p / N) + c * steps_per_worker`.

Para que un worker sea productivo, `c` debe ser pequeño en relación con el tiempo de decodificación por paso. En los modelos de razonamiento que producen 5k+ tokens, los workers pueden permitirse cientos de tokens de sobrecarga de coordinación y aun así salir ganando. En tareas de chat cortas, la coordinación domina y Hogwild! es peor que la ejecución en serie.

### Ejemplo concreto

Problema de razonamiento: 10k tokens de chain-of-thought. Supongamos que el problema tiene `p = 0.7` de contenido paralelizable (distintas estrategias de demostración, distintos análisis de casos) y `c = 200` tokens de sobrecarga de coordinación por worker. Con `N = 4` workers:

- Tiempo en serie: 10000 pasos de decodificación.
- Tiempo de Hogwild!: 10000 * (0.3 + 0.7 / 4) + 200 * 4 = 10000 * 0.475 + 800 = 5550 pasos de decodificación.
- Speedup: 10000 / 5550 = 1.8x.

Es modesto. Pero en problemas de razonamiento más largos (50k tokens), la sobrecarga de coordinación se amortiza y el speedup se acerca a 2.5-3x. Hogwild! es el equivalente en inferencia del paralelismo a nivel de hilos en un lenguaje que te permite escribir código multihilo de forma natural.

### Cuándo recurrir a Hogwild!

- Problemas de razonamiento largos (miles de tokens) donde la tarea se pueda paralelizar entre subobjetivos independientes.
- Modelos de razonamiento entrenados para pensar paso a paso. Los modelos sin razonamiento no se autorcoordinan bien.
- Despliegues de un solo nodo con VRAM suficiente para alojar la caché compartida más N procesos worker. La caché se comparte, pero cada worker tiene su propia memoria de activaciones.

### Cuándo no

- Chat interactivo corto. La sobrecarga de coordinación domina.
- Tareas que no se paralelizan (una única demostración lineal, una única compilación). N=1 es el máximo.
- Modelos sin razonamiento. No emerge coordinación.
- Despliegues multinodo. La caché compartida necesita una sincronización entre workers muy rápida. Dentro del nodo funciona bien; entre nodos es un desastre de latencia.

### El estado experimental

A fecha de abril de 2026, Hogwild! es un método de investigación con una implementación de código abierto en PyTorch. No ha habido adopción en producción. Tres bloqueos:

1. Gestionar la caché KV compartida entre procesos concurrentes es una ingeniería nada trivial.
2. La coordinación emergente depende de la tarea; los benchmarks todavía se están construyendo.
3. Los speedups son modestos en comparación con lo que ya entrega la decodificación especulativa, y ambos pueden combinarse, pero la ingeniería combinada es otra capa más.

Vale la pena conocerlo. Vale la pena experimentar con él. Todavía no vale la pena apostar un producto por él.

```figure
continuous-batching
```

## Constrúyelo

`code/main.py` implementa un simulador Hogwild! de juguete:

- Dos procesos worker, cada uno un "LLM" determinista que produce una de varias categorías de tokens (token de trabajo, token de observación, token de coordinación) con probabilidades conocidas.
- Una caché compartida (una simple lista de tokens) que ambos workers leen y escriben.
- Una lógica de coordinación simple: cuando un worker ve que el otro ya ha producido suficientes tokens de trabajo en una categoría, elige una categoría distinta.

El simulador se ejecuta durante un presupuesto fijo de pasos y reporta:

- Total de tokens de trabajo producidos.
- Tiempo wall total (número de pasos de worker).
- Speedup efectivo frente a un solo worker.
- Una traza de qué worker escribió qué token.

### Paso 1: la caché compartida

Una lista a la que ambos workers hacen append. Bloqueo simple (Python `threading.Lock`) en una implementación real; nosotros simulamos con un contador.

### Paso 2: el bucle del worker

Cada worker, en cada paso:

- Lee la caché compartida actual.
- Decide qué categoría de token escribir en función de lo que ya hay.
- Escribe un token.

### Paso 3: la heurística de coordinación

Si la categoría X ya tiene K tokens en la caché y la categoría prevista del worker es X, el worker cambia a la categoría Y. Esto es un sustituto de juguete del comportamiento del modelo de razonamiento de "darse cuenta de que esto ya está cubierto y hacer otra cosa en su lugar".

### Paso 4: el speedup medido

Ejecuta el simulador con N=1 worker y con N=2 workers, con el mismo presupuesto total de pasos. Cuenta los tokens de trabajo producidos. N=2 debería producir aproximadamente 1.5-1.8x más tokens de trabajo gracias a la división de tareas impulsada por la coordinación.

### Paso 5: someter a prueba la coordinación

Reduce la sensibilidad de la heurística de coordinación. Ejecuta de nuevo. Observa que sin una buena coordinación, N=2 produce los mismos tokens de forma redundante y el speedup cae por debajo de 1. Esto coincide con la observación del paper: el truco solo funciona si los workers tienen la capacidad de razonamiento necesaria para autorcoordinarse.

## Úsalo

A fecha de abril de 2026, la integración de Hogwild! en producción está a nivel de investigación. La implementación de referencia de Yandex/HSE/IST está basada en PyTorch y apunta a configuraciones multiproceso de un solo nodo sobre los modelos DeepSeek-R1 y QwQ.

Ruta de adopción pragmática:

1. Perfila tu carga de trabajo de tareas de razonamiento. Mide la fracción de tokens que son exploratorios (múltiples estrategias, análisis de casos, búsqueda) frente a lineales.
2. Si domina la exploración, ejecuta un experimento Hogwild! con dos workers. Mide la mejora en wall-time.
3. Si la mejora es inferior a 1.3x, estás en el régimen dominado por la coordinación. Vuelve a un solo worker.
4. Si la mejora supera 1.5x, sube a N=4 y vuelve a medir. Los rendimientos decrecientes suelen aparecer en torno a N=4-8.

Combínalo con la decodificación especulativa: cada worker de Hogwild! puede usar spec decode de forma independiente. Los dos speedups se multiplican (aproximadamente), llevando un 3x de spec decode y un 1.8x de Hogwild! a un 5.4x efectivo sobre la decodificación ingenua de un único worker.

## Despliégalo

Esta lección produce `outputs/skill-parallel-inference-router.md`. Dado un perfil de carga de trabajo de razonamiento (presupuesto de tokens, perfil de paralelismo de la tarea, familia del modelo, objetivo de despliegue), enruta entre las estrategias de votación, tree-of-thought, multiagente, Hogwild! y decodificación especulativa.

## Ejercicios

1. Ejecuta `code/main.py` con la configuración por defecto. Confirma que la configuración Hogwild! con N=2 produce más tokens de trabajo que la línea base N=1 en el mismo wall time.

2. Reduce la intensidad de la heurística de coordinación (establece `coordination_weight=0.1`). Vuelve a ejecutar. Muestra que el speedup colapsa. Explica por qué: los workers duplican esfuerzo cuando no pueden coordinarse.

3. Calcula el speedup esperado de Hogwild! para una tarea de razonamiento de 50k tokens con `p=0.8, c=500` y N=4 workers. Haz lo mismo para una tarea de chat de 1k tokens con `p=0.3, c=200` y N=4. ¿Por qué una es ganancia y la otra pérdida?

4. Lee la Sección 4 del paper de Hogwild! (evaluación preliminar). Identifica los dos modos de fallo que reportan los autores. Describe cómo un prompt de coordinación mejor podría mitigar cada uno.

5. Combina Hogwild! con la decodificación especulativa en el simulador de juguete: cada worker usa internamente un spec-decode de 2 tokens. Reporta el speedup multiplicativo. ¿Qué problema de contabilidad surge cuando dos workers quieren extender ambos el mismo prefijo de la caché compartida?

## Términos clave

| Término | Lo que dice la gente | Qué significa realmente |
|------|----------------|------------------------|
| Hogwild! | "Workers en paralelo, caché compartida" | N instancias del mismo LLM ejecutándose concurrentemente con una única caché KV compartida; coordinación emergente vía auto-prompting |
| Caché KV compartida | "El medio de coordinación" | Un único buffer KV en crecimiento que todos los workers leen y escriben; permite visibilidad instantánea de los tokens entre workers |
| Coordinación emergente | "Sin necesidad de entrenamiento" | Los LLM capaces de razonar pueden leer la caché compartida y dividir el trabajo sin ningún ajuste fino ni protocolo explícito |
| Sobrecarga de coordinación (c) | "Tokens dedicados a orientarse" | El costo por worker de leer la caché extendida y decidir qué hacer; debe mantenerse pequeño frente al tiempo total de decodificación |
| Fracción paralelizable (p) | "Lo que puede ejecutarse en paralelo" | Paralelismo a nivel de tarea: la fracción del trabajo total que no es intrínsecamente secuencial |
| RoPE hace posible Hogwild! | "Las posiciones rotacionales son invariantes a desplazamientos" | Como las posiciones son rotaciones, escribir en una caché compartida no requiere recalcular los tokens anteriores |
| Ensemble por votación | "Ejecuta N y quédate con la mayoría" | La topología de inferencia paralela más simple; útil para clasificación, menospara razonamiento extenso |
| Tree of thought | "Ramificar y podar" | Estrategia de razonamiento que explora múltiples ramas y poda; lógica de coordinación explícita |
| Framework multiagente | "Asignar subtareas" | Cada agente recibe un rol; un coordinador orquesta; mucha sobrecarga de protocolo |

## Lecturas adicionales

- [Rodionov et al. — Hogwild! Inference: Parallel LLM Generation via Concurrent Attention (arXiv:2504.06261)](https://arxiv.org/abs/2504.06261) — el paper de Hogwild!, evaluación preliminar sobre QwQ y DeepSeek-R1
- [Recht, Re, Wright, Niu — Hogwild!: A Lock-Free Approach to Parallelizing Stochastic Gradient Descent (arXiv:1106.5730, NeurIPS 2011)](https://arxiv.org/abs/1106.5730) — el Hogwild! original, el origen del nombre
- [Su et al. — RoFormer: Enhanced Transformer with Rotary Position Embedding (arXiv:2104.09864)](https://arxiv.org/abs/2104.09864) — RoPE, la propiedad que hace tratable la inferencia con caché compartida
- [Yao et al. — Tree of Thoughts: Deliberate Problem Solving with Large Language Models (arXiv:2305.10601)](https://arxiv.org/abs/2305.10601) — la estrategia de razonamiento tree-of-thought respecto a la que Hogwild! es ortogonal
- [Leviathan et al. — Fast Inference from Transformers via Speculative Decoding (arXiv:2211.17192)](https://arxiv.org/abs/2211.17192) — la decodificación especulativa, el paralelismo dentro de la secuencia con el que se compone Hogwild!
- [Implementación de referencia en PyTorch de Hogwild!](https://github.com/eqimp/hogwild_llm) — la única fuente de verdad de los experimentos del paper