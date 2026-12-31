# Tree of Thoughts y LATS: búsqueda deliberada

> Una única trayectoria de chain-of-thought no tiene espacio para retroceder. ToT (Yao et al., 2023) convierte el razonamiento en un árbol con autoevaluación en cada nodo. LATS (Zhou et al., 2024) unifica ToT con ReAct y Reflexion bajo Monte Carlo Tree Search. Game of 24 pasa del 4% (CoT) al 74% (ToT); LATS alcanza un 92.7% pass@1 en HumanEval.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 01 (Bucle de agente), Fase 14 · 03 (Reflexion)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Plantear el razonamiento como búsqueda: los nodos son "pensamientos", las aristas son "expansiones", el valor es "cuán prometedor".
- Implementar una búsqueda en árbol BFS estilo ToT con la stdlib y puntuación por autoevaluación.
- Extender a un bucle MCTS de LATS de juguete con selección / expansión / simulación / retropropagación.
- Decidir cuándo la búsqueda vale el multiplicador de tokens (Game of 24, generación de código) y cuándo basta una única trayectoria (preguntas y respuestas sencillas).

## El problema

Chain-of-thought es un paseo lineal. Si el primer paso está mal, cada paso posterior trabaja sobre una premisa errónea. En Game of 24 (usar cuatro dígitos con + − × ÷ para obtener 24), el CoT de GPT-4 alcanza un 4% de precisión. El modelo elige pronto la subexpresión equivocada y no puede recuperarse.

Lo que el razonamiento necesita es la capacidad de proponer múltiples candidatos, evaluarlos, elegir los prometedores y retroceder cuando aparecen callejones sin salida. Eso es búsqueda. Tree of Thoughts y LATS son las dos formulaciones canónicas.

## El concepto

### Tree of Thoughts (Yao et al., NeurIPS 2023)

Cada nodo es un paso intermedio coherente ("un pensamiento"). Cada nodo puede expandirse a K pensamientos hijos. El LLM autoevalúa cada nodo con un prompt de puntuación. La búsqueda explora el árbol — BFS, DFS o beam.

```
                     (root: "find 24 from 4 6 4 1")
                    /               |            \
           ("6 - 4 = 2")    ("4 + 1 = 5")    ("4 * 6 = 24")  <- Score: HIGH
              /   \              |                  |
          ...    ...          ...                finish
```

La autoevaluación es la pieza que sostiene todo. El artículo muestra tres variantes: clasificación con `sure / likely / impossible`, puntuación numérica con `1..10` y votación entre candidatos. Las tres superan sustancialmente a CoT en Game of 24 (4% -> 74% con GPT-4).

### LATS (Zhou et al., ICML 2024)

LATS unifica ToT, ReAct y Reflexion bajo MCTS. El LLM desempeña tres roles:

- **Política**: proponer acciones siguientes candidatas (estilo ReAct).
- **Función de valor**: puntuar una trayectoria parcial (autoevaluación estilo ToT).
- **Autorreflexor**: ante un fallo, escribir una reflexión en lenguaje natural (estilo Reflexion) y usarla para resembrar los rollouts futuros.

La retroalimentación del entorno (las observaciones) se mezcla en la función de valor, de modo que la búsqueda se informa de resultados reales de herramientas, y no solo de opiniones del modelo. Resultados en la fecha del artículo: HumanEval pass@1 92.7% con GPT-4 (SOTA), media de 75.9 en WebShop con GPT-3.5 (acercándose al ajuste fino basado en gradientes).

### MCTS, en versión mínima

Cuatro fases por iteración:

1. **Selección** — recorrer desde la raíz hasta una hoja usando UCT (cota superior de confianza para árboles).
2. **Expansión** — generar K hijos mediante la política.
3. **Simulación** — hacer un rollout desde un hijo usando la política y puntuar la hoja con la función de valor (o la recompensa del entorno).
4. **Retropropagación** — actualizar los conteos de visitas y las estimaciones de valor hacia arriba por el camino.

Fórmula de UCT: `Q(s, a) + c * sqrt(ln N(s) / N(s, a))`. El primer término es explotación; el segundo, exploración. Ajusta `c` según la tarea.

### La realidad del costo

La búsqueda hace explotar los tokens. ToT en Game of 24 usa 100–1000x los tokens de CoT. LATS es similar. Esto no es gratis; reserva la búsqueda para:

- Tareas donde una única trayectoria es demostrablemente insuficiente (Game of 24, código complejo).
- Tareas donde el tiempo de reloj (wall-clock) importa menos que la corrección.
- Tareas con una función de valor barata y fiable (tests unitarios para código, objetivo explícito para matemáticas).

