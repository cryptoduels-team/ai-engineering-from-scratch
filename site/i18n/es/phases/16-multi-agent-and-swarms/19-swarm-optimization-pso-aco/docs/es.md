# Optimización de enjambre para LLMs (PSO, ACO)

> La optimización bioinspirada está viviendo un regreso en el mundo de los LLMs. **LMPSO** (arXiv:2504.09247) usa PSO donde la velocidad de cada partícula es un prompt y el LLM genera el siguiente candidato; funciona bien en salidas de secuencias estructuradas (expresiones matemáticas, programas). **Model Swarms** (arXiv:2410.11163) trata cada experto LLM como una partícula de PSO sobre una variedad de pesos del modelo y reporta una **ganancia media de 13.3%** frente a 12 líneas base en 9 conjuntos de datos con solo 200 instancias. **SwarmPrompt** (ICAART 2025) hibrida PSO + Grey Wolf para la optimización de prompts. **AMRO-S** (arXiv:2603.12933) son especialistas con feromonas inspirados en ACO para el enrutamiento multiagente de LLMs — **aceleración de 4.7x**, evidencia de enrutamiento interpretable y una actualización asíncrona con quality gate que desacopla la inferencia del aprendizaje. Esta lección implementa PSO sobre el espacio de parámetros de prompts y ACO sobre el enrutamiento de agentes, mide por qué estos algoritmos clásicos se ajustan a la era de los LLMs, y cuándo no.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 16 · 09 (Parallel Swarm Networks), Fase 16 · 14 (Consensus and BFT)
**Tiempo:** ~75 minutos

## Problema

Tienes un prompt que obtiene 62% en la evaluación de tu tarea. Quieres mejorarlo. El movimiento ingenuo es el ajuste manual sin gradientes, que escala mal. El aprendizaje por refuerzo necesita señales de recompensa y suficientes rollouts para entrenar. La retropropagación a través de prompts no es realmente posible — el prompt es una cadena discreta, no un parámetro diferenciable.

La optimización bioinspirada clásica — PSO para espacios de búsqueda continuos, ACO para selección de caminos — fue diseñada exactamente para este régimen: sin gradientes, basada en poblaciones, barata por evaluación. Emparéjalas con LLMs para el paso de búsqueda sin gradientes y obtienes un optimizador sorprendentemente práctico.

Los mismos patrones aplican al *enrutamiento* de agentes en sistemas multiagente. Un rastro de feromonas al estilo ACO registra qué agente funcionó mejor en qué tipo de tarea, permite al enrutador explotar el rastro y decae las feromonas para que las rutas puedan redescubrirse.

## Concepto

### Repaso de PSO (Kennedy & Eberhart 1995)

Particle Swarm Optimization: una población de partículas en un espacio de búsqueda continuo. Cada partícula tiene posición `x_i` y velocidad `v_i`. En cada iteración:

```
v_i <- w * v_i + c1 * r1 * (p_best_i - x_i) + c2 * r2 * (g_best - x_i)
x_i <- x_i + v_i
evaluate fitness(x_i)
update p_best_i if improved
update g_best if global best
```

Donde `p_best` es el mejor propio de la partícula, `g_best` es el mejor del enjambre, `w, c1, c2` son los pesos de inercia + cognitivo + social, y `r1, r2` son factores aleatorios.

### PSO sobre salidas de LLMs — LMPSO

arXiv:2504.09247 adapta PSO para salidas estructuradas generadas por LLMs (expresiones matemáticas, programas). Cada partícula es una salida candidata. La velocidad es un *prompt* que describe cómo modificar la salida actual hacia el mejor personal/global. El LLM genera la nueva salida a partir del prompt de velocidad. La "inercia" de la velocidad es un prompt del tipo "haz pequeños cambios incrementales".

Esto funciona bien cuando:
- La salida es estructurada (parseable, evaluable).
- El fitness es automático (ejecución de pruebas, evaluación aritmética).
- La población es pequeña (~10-30 partículas), de modo que el total de llamadas al LLM se mantiene manejable.

No funciona bien cuando el fitness requiere revisión humana — el costo por iteración se vuelve prohibitivo.

### Model Swarms

arXiv:2410.11163 saca a PSO de la capa de salida y lo lleva a la capa del *modelo*. Cada "partícula" es un experto LLM (parámetros). El enjambre mueve los parámetros hacia el mejor colectivo mediante una actualización sin gradientes. Resultados reportados: 13.3% de ganancia media frente a 12 líneas base en 9 conjuntos de datos, con solo 200 instancias por iteración.

