---
description: La guía raíz contiene propósito, estructura, comandos canónicos, límite de seguridad y enlaces; las guías de API, migración y documentación quedan en su alcance de ruta.
---

# Auditoría del alcance de configuración: servicio Python

## Jerarquía de instrucciones

La guía raíz contiene propósito, estructura, comandos canónicos, límite de
seguridad y enlaces. Las guías de API, migración y documentación permanecen en
el alcance de ruta.

## Fixtures de reglas por ruta

El fixture allow de API `src/api/orders.py` carga la guía de contrato y
autorización. El fixture deny `docs/orders.md` no lo hace. Los fixtures de
migración prueban que la guía de solo adición se carga únicamente bajo
`migrations/**`.

## Skill y comando

La Skill migration-review empaqueta la recopilación reutilizable de evidencia.
El comando explícito ADR heredado sigue siendo compatible, pero los
procedimientos nuevos de varios pasos usan una Skill para que los archivos de
apoyo se carguen a demanda. Ninguno concede autorización.

## Paquete de Skill

`migration-review-skill/SKILL.md` define una descripción de activación y una
concesión estrecha de `allowed-tools`. Deriva la evidencia detallada a
`references/review-checklist.md` y valida cada argumento con
`scripts/check_scope.py`. La concesión preaprueba ese checker empaquetado para
el turno de invocación; no restringe todas las demás herramientas ni anula las
reglas deny.

## Contrato de subagente

`/agents` registra un auditor de migración con herramientas de solo lectura,
`maxTurns: 10` e `isolation: worktree` cuando se solicitan ediciones. Su
respuesta contiene `status`, `evidence`, `blockers` y `next_step`. Se detiene en
el límite de turnos y reporta un obstáculo en vez de afirmar éxito o ampliar el
alcance.

## Distribución de plugins

Las Skills y los agentes de proyecto se confirman bajo `.claude/`. Las fuentes
y los valores predeterminados de los plugins compartidos viven en
`.claude/settings.json` mediante `extraKnownMarketplaces` y `enabledPlugins`,
con confianza de carpeta y revisión. La configuración gestionada por la
organización restringe los marketplaces permitidos y los permisos no
negociables. Las versiones y la reversión se registran antes del despliegue.

## Hooks

Un hook determinista previo a la escritura bloquea rutas fuera del alcance
declarado. Un hook posterior a la edición formatea solo los archivos cambiados.
Un hook previo al comando bloquea la impresión de secretos y las operaciones
destructivas. Una decisión estructurada de `PreToolUse` usa salida 0 con JSON;
un hook con salida 2 escribe su motivo de bloqueo en stderr y no imprime JSON.
Un hook de `PermissionRequest` usa su propia forma de decisión anidada.

## CI headless

El CI parte de un checkout limpio con configuración de proyecto versionada,
herramientas de revisión de solo lectura, entorno de ejecución acotado, hallazgos
estructurados y tests deterministas separados. Nunca hereda una sesión
interactiva. Según lo verificado el 2026-08-09, la revisión gestionada de código
es una vista previa de investigación para Team y Enterprise; informa hallazgos
sin reemplazar las puertas. La automatización del repositorio usa
`anthropics/claude-code-action@v1` con permisos de workflow y herramientas
explícitos.

## Remediación

Los IDs de hallazgo estables, la evidencia original, el diff actual, los tests y
las reglas de aceptación se pasan a la revisión de remediación. Las preferencias
locales quedan excluidas.
