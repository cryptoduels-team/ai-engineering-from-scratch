# Arquitectura jerárquica y su modo de fallo

> El jerárquico es un supervisor anidado. Agentes gestores sobre subgestores sobre trabajadores. CrewAI `Process.hierarchical` es la versión de libro de texto: un `manager_llm` que delega tareas dinámicamente y valida salidas. El equivalente en LangGraph es `create_supervisor(create_supervisor(...))`. Es el patrón natural cuando la tarea es un organigrama real. También es el patrón con más probabilidad de colapsar en bucles de gestión — los agentes gestores asignan mal el trabajo, malinterpretan las sub-salidas o no llegan a consenso. El secuencial suele ganarle.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 16 · 05 (Supervisor Pattern)
**Tiempo:** ~60 minutos

## Problema

Una vez que el patrón de supervisor se comprende, el paso natural siguiente es preguntarse: «¿y si los trabajadores son ellos mismos supervisores?». Los equipos tienen subequipos; las empresas tienen departamentos de departamentos. Las arquitecturas jerárquicas reflejan eso.

El problema: los gestores LLM no son lo mismo que los gestores humanos. Un gestor humano tiene priors estables sobre lo que saben sus subordinados. Un gestor LLM vuelve a razonar la organización en cada turno a partir de lo que haya en su contexto. Un desvío mínimo en ese contexto, y todo el árbol asigna mal el trabajo.

## Concepto

### La forma

```
                 Manager
                 ┌─────┐
                 └──┬──┘
           ┌────────┴────────┐
           ▼                 ▼
       Sub-Mgr A         Sub-Mgr B
       ┌─────┐           ┌─────┐
       └──┬──┘           └──┬──┘
         ┌┴──┬──┐          ┌┴──┐
         ▼   ▼  ▼          ▼   ▼
       W1  W2  W3         W4  W5
```

Cada nodo interno planifica, delega y sintetiza. Solo las hojas hacen trabajo.

### Dónde brilla

- **Mapeo claro de la organización.** Si la tarea real es departamental («legal revisa el documento, finanzas revisa el documento, ingeniería revisa el documento, y luego se resume para la dirección»), la jerarquía es explícita.
- **Resumir localmente.** Cada subgestor sintetiza la salida de su equipo antes de que la vea el gestor superior. El gestor superior ve tres resúmenes de subgestores, no quince salidas de trabajadores.

### Dónde falla

Tres modos de fallo que los análisis post-mortem de 2026 siguen encontrando:

1. **Error de asignación de tareas.** El gestor lee el objetivo, alucina una descomposición y delega al subgestor equivocado. Como el subgestor trabaja obedientemente en lo que le asignaron, el error solo aparece en la síntesis superior — a un nivel de distancia del punto donde un humano podría haberlo detectado.
2. **Interpretación errónea de las salidas.** El subgestor devuelve «no se puede verificar la afirmación X». El gestor superior lo resume como «la afirmación X no está confirmada». El significado se desvía en cada nivel.
3. **Bucles de consenso.** Dos subgestores discrepan; el gestor superior les pide reconciliarse; ellos re-delegan hacia abajo; los trabajadores se re-ejecutan; los subgestores devuelven respuestas ligeramente distintas; bucle. El `Process.hierarchical` de CrewAI protege contra esto con límites de pasos, pero el límite en sí es ahora un hiperparámetro.

### La pregunta decisiva

Secuencial (pipeline lineal) frente a jerárquico: ¿tu tarea realmente tiene subequipos independientes, o es un flujo lineal que finge ser un árbol? Si es lo segundo, usa secuencial. Si es lo primero, usa jerárquico pero presupuesta reglas explícitas de reconciliación.

### Implementación con framework de roles

El `Process.hierarchical` de CrewAI conecta un LLM gestor sobre crews especializados. El gestor:

- recibe la tarea de nivel superior,
- asigna subtareas a los crews,
- evalúa las salidas de los crews,
- decide si aceptar, re-delegar o iterar.

Documentación: https://docs.crewai.com/en/introduction (busca «Hierarchical Process» bajo Core Concepts).

### Implementación con framework de grafos

LangGraph usa llamadas anidadas a `create_supervisor`. El supervisor interno tiene su propio grafo; el supervisor externo trata el grafo interno como un nodo opaco. Esto es más limpio que CrewAI para depurar (puedes recorrer cada grafo paso a paso por separado), pero hace más difícil expresar la reconfiguración dinámica del árbol.

Referencia: https://reference.langchain.com/python/langgraph-supervisor.

```figure
swarm-hierarchy-token
```

## Constrúyelo