La idea clave es que los modelos expertos LLM ya están cercanos entre sí en una variedad de parámetros compartida (pesos de adaptadores, deltas de LoRA). PSO sobre este subespacio de baja dimensión es barato y efectivo.

### Repaso de ACO (Dorigo 1992)

Ant Colony Optimization: las hormigas recorren un grafo; cada camino tiene un rastro de feromonas. Las probabilidades de movimiento de las hormigas se ponderan según la fuerza de la feromona. Las hormigas que completan la tarea depositan feromona proporcional a la calidad de la solución. La feromona decae con el tiempo.

### AMRO-S — ACO para el enrutamiento de agentes

arXiv:2603.12933 usa ACO para el enrutamiento multiagente. Cada tipo de tarea es un "destino"; cada agente es una ruta posible. Las feromonas refuerzan las rutas que producen buenas salidas. Contribuciones clave:

- **Evidencia interpretable del enrutamiento.** La fuerza de la feromona es una señal legible por humanos.
- **Actualización asíncrona con quality gate.** Las feromonas se actualizan solo después de que las verificaciones de calidad pasan, desacoplando la inferencia del aprendizaje.
- **Aceleración de 4.7x** en el benchmark de enrutamiento multiagente.

El quality gate importa: sin él, los agentes rápidos pero erróneos siguen acumulando feromona, y el sistema queda encerrado en malas rutas.

### Cuándo usar PSO / ACO para LLMs

**Usa PSO cuando:**
- El espacio de búsqueda es continuo o se mapea a parámetros continuos (embeddings de prompts, pesos de LoRA, parámetros de generación numéricos).
- El fitness es barato y automático.
- La población puede ser pequeña (10-30).

**Usa ACO cuando:**
- Tienes un problema de enrutamiento o de selección de caminos.
- Las decisiones se refuerzan con el tiempo (los mismos tipos de tarea vuelven a aparecer).
- Necesitas evidencia interpretable para las decisiones de enrutamiento.

**No uses ninguno cuando:**
- El fitness requiere revisión humana (demasiado costoso por iteración).
- El espacio de búsqueda es discreto y combinatorio de una forma que PSO no cubre (usa algoritmos genéticos en su lugar).
- Las decisiones en tiempo real requieren latencia estricta (PSO/ACO convergen lentamente en comparación con heurísticas de una sola pasada).

### Por qué lo bioinspirado sigue ganando

Los métodos basados en gradientes necesitan señales diferenciables. Las salidas de los LLMs y las decisiones de enrutamiento no son trivialmente diferenciables. Los métodos pseudo-gradiente (enrutadores aprendidos con aprendizaje por refuerzo, afinadores de prompts al estilo DPO) funcionan pero requieren un entrenamiento costoso.

PSO y ACO solo necesitan una función *evaluadora*. Si puedes puntuar una salida candidata o una decisión de enrutamiento, puedes optimizar sobre el espacio. Eso hace que el umbral de aplicabilidad sea mucho más bajo.

### Límites prácticos

- **Presupuesto de población.** N partículas × T iteraciones × costo por evaluación. Para evaluaciones de LLM a ~$0.02 / call, a 20-particle PSO running 50 iterations costs ~$20. Planifica en consecuencia.
- **Exploración vs. explotación.** La tasa de decaimiento de las feromonas y la inercia de PSO se compensan entre sí; un decaimiento demasiado rápido → se olvidan soluciones; demasiado lento → quedarse atrapado en óptimos locales tempranos.
- **Deriva catastrófica.** Ambos algoritmos pueden converger y luego divergir si el paisaje de fitness se desplaza (nueva distribución de datos). Monitorea la estabilidad del mejor fitness.

```figure
swarm-stigmergy
```

## Constrúyelo

`code/main.py` implementa:

- `LMPSO` — PSO sobre parámetros numéricos de prompts (temperature, pesos de top_k). La "generación del LLM" de cada partícula se simula como una función de fitness programada. Ejecuta el algoritmo durante 30 iteraciones y muestra la convergencia del g_best.
- `AMRO_S` — Enrutamiento al estilo ACO. 3 agentes, 4 tipos de tarea, matriz de feromonas, 100 tareas enrutadas. Imprime la distribución (task_type → agent choices) a lo largo del tiempo para mostrar la formación del rastro.
- Comparación: enrutamiento aleatorio vs. enrutamiento con ACO sobre el mismo flujo de tareas. Mide calidad y latencia.

