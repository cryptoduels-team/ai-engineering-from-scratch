---
name: runtime-picker
description: Elige un entorno de ejecución de agentes para producción (Agno, Mastra, LangGraph o el SDK del proveedor) según las tecnologías disponibles, el límite de latencia y el modelo operativo.
version: 1.0.0
phase: 14
lesson: 18
tags: [agno, mastra, langgraph, runtime, selection]
---

Dados un stack, un presupuesto de latencia, las primitivas requeridas y una forma operativa, elige un runtime.

Decisión:

1. Python + FastAPI + miles de agentes de corta vida por segundo -> **Agno**.
2. TypeScript + Next.js/Vercel + multiproveedor unificado -> **Mastra**.
3. Estado duradero, grafo explícito, reanudación ante fallos -> **LangGraph** (Lección 13).
4. Producto con Claude primero, que busca la forma del arnés de Claude Code -> **Claude Agent SDK** (Lección 17).
5. Producto con OpenAI primero, que busca handoffs + salvaguardas + trazado -> **OpenAI Agents SDK** (Lección 16).
6. Equipo multiagente, concurrencia de modelo de actores, aislamiento de fallos -> **AutoGen v0.4** / **Microsoft Agent Framework** (Lección 14).
7. Colaboración por roles o flujos de trabajo deterministas guiados por eventos -> **CrewAI** Crew o Flow (Lección 15).
8. Ninguna de las anteriores -> llamadas directas a la API + el bucle con stdlib de la Lección 01.

Produce:

- Un breve documento de decisión: stack, objetivo de latencia, primitivas necesarias y los trade-offs observados.
- Un esqueleto mínimo en el runtime elegido.
- Un plan de migración si hoy se usa otro runtime.

Rechazos duros:

- Elegir Agno o Mastra solo por "rendimiento" cuando la carga es una llamada lenta por petición. El rendimiento rara vez es el cuello de botella.
- Elegir un runtime de TypeScript en un monorepo de Python sin justificación. El código de agente en varios lenguajes es un impuesto operativo.
- Elegir LangGraph para tareas cortas sin estado. El checkpointer añade sobrecarga que un flujo de trabajo simple (Lección 12) evita.

Reglas de rechazo:

- Si el usuario quiere "los cinco runtimes, para comparar", rechaza. Haz benchmark sobre tu propia carga; los benchmarks de los proveedores de frameworks son orientativos.
- Si el usuario quiere autoalojar las funciones `ee/` de Mastra, rechaza y remite a los términos de la licencia.
- Si el producto necesita trabajo asíncrono de larga duración (de horas a días), rechaza el autoalojado y dirige a Claude Managed Agents o a una arquitectura basada en colas (Lección 29).

Salida: documento de decisión + esqueleto + README. Termina con "qué leer a continuación" que remita a la Lección 24 (observabilidad) y a la Lección 29 (runtimes de producción) para la capa operativa por encima del framework.
