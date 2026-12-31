---
name: migration-review
description: Revisa archivos de migración de base de datos cuando un cambio añade o modifica rutas bajo migrations/. Úsalo antes del merge para recopilar evidencia de avance, reversión, bloqueo y seguridad de datos.
allowed-tools: Read Grep Glob Bash(python3 ${CLAUDE_SKILL_DIR}/scripts/check_scope.py *)
---

# Revisión de migración

Revisa solo los archivos de migración nombrados en `$ARGUMENTS` y el código
necesario para verificar su compatibilidad. Esta Skill no autoriza aplicar una
migración.

1. Ejecuta `python3 ${CLAUDE_SKILL_DIR}/scripts/check_scope.py $ARGUMENTS`.
2. Detente si el checker rechaza alguna ruta fuera de `migrations/`.
3. Lee [references/review-checklist.md](references/review-checklist.md).
4. Inspecciona cada archivo aceptado y sus supuestos de esquema.
5. Informa el comportamiento hacia delante, los límites de reversión, el riesgo
   de bloqueo, el riesgo por volumen de datos, la evidencia de verificación y
   los bloqueadores sin resolver.

Devuelve estos encabezados: `Scope`, `Evidence`, `Risks`, `Rollback`,
`Blockers` y `Decision`. Usa `Decision: blocked` siempre que falte evidencia
requerida.

El checker empaquetado es [scripts/check_scope.py](scripts/check_scope.py). La
entrada `allowed-tools` preaprueba solo ese comando para el turno de
invocación; no elimina otras herramientas ni reemplaza las reglas de permiso del
proyecto.
