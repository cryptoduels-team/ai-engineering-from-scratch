---
id: rules-the-workbench-can-check
title: Turn be careful into a rule a checker can score
card: agents
kind: design
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [design-review, system-design]
tags: [agent-rules, executable-constraints, severity, rule-expiry, definition-of-done]
minutes: 12
lessons: [phases/14-agent-engineering/33-instructions-as-executable-constraints]
manuals: []
practice: []
cheatsheet: [agent-workbench-ops]
related: [agents/router-or-manual]
updated: 2026-11-03
---

Un archivo de instrucciones le dice al agent que tenga cuidado, que testee a fondo, y que pregunte si no está seguro. Tres días después el agent envía un cambio sin tests, escribe en un directorio que no debería tocar, y nunca hace una pregunta. Rediseña estas instrucciones de modo que un runtime pueda hacerlas cumplir y un revisor pueda calificarlas.

## Respuesta corta

Reescribe cada deseo como una regla con un slug, una categoría, una descripción de una línea y una función de comprobación nombrada. Cinco categorías cubren la mayoría de las reglas: startup, forbidden, definition of done, uncertainty y approval. Dale a cada regla una severidad de block, warn o info, para que el runtime se niegue solo en block. Mantén las reglas en un archivo markdown con una regla por heading, para que la revisión pueda ver cada cambio.

## Respuesta completa

### De deseos a reglas

| Deseo | Categoría | Regla | Comprobación |
|---|---|---|---|
| Ten cuidado | Forbidden | Nunca edites el script de release ni la configuración de producción | Una comprobación de diff contra los globs prohibidos |
| Prueba a fondo | Definition of done | El comando de aceptación sale con cero, y el log de feedback guarda el registro | Una lectura de los feedback records |
| Pregunta si no estás seguro | Uncertainty | Abre una nota de pregunta en vez de adivinar cuando un supuesto no está respaldado por un archivo | Una comprobación de que existe una nota de pregunta cuando el state file lista un supuesto sin fuente |
| Ten cuidado | Approval | Toda dependencia nueva o toda escritura a producción necesita un visto bueno humano | Una comprobación de que el registro de aprobación existe antes de la acción |
| Ten cuidado | Startup | El state file existe y está fresco antes de que empiece el trabajo | Una comprobación de archivo al inicio de la sesión |

Una regla que no encaja en una de las cinco categorías usualmente quiere ser dos reglas. Fuerza la división.

### Severidad al escribir

Cada regla lleva `block`, `warn` o `info`. El verificador reporta los tres. El runtime se niega solo en block. Etiquetar al momento de escribir fuerza la calibración por adelantado, porque los equipos que empiezan con cada regla como regla dura luego las debilitan bajo presión de deadline sin dejar registro. Un override de una regla block entra en un registro de auditoría firmado a través del gate de verificación.

### Expiración como funcion de forzado

Cada regla lleva una fecha de expiración, 90 días desde su creación por defecto. El verificador avisa cuando una regla ha tenido cero violaciones por 60 días seguidos. En la siguiente revisión el equipo la mantiene con una razón, la baja a info, o la borra. Un despliegue de revisión grande en la lección, con 131,246 corridas de revisión en 5,169 repositorios en 30 días, encontró que los sets de reglas con expiración explícita se mantuvieron bajo 30 reglas por repositorio, mientras que los sets sin expiración crecieron más allá de 80 reglas que en su mayoría nunca se dispararon.

### Fuente y cache

El archivo markdown es la fuente authorada. Un JSON lock file es el cache que el verificador lee en el hot path, regenerado por un hook de pre-commit. El diff del markdown es revisable, y el parse se mantiene fuera de cada turno.

### Reglas y salvaguardas del entorno de ejecución

Los guardrails del framework hacen cumplir reglas durante un turno. El archivo de reglas es el contrato legible por humanos que esos guardrails implementan, y el verificador prueba en CI que el runtime hizo lo correcto. Necesitas ambas cosas.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué borrar una regla vieja en vez de comentarla? Esperado: el workbench es la fuente de verdad, y una regla comentada es una regla que el agent aún puede leer mientras el verificador la ignora.
- **Nivel 3:** Una regla dice seguir un style guide publicado. ¿Por qué falla el diseño? Esperado: no tiene comando de enforcement, así que el agent puede inventar el cumplimiento, y el arreglo es emparejarla con el comando de lint exacto.
- **Nivel 3:** ¿De dónde saca la señal la comprobación de uncertainty? Esperado: del state file, que lista supuestos, y de las notas de pregunta, así que un supuesto sin fuente y sin nota es una violación.
- **Nivel 4:** ¿Cómo se mantiene el set de reglas portable entre tres productos de agent? Esperado: el archivo es markdown más nombres de funciones, así que cada runtime registra las mismas comprobaciones como sus propios guardrails o interrupts mientras el archivo sigue siendo el contrato.

## Respuestas equivocadas

- "Haz que cada regla sea un block duro para que el agent se las tome en serio." Los equipos debilitan los blocks en silencio bajo presión de deadline, y un set de reglas donde todo bloquea termina con nada hecho cumplir.
- "Mantén las reglas en el prompt, donde las lee el modelo." El modelo las lee y aún no puede comprobarlas, mientras que una función de comprobación nombrada le da al runtime y al revisor el mismo veredicto.
- "Las reglas son permanentes porque vinieron de incidentes." Una regla que nunca se dispara aún cuesta atención, así que la expiración fuerza una revisión que la mantiene, la baja o la borra con una razón.

## Enseñado en

La [lección de constraints ejecutables](../../../phases/14-agent-engineering/33-instructions-as-executable-constraints/) parsea el archivo de reglas en comprobaciones y califica una corrida contra él.