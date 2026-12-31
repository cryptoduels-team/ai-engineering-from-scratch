---
description: Selecciona un flujo de trabajo determinista de recepción, segmentación, recuperación versionada, análisis, revisión independiente de evidencia y aprobación legal, con puertas duras de seguridad.
---

# ADR: patrón de revisión de contratos

## Decisión

Selecciona un flujo de trabajo determinista: recepción, segmentación,
recuperación versionada, análisis, revisión independiente de evidencia,
generación de redlines y aprobación del asesor legal. Propietario: arquitectura
de tecnología legal.

## Puntuaciones de candidatos

La llamada aumentada es la más rápida, pero pierde el aislamiento de fallos. El
flujo de trabajo lidera en seguridad, auditabilidad y latencia predecible. El
agente adaptativo solo lidera en ramificación no modelada. La revisión
multiagente añade independencia, pero no autoridad de escritura.

## Puertas duras

La autorización, el aislamiento entre tenants, la procedencia de la fuente y la
seguridad no pueden promediarse contra la comodidad. Cualquier conclusión
material sin respaldo bloquea al candidato.

## Rutas de fallo

Un timeout de recuperación devuelve evidencia parcial y ningún redline. Un
conflicto de políticas se deriva al asesor legal. Un esquema inválido recibe una
reparación dirigida. Una caída de herramienta usa la cola de revisión manual. El
rollback restaura el índice y la versión del flujo de trabajo anteriores.

## Alternativas rechazadas

Rechaza una llamada aumentada gigante porque las responsabilidades y la evidencia
se colapsan. Rechaza un agente de ejecución adaptativo porque el proceso es
conocido y las acciones requieren autoridad humana.

## Condición de reversión

Reconsidera el flujo de trabajo si más del 20 por ciento de los casos aceptados
requieren descubrimiento de evidencia seguro y no modelado, y un agente evaluado
mejora el éxito sin romper el coste, la latencia ni las puertas duras. El
propietario de la arquitectura aprueba la reversión.
