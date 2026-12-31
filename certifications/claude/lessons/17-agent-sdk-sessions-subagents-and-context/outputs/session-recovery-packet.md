---
description: Migra el cliente HTTP sin cambios de comportamiento público, acotado a `src/client.py` y `tests/test_client.py`, con estado durable y revisión aislada.
---

# Paquete de recuperación de sesión: migración del cliente

## Objetivo y alcance

Migrar el cliente HTTP sin cambios de comportamiento público. El alcance es
`src/client.py` y `tests/test_client.py`; el despliegue y las escrituras
externas están bloqueados.

## Estado durable

El manifiesto `migration-v2` registra la rama actual, la versión de
dependencia, el estado de la tarea, el hash de archivo `4cc0-demo`, 12 tests
aprobados, un caso de timeout bloqueado y los IDs de artefactos. El historial de
conversación no es autoritativo.

## Revalidación

Revalida la rama, el comportamiento de la dependencia, el hash de archivo, los
tests focalizados y la aprobación actual antes de la siguiente edición. Una
dependencia cambiada invalida el plan anterior.

## Reconciliación de efectos secundarios

La llamada a herramienta `write-018` tiene un resultado desconocido. Compara el
hash persistido antes de reintentar. Reutiliza la clave de idempotencia
`migration-client-v2-write-018`; nunca emitas una nueva identidad de escritura
hasta que la reconciliación esté completa.

## Presupuesto de contexto

Un 20 por ciento contiene el objetivo y las restricciones, un 20 por ciento el
estado actual del manifiesto, un 45 por ciento la evidencia relevante para la
decisión y un 15 por ciento el contrato de salida. Los logs sin procesar
permanecen detrás de referencias a artefactos.

## Revisión independiente

Un revisor aislado recibe el diff, los requisitos, los tests y la rúbrica.
Devuelve complete, partial o blocked con evidencia y sin la transcripción de la
implementación.