Ejecuta:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida esperada:
- LMPSO: el fitness del g_best mejora desde aleatorio hasta casi óptimo a lo largo de 30 iteraciones.
- AMRO-S: la tabla de feromonas se estabiliza en el agente correcto por tipo de tarea; el enrutamiento con ACO supera al aleatorio por ~30-40% en calidad y además reduce la latencia (menos reintentos).

## Úsalo

`outputs/skill-swarm-optimizer.md` ayuda a elegir entre PSO, ACO, algoritmos genéticos y optimizadores basados en gradientes para problemas de optimización de LLMs / agentes.

## Ponlo en producción

- **Empieza pequeño.** 10-20 partículas, 20-50 iteraciones. Escala solo si la curva de convergencia muestra una ganancia clara.
- **Registra las feromonas o el g_best en cada iteración.** Depurar optimizadores de enjambre sin un rastro es doloroso.
- **Actualizaciones con quality gate.** Especialmente para el enrutamiento con ACO: los agentes rápidos pero erróneos no deben acumular feromona.
- **Reinicia el decaimiento ante cambios de distribución.** Cuando tu distribución de evaluación cambia, las feromonas envejecidas quedan obsoletas; reinícialas o duplica temporalmente la tasa de decaimiento.
- **Limita el costo por iteración.** Emite una métrica de costo por iteración. Un PSO que cuesta $500 / iteración y gana 0.5% no es apto para producción.

## Ejercicios

1. Ejecuta `code/main.py`. Observa la convergencia de LMPSO. Varía el tamaño de la población: 5, 10, 20, 50. ¿En qué tamaño satura el tiempo hasta la convergencia?
2. Implementa un experimento de "deriva catastrófica": después de la iteración 30, cambia la función de fitness. ¿Qué tan rápido se adapta PSO? ¿Ayuda reiniciar `p_best`?
3. Añade un quality gate a AMRO-S: deposita feromona solo en ejecuciones con puntaje de evaluación > 0.7. ¿Cómo cambia esto la convergencia frente a la versión sin gate?
4. Lee LMPSO (arXiv:2504.09247). Mapea la idea de "velocidad como prompt" del artículo de vuelta a tu velocidad numérica. ¿Qué se pierde en la simulación y qué se conserva?
5. Lee AMRO-S (arXiv:2603.12933). Implementa el "camino rápido de inferencia" desacoplado, con actualización asíncrona de feromonas. ¿Cómo cambia esto la latencia del sistema bajo carga sostenida?

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|------------------------|
| PSO | "Particle Swarm Optimization" | Kennedy-Eberhart 1995. Optimizador sin gradientes basado en poblaciones. |
| ACO | "Ant Colony Optimization" | Dorigo 1992. Optimización de caminos/rutas mediante rastros de feromonas. |
| LMPSO | "PSO con generación de LLM" | arXiv:2504.09247. La velocidad es un prompt; el LLM produce candidatos. |
| Model Swarms | "PSO sobre pesos de expertos" | arXiv:2410.11163. Actualización sin gradientes sobre el subespacio de parámetros del modelo. |
| AMRO-S | "ACO para enrutamiento de agentes" | arXiv:2603.12933. Matriz de feromonas sobre tipo de tarea × agente. |
| p_best / g_best | "Mejor personal / global" | Las mejores soluciones encontradas hasta ahora por cada partícula y por todo el enjambre. |
| Feromona | "Memoria de enrutamiento" | Fuerza en una arista; decae con el tiempo; se deposita según la calidad. |
| Actualización con quality gate | "Aprender solo de buenas ejecuciones" | Depósito de feromona condicionado a una verificación de calidad. |
| Deriva catastrófica | "Cambio de distribución" | El paisaje de fitness cambia; los p_best y las feromonas antiguas quedan obsoletos. |

## Lecturas adicionales

- [Kennedy & Eberhart — Particle Swarm Optimization](https://ieeexplore.ieee.org/document/488968) — el artículo de PSO de 1995
- [Dorigo — Ant Colony Optimization](https://www.aco-metaheuristic.org/about.html) — los fundamentos de ACO de 1992
- [LMPSO — Language Model Particle Swarm Optimization](https://arxiv.org/abs/2504.09247) — PSO para salidas estructuradas de LLMs
- [Model Swarms — optimización sin gradientes de expertos LLM](https://arxiv.org/abs/2410.11163) — PSO sobre el subespacio de pesos del modelo
- [AMRO-S — enrutamiento multiagente por colonia de hormigas](https://arxiv.org/abs/2603.12933) — enrutamiento guiado por feromonas con quality gate