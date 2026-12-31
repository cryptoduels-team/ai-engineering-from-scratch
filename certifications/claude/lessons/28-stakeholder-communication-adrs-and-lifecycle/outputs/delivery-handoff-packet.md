---
description: Aprueba un piloto de solo lectura de seis semanas para reducir el ciclo del analista de dos días a seis horas manteniendo un respaldo completo de las fuentes, con reversión definida.
---

# Paquete de entrega y traspaso: asistente de investigación empresarial

## Decisión ejecutiva

Aprueba un piloto de solo lectura de seis semanas para reducir el ciclo del
analista de dos días a seis horas manteniendo un respaldo completo de las
fuentes. Propietario de negocio: operaciones de investigación. El riesgo residual
de confidencialidad requiere aceptación de seguridad.

## ADR

Selecciona un flujo de trabajo determinista de recuperar, ordenar, redactar,
validar y aprobar humanamente. Se rechaza el agente adaptativo porque la ruta es
estable y la autoridad de herramientas no aporta valor medido. Se rechaza la
redacción en una sola llamada porque los fallos de procedencia no se pueden
localizar.

## Índice de contratos

Los contratos de recuperación, afirmación, identidad, error estructurado,
evaluación y traza nombran cada uno una regla de versión, un comportamiento de
fallo, un propietario y un test determinista.

## Preparación operativa

Los paneles de SLO de frescura, latencia P95, calidad de tarea y coste están
activos. Cada alerta tiene propietario y runbook. El propietario de la plataforma
de soporte completó un simulacro de incidente de política obsoleta, desactivó la
ruta y demostró el rollback al índice `v17`.

## Mapa de propiedad

Operaciones de investigación es responsable del resultado; operaciones de conocimiento
es responsable de la frescura de las fuentes; identidad es responsable de los permisos;
calidad es responsable de las etiquetas y los umbrales; SRE es responsable del entorno de ejecución;
seguridad aprueba los controles de confidencialidad; producto es responsable de la
comunicación con el usuario.

## Condición de reversión

La reversión se activa si el P95 supera los 20 segundos durante dos ventanas, la
tasa de afirmaciones sin respaldo supera el 1 por ciento, la carga del revisor
supera los ocho minutos por informe o el flujo de trabajo requiere descubrimiento
no modelado en más del 20 por ciento de las tareas.