`code/main.py` ejecuta una jerarquía de 3 niveles:

- gestor superior: divide una tarea en las ramas «ingeniería» y «legal»,
- subgestor de ingeniería: se divide en trabajadores «frontend» y «backend»,
- subgestor legal: un trabajador.

La demo contrasta el happy path (todos están de acuerdo) con un **camino perturbado** en el que la descomposición del gestor superior etiqueta erróneamente «legal» como «finanzas» y observa el error en cascada — el subgestor hace obedientemente trabajo de finanzas, el sintetizador superior reporta hallazgos de finanzas, y la pregunta legal original queda sin respuesta.

Ejecuta:

```
python3 code/main.py
npx tsx code/main.ts
```

La salida muestra ambos caminos con una comparación clara lado a lado de «lo que se pidió» frente a «lo que se entregó».

## Úsalo

`outputs/skill-hierarchy-fitness.md` evalúa si una tarea dada debería usar un supervisor jerárquico, secuencial o plano. Entradas: descripción de la tarea, estructura organizativa, presupuesto de reconciliación. Salida: recomendación de patrón con los modos de fallo específicos contra los que protegerse.

## Ponlo en producción

Si pones en producción la arquitectura jerárquica:

- **Limita la profundidad del árbol a 2.** Con tres niveles, la mayoría de los errores ya queda oculta para la observabilidad.
- **Presupuesto explícito de reconciliación.** Fija un máximo de rondas antes de que el gestor superior deba cerrar una respuesta. Normalmente 2.
- **Procedencia en cada síntesis.** El resumen de cada nodo debe citar qué salidas de hojas lo produjeron.
- **Alerta ante el desvío de descomposición.** Registra la descomposición del gestor en cada paso; haz un diff contra la consulta del usuario. Si la descomposición ya no cubre la consulta, dispara una alerta.

## Ejercicios

1. Ejecuta `code/main.py` y compara el happy path con el camino perturbado. ¿Cuántos niveles de traspaso entre gestores hacen falta antes de que la salida superior diverja por completo de la pregunta del usuario?
2. Añade un tercer nivel (superior → sub → sub-sub → trabajador). Mide con qué frecuencia el camino perturbado se autocorrige frente a cuántas veces diverge por completo a medida que crece la profundidad.
3. Implementa un trabajador «canary» en cada subgestor al que siempre se le hace la pregunta original del usuario sin cambios. Usa la respuesta del canary para detectar el desvío de descomposición. ¿Cómo debería reaccionar el gestor cuando el canary discrepa de la respuesta sintetizada?
4. Lee la documentación de `Process.hierarchical` de CrewAI. Identifica una salvaguarda concreta que CrewAI aplique (límite de pasos, restricción de manager_llm) y describe a qué modo de fallo apunta.
5. Compara los supervisores anidados de LangGraph con el jerárquico de CrewAI. ¿Cuál hace que los bucles de reconciliación sean más baratos de detectar?

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|------------------------|----------------------------|
| Jerárquico | «Patrón de organigrama» | Supervisores sobre supervisores; solo las hojas hacen trabajo. |
| Manager LLM | «El jefe» | El LLM que descompone, asigna y valida en un nodo interno. |
| Desvío de descomposición | «El jefe perdió el hilo» | La división del gestor superior ya no cubre la pregunta original. |
| Bucle de reconciliación | «Reuniones infinitas» | Los subgestores discrepan; el superior re-delega; los trabajadores se re-ejecutan; bucle hasta agotar el presupuesto. |
| Techo de profundidad 2 | «No pases de 2 niveles» | Salvaguarda empírica: con 3+ niveles, la observabilidad colapsa. |
| Pregunta canary | «Ground truth en cada nivel» | Un trabajador al que siempre se le hace la consulta original sin cambios, para detectar el desvío. |
| Cadena de procedencia | «Quién dijo qué» | Trazabilidad desde cada síntesis de vuelta hasta las salidas de hojas que la produjeron. |

## Lecturas adicionales

- [CrewAI introduction — Process.hierarchical](https://docs.crewai.com/en/introduction) — jerárquico de libro de texto con un LLM gestor
- [LangGraph supervisor reference](https://reference.langchain.com/python/langgraph-supervisor) — supervisor anidado mediante `create_supervisor`
- [Anthropic engineering — Research system](https://www.anthropic.com/engineering/multi-agent-research-system) — por qué Anthropic eligió deliberadamente un supervisor plano en lugar de uno jerárquico
- [Cemri et al. — Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657) — taxonomía MAST; la sección sobre fallos de coordinación documenta el desvío de descomposición