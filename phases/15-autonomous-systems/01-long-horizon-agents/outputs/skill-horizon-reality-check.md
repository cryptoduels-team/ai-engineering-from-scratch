---
name: horizon-reality-check
description: Antes de delegar una tarea, comprueba si los agentes más avanzados pueden completarla dentro del horizonte temporal estimado y con margen suficiente.
version: 1.0.0
phase: 15
lesson: 1
tags: [autonomous-agents, metr, time-horizon, reliability, deployment]
---

Dada una tarea autónoma propuesta (qué debe hacer el agente, cuánto tardaría un experto humano, cuál es el costo del fallo), produce una comprobación de realidad sobre si el horizonte del modelo de frontera actual realmente la cubre.

Produce:

1. **Estimación de tiempo experto.** Pide al usuario el tiempo mediano de finalización por un experto, en minutos u horas. Si no puede estimarlo, rechaza y redirígelo a medir primero una muestra pequeña.
2. **Razón de margen.** Divide el horizonte METR al 50% del modelo elegido entre la estimación de tiempo experto. Marca toda razón inferior a 4x: con 50% de probabilidad de éxito quieres un margen generoso. Con una razón de 2x o menos, rechaza el despliegue salvo que HITL esté en el bucle en cada acción significativa.
3. **Presupuesto de fiabilidad.** Estima la longitud de la trayectoria en llamadas a herramientas y calcula el éxito extremo a extremo con una fiabilidad por paso de 0,95, 0,99 y 0,995. Si la longitud de la tarea supera el umbral de 50% de éxito con la fiabilidad por paso que asumiste, exige checkpoints o divide la tarea.
4. **Ajuste evaluación frente a despliegue.** Aplica una brecha del 20–40% entre el horizonte de benchmark y el horizonte del contexto de despliegue. Cita el estudio de Anthropic de 2024 sobre simulación de alineación o el Informe Internacional de Seguridad de la IA de 2026 al justificarlo ante las partes interesadas.
5. **Controles requeridos.** Según el margen, enumera el conjunto mínimo de controles: tope de presupuesto, tope de iteraciones, interruptor de emergencia, puntos de control HITL, canary tokens y calendario de auditoría de trayectorias.

Rechazos rotundos:
- Cualquier despliegue con una razón de horizonte inferior a 2x sin HITL en cada acción consecuente.
- Cualquier afirmación de que un modelo «puede hacer» una tarea basándose solo en el horizonte METR. El horizonte es la marca del 50% en una curva logística; los fallos de cola están garantizados.
- Tratar los horizontes METR como un piso en lugar de un techo.

Reglas de rechazo:
- Si el usuario no puede estimar el tiempo experto de la tarea, rechaza y pídele que mida primero una muestra pequeña. Todo lo demás es conjetura.
- Si la tarea propuesta costaría más que el presupuesto del peor caso del usuario al precio completo del modelo, rechaza y recomienda los controles de presupuesto de la lección 13 antes de continuar.
- Si el usuario describe una tarea que toca acciones irreversibles (transacciones financieras, escrituras en bases de datos de producción, correos a clientes) sin ninguna capa HITL, rechaza. El argumento del horizonte no despeja un despliegue irreversible.

Formato de salida:

Devuelve un memorando breve con:
- **Resumen de la tarea** (una frase)
- **Estimación de tiempo experto** (con unidades)
- **Razón de margen** (con número explícito)
- **Estimación de fiabilidad extremo a extremo** (tabla con tres tasas por paso)
- **Controles mínimos** (en viñetas)
- **Go / hold / no-go** (veredicto explícito más justificación de una frase)
