# Patrones de orquestación: Supervisor, Swarm, Hierarchical

> Cuatro patrones de orquestación se repiten en los frameworks de 2026: supervisor-worker, swarm / peer-to-peer, hierarchical y debate. La guía de Anthropic: «Consiste en construir el sistema adecuado para sus necesidades». Empiece simple; añada topología solo cuando un único agente más cinco patrones de workflow resulte insuficiente.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 12 (Patrones de workflow), Fase 14 · 25 (Debate multiagente)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Nombrar los cuatro patrones de orquestación recurrentes y cuándo encaja cada uno.
- Describir la recomendación de LangChain 2026: supervisión basada en llamadas a herramientas vs bibliotecas de supervisor.
- Explicar la regla de Anthropic de «construir el sistema adecuado» y cómo condiciona la elección de topología.
- Implementar los cuatro en stdlib contra un LLM común con guion.

## El problema

Los equipos recurren a lo «multiagente» antes de que lo necesiten. Cuatro patrones se repiten en todos los frameworks; una vez que puede nombrarlos, puede elegir el adecuado — u omitir la topología por completo.

## El concepto

### Supervisor-worker

- Un LLM de enrutamiento central despacha a agentes especialistas.
- Decide: volver a sí mismo, transferir a un especialista o terminar.
- Los especialistas no se comunican entre sí; todo el enrutamiento pasa por el supervisor.

Frameworks: LangGraph `create_supervisor`, orchestrator-workers de Anthropic, CrewAI Hierarchical Process.

**Recomendación de LangChain 2026:** haz la supervisión mediante llamadas a herramientas directas en lugar de `create_supervisor`. Da un control más fino de la ingeniería de contexto — tú decides exactamente qué ve cada especialista.

### Swarm / peer-to-peer

- Los agentes se transfieren el control directamente mediante una superficie de herramientas compartida.
- Sin enrutador central.
- Menor latencia que el supervisor (menos saltos).
- Más difícil de razonar (sin un único punto de control).

Frameworks: la topología swarm de LangGraph, handoffs del OpenAI Agents SDK (cuando todos los agentes pueden transferir a todos los demás).

### Hierarchical

- Supervisores que gestionan subsupervisores que gestionan trabajadores.
- Se implementa como subgrafos anidados en LangGraph; crews anidados en CrewAI.
- Escala a grandes poblaciones de agentes a costa de complejidad operativa.

Cuándo se necesita: cuando el presupuesto de contexto de un solo supervisor no alcanza para contener las descripciones de todos los especialistas.

### Debate

- Proponentes en paralelo + crítica cruzada iterativa (Lección 25).
- No es orquestación propiamente dicha — más bien verificación — pero aparece como una opción de topología en los frameworks.

### Crews autónomos vs flujos deterministas

CrewAI formaliza dos modos de despliegue:

- **Flow** para automatización determinista dirigida por eventos (punto de partida recomendado para producción).
- **Crew** para colaboración autónoma basada en roles.

Esto es ortogonal a los cuatro patrones anteriores, pero se mapea a la topología: Flow es típicamente supervisor o jerárquico; Crew es típicamente supervisor con un enrutador LLM.

### La guía de Anthropic

«El éxito en el ámbito de los LLM no consiste en construir el sistema más sofisticado. Consiste en construir el sistema adecuado para sus necesidades.»

Orden de decisión:

1. Un solo agente + patrones de workflow (Lección 12) — empiece aquí.
2. Supervisor-worker — cuando tiene 2-4 especialistas.
3. Swarm — cuando la latencia importa más que la claridad del razonamiento.
4. Hierarchical — solo cuando el presupuesto de contexto del supervisor falla.
5. Debate — cuando la precisión importa más que el costo.

### Dónde falla este patrón

- **Pensar primero en la topología.** «Necesitamos multiagente» antes de identificar qué problema resuelve lo multiagente.
- **Transferencias que rebotan en el swarm.** A -> B -> A -> B. Use contadores de saltos.
- **Jerarquía falsa.** Tres capas porque «enterprise»; dos equipos reales. Colapso.

```figure
orchestration-pattern
```

## Constrúyalo

`code/main.py` implementa los cuatro patrones en stdlib contra un LLM con guion:

- `Supervisor` — enrutador central.
- `Swarm` — peer-to-peer con transferencias directas.
- `Hierarchical` — supervisores de supervisores.
- `Debate` — proponentes en paralelo + crítica.

Cada patrón maneja la misma tarea de tres intenciones (reembolso / bug / ventas). Las formas de las trazas difieren.

Ejecútelo:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida: traza por patrón + recuento de operaciones. El supervisor es el más limpio; el swarm, el más corto; el jerárquico, el más profundo; el debate, el más caro.

## Úselo

- **LangGraph** para supervisor y jerárquico (subgrafos anidados).
- **OpenAI Agents SDK** para handoffs como herramientas (con forma de supervisor).
- **CrewAI Flow** para producción determinista.
- **A medida** para debate o cuando quiera un control exacto.

## Sáquelo a producción

`outputs/skill-orchestration-picker.md` elige una topología y la implementa.

## Ejercicios

1. Convierta un supervisor-worker en un swarm eliminando el enrutador. ¿Qué se rompe? ¿Qué mejora?
2. Añada un contador de saltos al swarm: rechace después de 3 transferencias. ¿Detecta el rebote A->B->A?
3. Construya un sistema jerárquico de dos niveles para un dominio de 12 especialistas. ¿Dónde falla el presupuesto de contexto sin anidamiento?
4. Perfile los cuatro patrones con una carga de trabajo con forma de producción. ¿Cuál gana en qué métrica (latencia, costo, precisión, depurabilidad)?
5. Lea la entrada «Building Effective Agents» de Anthropic. Mapee cada uno de sus flujos de producción a uno de los cuatro. ¿Hay alguno que no se mapee de forma limpia?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|------------------------|
| Supervisor-worker | «Enrutador + especialistas» | Un LLM central despacha a especialistas; no se comunican entre sí |
| Swarm | «Peer-to-peer» | Transferencias directas mediante herramientas compartidas; sin enrutador central |
| Hierarchical | «Supervisores de supervisores» | Subgrafos anidados para grandes poblaciones |
| Debate | «Proponente + crítica» | Proponentes en paralelo, crítica cruzada (Lección 25) |
| Supervisión basada en llamadas a herramientas | «Supervisor sin biblioteca» | Implementar el supervisor como llamadas directas a herramientas para controlar el contexto |
| Crew | «Equipo autónomo» | El modo de colaboración basada en roles de CrewAI |
| Flow | «Workflow determinista» | El modo de producción dirigido por eventos de CrewAI |

## Lecturas adicionales

- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents) — cinco patrones + agente vs workflow
- [Visión general de LangGraph](https://docs.langchain.com/oss/python/langgraph/overview) — supervisor, swarm, hierarchical
- [Documentación de CrewAI](https://docs.crewai.com/en/introduction) — Crew vs Flow
- [Du et al., Society of Minds (arXiv:2305.14325)](https://arxiv.org/abs/2305.14325) — patrón de debate