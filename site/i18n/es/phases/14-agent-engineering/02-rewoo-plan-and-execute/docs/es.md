# ReWOO y Plan-and-Execute: planificación desacoplada

> ReAct entrelaza pensamiento y acción en un único flujo. ReWOO los separa: un gran plan por adelantado y luego la ejecución. 5x menos tokens, +4% de precisión en HotpotQA, y puedes destilar el planner en un modelo de 7B. Plan-and-Execute lo generalizó; Plan-and-Act lo escaló a la navegación web.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 01 (Bucle de agente)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Explicar por qué la división Planner / Worker / Solver de ReWOO ahorra tokens y mejora la robustez frente al bucle entrelazado de ReAct.
- Implementar un DAG de plan, un executor ordenado por dependencias y un solver que compone las salidas de los workers — todo con la stdlib.
- Decidir cuándo una tarea debe ejecutarse como plan-then-execute frente a ReAct entrelazado, usando el encuadre de los «cinco patrones de flujo de trabajo» de 2026 (Anthropic).
- Reconocer cuándo se necesitan los datos de planes sintéticos de Plan-and-Act para tareas web o móviles de horizonte largo.

## El problema

El bucle entrelazado de pensamiento-acción-observación de ReAct es simple y flexible, pero cada llamada a una herramienta debe cargar todo el contexto previo — incluido cada pensamiento anterior. El uso de tokens crece cuadráticamente con la profundidad. Peor aún: cuando una herramienta falla a mitad del bucle, el modelo tiene que rederivar todo el plan a partir de la observación del error.

ReWOO (Xu et al., arXiv:2305.18323, mayo de 2023) lo notó e hizo una apuesta: planificarlo todo de antemano, obtener la evidencia en paralelo, componer la respuesta al final. Una llamada al LLM para planificar, N llamadas a herramientas para la evidencia (pueden ir en paralelo), una llamada al LLM para resolver. El intercambio es menos flexibilidad (el plan es estático) a cambio de una eficiencia de tokens mucho mayor y modos de fallo más claros.

## El concepto

### Los tres roles

```
Planner:  user_question -> [plan_dag]
Workers:  [plan_dag]     -> [evidence]        (tool calls, possibly parallel)
Solver:   user_question, plan_dag, evidence -> final_answer
```

El Planner produce un DAG. Cada nodo nombra una herramienta, sus argumentos y de qué nodos anteriores depende (referencias como `#E1`, `#E2`). Los Workers ejecutan los nodos en orden topológico. El Solver une todo.

### Por qué 5x menos tokens

ReAct hace crecer la longitud del prompt linealmente con el número de pasos. En el paso 10, el prompt contiene pensamiento 1 más acción 1 más observación 1 más pensamiento 2 más acción 2 más observación 2, y así sucesivamente. Cada paso intermedio también incluye de forma redundante el prompt original.

ReWOO paga un prompt de planner (grande), N prompts de worker pequeños (cada uno solo la llamada a la herramienta, sin cadena) y un prompt de solver. En HotpotQA el artículo mide ~5x menos tokens mientras obtiene +4 puntos de precisión absolutos.

### Por qué es más robusto

Si el worker 3 falla en ReAct, el bucle tiene que razonar a partir del error en mitad del flujo. En ReWOO, el worker 3 devuelve una cadena de error; el solver la ve en contexto junto con el plan original y puede degradar de forma elegante. La localización del fallo es por nodo, no por paso.

### Destilación del planner

El segundo resultado del artículo: como el planner no ve las observaciones, puedes hacer un ajuste fino de un modelo de 7B sobre salidas del planner de un profesor de 175B. El modelo pequeño se encarga de la planificación; el modelo grande no hace falta en inferencia. Esto ya es estándar — muchos agentes de producción en 2026 usan un planner pequeño y un executor grande, o al revés.

### Plan-and-Execute (2023)

La publicación de agosto de 2023 del equipo de LangChain generalizó ReWOO en un nombre de patrón: Plan-and-Execute. Un planner emite una lista de pasos por adelantado, el executor ejecuta cada paso y un replanner opcional puede revisar tras observar los resultados. Esto está más cerca de ReAct que de ReWOO (el replanner devuelve las observaciones a la planificación), pero conserva el ahorro de tokens.

### Plan-and-Act (Erdogan et al., arXiv:2503.09572, ICML 2025)

Plan-and-Act escala el patrón a agentes web y móviles de horizonte largo. La contribución clave son los datos de planes sintéticos: un generador de trayectorias etiquetadas produce datos de entrenamiento donde el plan es explícito. Se usan para hacer un ajuste fino de modelos planner que siguen funcionando más allá de 30–50 pasos en tareas tipo WebArena, donde una única trayectoria de ReAct pierde coherencia.

### Cuándo elegir cada uno