Si tu tarea tiene una única respuesta correcta y un evaluador ruidoso, la búsqueda a menudo empeora las cosas — encuentra una respuesta incorrecta con "buena puntuación".

### Posicionamiento en 2026

La mayoría de los agentes en producción no ejecutan LATS. Ejecutan ReAct con verificación basada en herramientas (CRITIC, Lección 05). La búsqueda aparece en nichos especializados:

- Agentes de programación que ejecutan tests como la función de valor (estilo HumanEval).
- Agentes de investigación profunda que exploran múltiples rutas de consulta.
- Flujos de trabajo con mucha planificación dentro de subgrafos de LangGraph.

AlphaEvolve (Lección 11) es el extremo de 2025: búsqueda evolutiva sobre código, fitness verificable por máquina, avances de frontera (primera mejora en matmul 4x4 en 56 años).

```figure
tree-of-thoughts
```

## Constrúyelo

`code/main.py` implementa:

- Un pequeño ToT con BFS sobre una tarea estilizada de "elegir operaciones aritméticas".
- Un bucle MCTS de LATS de juguete sobre la misma tarea (Selección / Expansión / Simulación / Retropropagación) con selección UCT.
- Una función de valor que compone una puntuación simbólica más una puntuación de autoevaluación.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

La traza muestra a ToT expandiendo tres candidatos por nodo con BFS, frente a LATS convergiendo al mejor rollout vía MCTS. El conteo de tokens se imprime para ambos.

## Úsalo

LangGraph incluye la exploración estilo ToT como patrones de subgrafo; el blog del equipo de LangChain sobre LATS (mayo de 2024) es el tutorial de referencia. LlamaIndex incluye un agente `TreeOfThoughts`. Para la mayoría de los agentes en producción en 2026, este patrón vive detrás de una compuerta `if task_complexity > threshold: use_search()` — véase el patrón evaluador-optimizador en la Lección 05.

## Ponlo en producción

`outputs/skill-search-policy.md` selecciona entre ReAct lineal, ToT, LATS y búsqueda evolutiva dada la forma de la tarea, el presupuesto y la fidelidad del evaluador.

## Ejercicios

1. Ejecuta el LATS de juguete con UCT c=0.1 frente a c=2.0. ¿Qué cambia en la traza?
2. Sustituye la función de valor por un puntuador más ruidoso (añade jitter aleatorio). ¿Encuentra MCTS todavía la mejor hoja? ¿Cuál es la relación señal-ruido mínima que tolera?
3. Implementa un ToT con beam search (manteniendo el top-k en cada nivel) y compáralo con BFS. ¿Cuál es mejor con un presupuesto de tokens ajustado?
4. Lee la sección 5.1 de LATS. Reproduce el conteo de trayectorias de HumanEval: ¿cuántos rollouts hacen falta para alcanzar el pass@1 reportado?
5. Lee la discusión del artículo de LATS sobre "cuándo LATS ayuda menos". Escribe una regla de decisión de un párrafo que mapee la forma de la tarea a la estrategia de búsqueda.

## Términos clave

| Término | Lo que dice la gente | Qué significa realmente |
|------|----------------|------------------------|
| Tree of Thoughts | "CoT ramificado" | Yao et al. — árbol de nodos de pensamiento con autoevaluación |
| LATS | "MCTS para LLMs" | Zhou et al. — unifica ToT + ReAct + Reflexion bajo MCTS |
| UCT | "Cota superior de confianza" | Fórmula de selección que equilibra explotación (Q) y exploración (ln N / n) |
| Función de valor | "Cuán bueno es este estado" | Puntuación del LLM mediante prompt o recompensa del entorno; alimenta la retropropagación |
| Política | "Proponedor de acciones" | Generador estilo ReAct; emite pensamientos/acciones siguientes candidatas |
| Rollout | "Trayectoria simulada" | Camino desde un nodo hasta una hoja usando la política, puntuado con el valor |
| Retropropagación | "Actualizar ancestros" | Empujar la recompensa de la hoja hacia arriba por el camino, actualizando conteos de visitas y Q |
| Costo de búsqueda | "Explosión de tokens" | 100-1000x CoT en Game of 24; haz un presupuesto antes de adoptarlo |

## Lecturas adicionales

- [Yao et al., Tree of Thoughts (arXiv:2305.10601)](https://arxiv.org/abs/2305.10601) — el artículo canónico
- [Zhou et al., LATS (arXiv:2310.04406)](https://arxiv.org/abs/2310.04406) — MCTS con retroalimentación de Reflexion
- [Descripción general de LangGraph](https://docs.langchain.com/oss/python/langgraph/overview) — patrones de subgrafo para búsqueda
- [AlphaEvolve (arXiv:2506.13131)](https://arxiv.org/abs/2506.13131) — búsqueda evolutiva con evaluadores programáticos