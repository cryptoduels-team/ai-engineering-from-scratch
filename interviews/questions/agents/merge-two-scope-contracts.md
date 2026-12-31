---
id: merge-two-scope-contracts
title: Two scope contracts apply to one diff, define the merge
card: agents
kind: design
level: 4
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design, design-review]
tags: [scope-contract, least-privilege, merge-semantics, egress, time-budget]
minutes: 15
lessons: [phases/14-agent-engineering/36-scope-contracts]
manuals: []
practice: []
cheatsheet: [agent-workbench-ops]
related: [agents/a-login-fix-touched-five-files, agents/safe-actions-harmful-trajectory]
updated: 2026-11-03
---

Un repositorio tiene un contrato de scope de proyecto completo, y cada tarea agrega el suyo. El verificador hoy lee el archivo que encuentra primero. Escribe la regla de merge para cada campo de modo que el resultado sea mecánico, revisable, y nunca más laxo que cualquiera de las dos entradas.

## Respuesta corta

Merge por mínimo privilegio. Intersecta los globs permitidos, para que una ruta deba estar permitida por ambos contratos, y une los globs prohibidos, para que cualquiera de los dos contratos pueda prohibir una ruta. Toma el presupuesto de tiempo menor, acumula las aprobaciones requeridas, y trata la allowlist de egreso con tres estados: sin definir cede al otro lado, dos listas se intersectan, y una lista vacía se queda en deny-all. Escribe la regla en el esquema del contrato para que el verificador y el revisor apliquen el mismo merge.

## Respuesta completa

### Las reglas por campo

| Campo | Merge | Razón |
|---|---|---|
| `allowed_files` | Intersección | Ambos contratos deben permitir la escritura |
| `forbidden_files` | Unión | Cualquiera de los dos contratos puede prohibir |
| `time_budget_minutes` | Mínimo | Gana el reloj más estricto |
| `approvals_required` | Unión | Un visto bueno exigido por cualquiera es exigido por el merge |
| `network_egress` | Ver abajo | Tres estados, con deny-all absorbiendo |
| `acceptance_criteria` | Unión | Toda prueba exigida por cualquiera debe correr |
| `rollback_plan` | Se conservan ambos | El operador necesita cada runbook |

### La regla de egreso completa

`network_egress` tiene tres estados. `None` significa que este contrato no aplica enforcement. `[]` significa denegar todo. Una lista significa una allowlist. Bajo merge, `None` cede al otro lado, dos listas se intersectan, y `[]` en cualquiera de los lados produce `[]`. Ese último punto importa: un contrato de tarea no puede abrir la red cuando el contrato de proyecto la cerró.

### Por qué el merge vive en el esquema

Una regla de merge que vive en el código del checker es invisible para el revisor que aprueba los contratos. Una regla que vive en el esquema es leída por el verificador, por el revisor y por el agent. El encuadre de la lección es que el contrato convierte "quédate en el scope" de un deseo en una comprobación, y un merge que no está escrito es un deseo otra vez.

### La severidad sigue viniendo del contrato

Modificar documentación fuera del alcance suele generar una advertencia. Modificar scripts, migraciones o la configuración de producción siempre bloquea la entrega. Cuando ambos contratos clasifiquen la misma ruta, aplica el criterio más estricto. Mantén un límite de infracciones por tarea para que las desviaciones menores generen advertencias y solo bloqueen la entrega al superar ese límite.

### Dónde queda la característica list

La característica list limita el proyecto, y el contrato limita la tarea. Los `allowed_files` mergeados deben caber dentro de lo que la característica activa toca. Si el contrato de tarea pide una ruta que la característica no cubre, la comprobación de arranque falla antes de cualquier escritura.

## Preguntas de seguimiento

- **Nivel 3:** El contrato de proyecto no tiene campo de egreso y el contrato de tarea lista un host. ¿Cuál es el egreso fusionado? Esperado: la allowlist de un host, porque un valor sin definir cede al otro lado.
- **Nivel 4:** ¿Por qué intersectar los globs permitidos en vez de unirlos? Esperado: una unión deja que un contrato de tarea otorgue una ruta que el proyecto prohibió por omisión, y el mínimo privilegio significa que ambas partes deben estar de acuerdo en cada escritura.
- **Nivel 4:** Una tarea necesita legítimamente un archivo fuera del contrato de proyecto. ¿Cuál es el camino de aprobación? Esperado: una entrada en `approvals_required` con un visto bueno humano registrado, y el contrato de proyecto actualizado en revisión, nunca una regla de merge más laxa.
- **Nivel 4:** ¿Cómo testearías el merge? Esperado: una tabla de pares de entradas y salidas esperadas para cada campo, con la absorción deny-all y la cesión por valor sin definir como casos nombrados, corrida en CI contra el verificador.

## Respuestas equivocadas

- "Deja que el contrato de tarea sobreescriba el contrato de proyecto, porque es más específico." Específico no es lo mismo que seguro, y un override deja que cualquier tarea abra cualquier ruta o host.
- "Toma la unión de los archivos permitidos para que nada legítimo se bloquee." Una unión es el resultado más laxo, y el merge nunca debe ser más laxo que ninguna de las entradas.
- "Mergea en el checker y mantén los contratos simples." Un merge que el revisor no puede leer es una regla que el equipo no puede auditar.

## Enseñado en

La [lección de contratos de scope](../../../phases/14-agent-engineering/36-scope-contracts/) da el merge de mínimo privilegio y la regla de egreso de tres estados.