| Patrón | Cuándo |
|---------|------|
| ReAct | Tareas cortas, entorno desconocido, se necesita manejo reactivo de excepciones |
| ReWOO | Tareas estructuradas con herramientas conocidas, sensibles al uso de tokens, evidencia paralelizable |
| Plan-and-Execute | Como ReWOO pero con replanificación tras una ejecución parcial |
| Plan-and-Act | Horizonte largo (>30 pasos), web/móvil/uso de computadora |
| Tree of Thoughts | La búsqueda justifica su costo (Lección 04) |

La guía de Anthropic de diciembre de 2024: empieza por lo más simple. Si la tarea es una llamada a una herramienta más un resumen, no construyas ReWOO. Si la tarea es un trabajo de investigación de 40 pasos, no hagas ReAct solo.

```figure
rewoo-plan
```

## Constrúyelo

`code/main.py` implementa un ReWOO de juguete:

- `Planner` — una política predefinida que emite un DAG de plan a partir de un prompt.
- `Worker` — despacha la llamada a la herramienta de cada nodo a través del registro.
- `Solver` — una composición predefinida que lee la evidencia y produce una respuesta final.
- Resolución de dependencias — las referencias como `#E1` se sustituyen por las salidas de workers anteriores.

La demo responde «¿Cuál es la población de la capital de Francia, redondeada a millones?» con un plan de dos pasos: (1) buscar la capital, (2) buscar la población y luego resolver.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

La traza muestra primero el plan completo, luego los resultados de los workers y después la composición del solver. Compara el número de tokens (imprimimos un recuento aproximado de caracteres) con una ejecución entrelazada al estilo ReAct — ReWOO gana en este tipo de tareas estructuradas.

## Úsalo

LangGraph incluye Plan-and-Execute como receta (`create_react_agent` para ReAct, grafos personalizados para plan-execute). Los Flows de CrewAI codifican el patrón directamente: defines las tareas por adelantado y el DAG del Flow las ejecuta. El enfoque de datos sintéticos de Plan-and-Act sigue siendo mayormente investigación; el patrón en tiempo de ejecución (DAG de plan explícito) llega a producción a través de LangGraph y los Flows de CrewAI.

## Lánzalo

`outputs/skill-rewoo-planner.md` genera un DAG de plan ReWOO a partir de una solicitud de usuario, dado un catálogo de herramientas. Valida el plan (acíclico, todas las referencias resueltas, todas las herramientas existentes) antes de entregarlo a un executor.

## Ejercicios

1. Paraleliza la ejecución de workers para los nodos del plan independientes. ¿Qué te aporta en un DAG de 6 nodos con 2 grupos paralelos?
2. Añade un nodo replanner que se dispare si algún worker devuelve un error. ¿Cuál es el cambio más pequeño que convierte ReWOO en Plan-and-Execute?
3. Sustituye `Planner` por un modelo pequeño (clase 7B) y mantén `Solver` en un modelo frontera. Compara la calidad de extremo a extremo — ¿dónde falla la división?
4. Lee la Sección 4 del artículo de ReWOO sobre la destilación del planner. Reproduce conceptualmente el resultado 175B -> 7B: ¿qué datos de entrenamiento necesitas y cómo puntuarías la calidad del plan?
5. Adapta el juguete a la forma de trayectoria de Plan-and-Act: el plan es una secuencia, no un DAG. ¿Qué compromisos cambian?

## Términos clave

| Término | Lo que dice la gente | Qué significa realmente |
|------|----------------|------------------------|
| ReWOO | «Razonamiento sin observaciones» | Planificar, luego obtener la evidencia en paralelo y después resolver — sin observaciones en el prompt de planificación |
| Plan-and-Execute | «El patrón plan-execute de LangChain» | ReWOO con un nodo replanner opcional tras la ejecución |
| Plan-and-Act | «Plan-execute escalado» | División explícita planner/executor con datos de entrenamiento de planes sintéticos para tareas de horizonte largo |
| Referencia de evidencia | «#E1, #E2, ...» | Marcador de posición de un nodo del plan que se sustituye por la salida de un worker anterior al despacharlo |
| Destilación del planner | «Planner pequeño, executor grande» | Hacer un ajuste fino de un modelo pequeño con trazas de planner de un profesor grande |
| Eficiencia de tokens | «Menos idas y vueltas» | 5x menos tokens en HotpotQA frente a ReAct, según el artículo |
| Executor de DAG | «Despachador topológico» | Ejecuta los nodos del plan en orden de dependencias; en paralelo a cada nivel |

## Lecturas adicionales

- [Xu et al., ReWOO: Decoupling Reasoning from Observations (arXiv:2305.18323)](https://arxiv.org/abs/2305.18323) — el artículo canónico
- [Erdogan et al., Plan-and-Act (arXiv:2503.09572)](https://arxiv.org/abs/2503.09572) — planificador-executor escalado con planes sintéticos
- [Tutorial Plan-and-Execute de LangGraph](https://docs.langchain.com/oss/python/langgraph/overview) — la receta del framework
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents) — elige el patrón más simple que funcione