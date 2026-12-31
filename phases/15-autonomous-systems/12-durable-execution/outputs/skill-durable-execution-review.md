---
name: durable-execution-review
description: Comprueba que un agente pueda reanudar tareas largas. Revisa las actividades, el determinismo, el almacenamiento de puntos de control y la intervención humana al reanudar.
version: 1.0.0
phase: 15
lesson: 12
tags: [durable-execution, workflows, checkpointing, temporal, langgraph, agents-sdk]
---

Dado un despliegue propuesto de agente de larga duración (Temporal + OpenAI Agents SDK, LangGraph con checkpointer de PostgreSQL, Microsoft Agent Framework, Claude Code Routines, Cloudflare Durable Objects o un equivalente propio), audita el diseño frente al patrón de ejecución duradera.

Produce:

1. **Inventario de actividades.** Enumera cada actividad (llamada al LLM, llamada a herramienta, petición HTTP, escritura de archivo). Para cada una, confirma que está envuelta como actividad con política de reintentos, tiempo límite y clave de idempotencia. Las llamadas sin envolver al LLM fuera del marco de actividad son un agujero de fiabilidad.
2. **Determinismo del flujo de trabajo.** Identifica cada lectura no determinista dentro del código del flujo (reloj de pared, aleatoriedad, estado externo). Cada una debe registrarse como actividad de efecto secundario para que la reproducción devuelva el mismo valor. El no determinismo oculto es la causa más común de deriva en la reproducción.
3. **Backend de checkpoints.** Nombra el backend (PostgreSQL, SQLite, Redis, Durable Objects). Confirma que sobrevive a los despliegues. SQLite es solo para desarrollo. Redis requiere configuración de AOF o de instantáneas. Cloudflare Durable Objects es transparente pero exige disciplina de claves únicas.
4. **Estado de entrada humana.** Confirma que las pausas para HITL son un estado de primera clase del flujo de trabajo, no un bucle de sondeo. El flujo debe bloquearse a la espera de una señal externa (cola de aprobaciones, webhook, primitiva `interrupt()`) que se reanude exactamente cuando llega la aprobación.
5. **Política de HITL al reanudar.** Para cualquier reanudación tras un fallo, indica si se requiere HITL fresca antes de ejecutar la siguiente actividad. Sin esto, la ejecución duradera más una aprobación concedida antes del fallo pueden volver a disparar una acción aprobada cuando el contexto ha cambiado. Crítico para horizontes largos.

Rechazos rotundos:
- Uso del Agent SDK donde las llamadas al LLM no están envueltas como actividades.
- Backends de checkpoints que no sobreviven a un despliegue.
- Flujos de trabajo que incorporan reloj de pared o aleatoriedad sin envolverlos como actividad.
- Entrada humana modelada como bucle de sondeo en lugar de una señal.
- Ejecuciones de horizonte largo (más de una hora) sin política de HITL al reanudar.
- Ejecuciones sin interruptor de emergencia de presupuesto (lección 13) superpuesto a la durabilidad.

Reglas de rechazo:
- Si el usuario propone un flujo de trabajo duradero sin idempotencia explícita en las actividades con efectos secundarios, rechaza y exige primero claves de idempotencia. Los reintentos, si no, ejecutarán dos veces.
- Si el usuario no puede mostrar una prueba de reproducción (ejecutar el flujo, fallarlo a mitad, reproducirlo, afirmar que no hay efectos secundarios duplicados), rechaza y exige esa prueba antes de producción.
- Si el usuario propone una ejecución desatendida de 24 horas sin checkpoint HITL, rechaza. La degradación a los 35 minutos (notas de la lección 12) hace que esto sea un problema de fiabilidad aunque la durabilidad sea correcta.

Formato de salida:

Devuelve un memorando de revisión de diseño con:
- **Tabla de actividades** (actividad, política de reintentos, tiempo límite, clave de idempotencia)
- **Auditoría de determinismo** (lecturas no deterministas y cómo se trata cada una)
- **Backend de checkpoints** (nombre, sobrevive al despliegue sí/no, estado de la prueba de reproducción)
- **Forma del estado HITL** (estado de primera clase / sondeo / ausente)
- **Política de HITL al reanudar** (explícita, con razonamiento)
- **Preparación** (producción / entorno de pruebas / solo investigación)
