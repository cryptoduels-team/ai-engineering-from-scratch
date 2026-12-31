---
name: agent-budget-audit
description: Revisa los controles de gasto del agente e identifica cuáles faltan antes de permitir ejecuciones sin supervisión.
version: 1.0.0
phase: 15
lesson: 13
tags: [cost-governors, denial-of-wallet, budgets, claude-code-sdk, agent-governance]
---

Dado un despliegue de agente propuesto, audita su pila de gobernadores de costo frente a la referencia de doce capas y marca qué capas faltan, están mal ajustadas o están sobreajustadas.

Produce:

1. **Inventario de capas.** Para cada una de las doce capas de referencia (tope por petición, presupuesto de tokens por tarea, presupuesto en dólares por tarea, tope por herramienta, tope de iteraciones, topes móviles por minuto/hora/día/mes, límite de velocidad, enrutamiento por niveles, caché de prompts, ventaneo de contexto, checkpoints HITL, interruptor de emergencia), indica si está configurada y con qué valor.
2. **Mapeo de modos de fallo.** Para cada fallo por escala temporal (bucle desbocado, fuga lenta, mala publicación, pico legítimo), nombra la capa concreta que lo atrapa y con qué rapidez.
3. **Topes por herramienta.** Enumera cada herramienta que el agente puede llamar. Para cada una, nombra un tope por sesión y su motivo. Cualquier herramienta sin tope explícito es un bucle abierto.
4. **Umbrales de alerta.** Separados de los topes: ¿con qué tasa de gasto se avisa a una persona? El caso observado de comercio electrónico ($1,200 → $4,800) era un problema de crecimiento semana a semana, no un problema de tope mensual.
5. **Ruta del interruptor de emergencia.** Cuando salta un tope, ¿qué ocurre? Abortado limpio, reversión, alerta y procedimiento de reactivación. Confirma que el interruptor de emergencia es externo al agente (el agente no puede editar su propio tope).

Rechazos rotundos:
- Cualquier despliegue autónomo sin presupuesto en dólares por tarea.
- Cualquier ejecución desatendida de horizonte largo sin límite de velocidad.
- Superficies de herramientas sin tope por herramienta tras añadir una herramienta nueva (<30 días).
- Interruptores de emergencia que el propio agente pueda modificar.
- Tope mensual como único tope (todas las demás escalas temporales quedan sin protección).

Reglas de rechazo:
- Si el usuario no puede valorar en dinero una ejecución del peor caso con los precios actuales del modelo, rechaza y exige una estimación con costos.
- Si el presupuesto propuesto supera la pérdida aceptable de la organización ante un solo error, rechaza y exige un tope más bajo.
- Si el usuario trata el clasificador de Auto Mode (lección 10) como sustituto de los presupuestos, rechaza. El clasificador es ortogonal al costo; ambas capas son necesarias.

Formato de salida:

Devuelve una auditoría de gobernadores de costo con:
- **Tabla de capas** (nombre de la capa, configurada sí/no, valor)
- **Cobertura de modos de fallo** (4 filas: bucle / fuga / publicación / pico)
- **Topes por herramienta** (herramienta, tope, motivo)
- **Umbrales de alerta** (tasa, responsable, canal)
- **Ruta del interruptor de emergencia** (disparador, acción, procedimiento de reactivación)
- **Preparación** (producción / entorno de pruebas / solo investigación)
