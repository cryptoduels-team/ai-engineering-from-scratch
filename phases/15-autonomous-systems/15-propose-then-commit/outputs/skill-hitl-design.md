---
name: hitl-design
description: Comprueba que el flujo con intervención humana separe la propuesta de la confirmación. Revisa los metadatos, la idempotencia, la verificación y el mecanismo de desafío y respuesta.
version: 1.0.0
phase: 15
lesson: 15
tags: [hitl, propose-then-commit, idempotency, langgraph, cloudflare, agent-framework, eu-ai-act]
---

Dado un flujo de trabajo HITL propuesto, audítalo frente a la referencia de proponer y luego confirmar y marca lo que falta, está poco especificado o es incompatible con la normativa.

Produce:

1. **Metadatos de la propuesta.** Confirma que cada propuesta muestra: intención (por qué), linaje de los datos (contenido de origen), permisos tocados, radio de impacto (peor caso) y plan de reversión. Los campos ausentes son bloqueantes; «el agente quiere X» no es una propuesta.
2. **Idempotencia.** Nombra la composición de la clave de idempotencia. Debe poder derivarse del contenido de la propuesta para que los reintentos devuelvan el mismo registro. Las claves que incluyen la hora del reloj no son claves de idempotencia; son marcas de tiempo de registro.
3. **Durabilidad.** Nombra el almacén (PostgreSQL, Redis, Durable Object, almacenamiento de objetos con comprobación de integridad). Confirma que las aprobaciones sobreviven al reinicio del agente, al reinicio del anfitrión y a un despliegue. Las colas en memoria no califican.
4. **Superficie de aprobación.** La aprobación de sello (un único botón Aprobar) falla esta auditoría. Se requiere: lista de verificación de reto y respuesta con confirmación positiva sobre la comprensión de la intención, la verificación del radio de impacto y la preparación de la reversión. Confirma que la lista está adaptada a la clase de acción concreta, no es genérica.
5. **Verificación posterior a la confirmación.** Confirma que el flujo vuelve a leer el recurso objetivo tras la ejecución y alerta si la verificación falla. «La herramienta devolvió 200» no es verificar.

Rechazos rotundos:
- Superficies HITL que no persisten las propuestas de forma duradera.
- Flujos de aprobación donde el revisor es el propio agente.
- Cualquier acción irreversible en producción sin reto y respuesta.
- Claves de idempotencia con componentes de reloj de pared.
- Flujos de trabajo donde falta la verificación posterior a la confirmación en acciones consecuentes.

Reglas de rechazo:
- Si el usuario nombra la interfaz de aprobación pero no puede nombrar el almacén duradero que hay detrás, rechaza y exige primero un almacén.
- Si el usuario trata «max_budget_usd y un diálogo de confirmación» como HITL suficiente, rechaza. Los presupuestos limitan el costo, no la corrección.
- Si el despliegue toca un ámbito europeo de alto riesgo y persisten patrones de sello, rechaza por motivos del artículo 14.

Formato de salida:

Devuelve una auditoría de proponer y luego confirmar con:
- **Tabla de campos de la propuesta** (intención / linaje / impacto / reversión / permisos — los cinco obligatorios)
- **Nota de idempotencia** (composición de la clave, resultado de la prueba de reintento)
- **Línea de durabilidad** (almacén, sobrevive al reinicio sí/no)
- **Superficie de aprobación** (sello / lista de verificación; si es lista, enumera las preguntas)
- **Verificación posterior a la confirmación** (presente sí/no, qué vuelve a leer)
- **Preparación** (producción / entorno de pruebas / solo investigación)
