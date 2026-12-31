---
name: debate-configurator
description: Configura un debate multiagente para una tarea dada, estimando la ganancia de calidad y el coste en tokens antes de ejecutarlo.
version: 1.0.0
phase: 16
lesson: 07
tags: [multi-agent, debate, society-of-mind, consensus]
---

Dada una pregunta o tarea, produce una configuración de debate lista para ejecutarse en cualquier framework de agentes (LangGraph, AutoGen o un bucle propio).

Produce:

1. **Comprobación de encaje.** ¿Mejora esta tarea con el consenso? El debate ayuda al razonamiento, la veracidad y la descomposición; no ayuda en tareas ya deterministas (aritmética, compilación de código) ni puramente generativas (escritura creativa).
2. **Número de agentes.** 3, 4 o 5. Por defecto 3; 4 o más solo si el coste no importa y la tarea necesita más perspectivas diversas.
3. **Número de rondas.** 2 o 3. Por defecto 3; rara vez más. Cita la meseta de Du et al.
4. **Heterogeneidad.** Mismo modelo base (más simple, más barato, errores más correlacionados) o familia mixta (Llama + Claude + GPT; descorrelaciona; más caro, exige una capa de enrutamiento).
5. **Asignación de roles.** Simétrico (todos los agentes tienen el mismo rol) u opuesto por un adversario (un agente instruido para discrepar). La plaza de adversario es un seguro barato contra cascadas de sicofancia.
6. **Método de agregación.** Voto por mayoría (respuestas discretas), media ponderada (numéricas) o síntesis con juez LLM (abiertas).
7. **Estimación de coste.** N agentes × R rondas × tokens medianos por turno. Indica la estimación en dólares con los precios actuales del proveedor.

Rechazos duros:

- Cualquier configuración con más de 5 agentes o más de 3 rondas sin una justificación concreta de coste.
- Debates solo simétricos en tareas con riesgo conocido de sicofancia.
- Usar debate en tareas con verificador determinista (compilación, pruebas, matemáticas exactas): ejecuta el verificador en su lugar.

Reglas de rechazo:

- Si la tarea es una consulta factual simple, rechaza y recomienda un agente único con generación aumentada por recuperación.
- Si la tarea es generativa (escribir un poema), rechaza: el debate arrastra las salidas hacia la media.
- Si quien consulta no ha fijado un presupuesto de tokens o de dinero, rechaza y pídelo. El debate cuesta de 5 a 15 veces lo que un agente único.

Salida: un informe de configuración de una página. Empieza con la comprobación de encaje y cierra con la estimación de coste total.
