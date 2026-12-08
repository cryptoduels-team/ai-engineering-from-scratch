---
id: retire-a-rule
title: Decide what to delete from a bloated instruction file
card: behavioral
kind: tradeoff
level: 3
roles: [agentic-ai-engineer, applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [behavioral]
tags: [controls, retirement, instructions, agent-workbench]
minutes: 10
lessons: [phases/14-agent-engineering/46-turn-feedback-into-system, phases/14-agent-engineering/54-build-the-feedback-ratchet]
manuals: []
practice: []
cheatsheet: [agent-workbench-ops, delegation-feedback]
related: [behavioral/correction-to-control, behavioral/feedback-ratchet-owner]
updated: 2026-11-03
---

El archivo de instrucciones de agent de un equipo ha crecido durante un año. Las reglas se contradicen, el contexto es pesado y nadie recuerda por qué existe la mitad de ellas. Te piden que lo limpies. ¿Cómo decides qué se queda, qué se va y qué no tocarás todavía?

## Respuesta corta

Cada control necesita una condición de retiro, y el retiro necesita evidencia como cualquier otro cambio. Reviso cada regla contra cuatro preguntas: ¿cambió la arquitectura o el workflow que protegía?, ¿lo reemplazó un control ejecutable más fuerte?, ¿la falla se ha mantenido ausente a través de una ventana significativa?, y ¿la regla bloquea trabajo legítimo más seguido del que previene daño? Una regla que no pasa ninguna de esas se queda, y una regla que no puedo trazar a una causa recibe un dueño y una fecha de revisión antes de ser borrada.

## Respuesta completa

### Por qué el archivo creció

Cada regla fue una corrección promovida a prosa. La prosa es la capa duradera más débil. Con un año las reglas codificaron un sistema que ya no existe, empezaron a entrar en conflicto, y ahora consumen contexto en cada ejecución. La meta no es el archivo de instrucciones más largo. Es el sistema más pequeño que preserva el juicio ganado a golpes.

### La revisión

| Pregunta | Si sí |
|---|---|
| ¿Cambió la arquitectura o el workflow? | La regla protege un sistema que ya no está; retírala |
| ¿La reemplazó un tipo, un test o un permiso? | Borra la prosa y conserva el control ejecutable |
| ¿La falla no ha recurrido en la ventana? | Retírala, y nota la ventana como la evidencia |
| ¿Bloquea trabajo legítimo más de lo que previene daño? | Reescríbela más estrecha o retírala |

### Reemplaza antes de borrar

Para una regla que aún protege un riesgo real, el mejor movimiento suele ser la promoción en vez del retiro: una regla de prosa sobre la forma de la salida se vuelve un ejemplo más un validador, una regla de prosa sobre archivos se vuelve una política de scope. Borro la frase solo después de probar que el control más fuerte existe y se dispara.

### Lo que no toco todavía

Una regla sin causa registrada y sin dueño es un hueco en el registro, no una candidata a borrado. Le doy un dueño y una fecha de revisión, y busco la corrección que la creó. Borrarla porque se siente vieja es el error contra el que advierte la lección.

### Protege contra el recrecimiento

Cada control nuevo recibe un dueño, una verificación, una ventana de revisión o expiración y una condición de retiro al momento de crearse. Sin eso, el archivo se llena de nuevo en un año.

## Preguntas de seguimiento

- **Nivel 3:** Dos reglas se contradicen. ¿Qué haces primero? Expected: encuentra la causa detrás de cada una; una contradicción usualmente significa que una de ellas protege un sistema o decisión que cambió.
- **Nivel 3:** Una regla no se ha disparado en meses. ¿Eso basta para borrarla? Expected: solo si la ventana es significativa para esa falla y el riesgo que protegía sigue visible en otra parte; baja frecuencia con alta consecuencia puede mantener viva una regla.
- **Nivel 4:** ¿Cómo demuestras que un borrado fue seguro? Expected: el control más fuerte que la reemplazó se dispara sobre el caso de falla original, y la recurrencia permanece ausente a través de la ventana de revisión.
- **Nivel 4:** ¿Qué impide que el archivo vuelva a crecer? Expected: una regla de creación donde cada control lleva un dueño, una verificación y una condición de retiro, con revisión periódica.

## Respuestas equivocadas

- "Borra todo lo que tenga más de un año y mira qué se rompe." El retiro necesita evidencia; una falla silenciosa puede tardar meses en aparecer.
- "Consérvalo todo, el contexto es barato." Las reglas obsoletas entran en conflicto, codifican un sistema muerto y hinchan cada ejecución.
- "Reescribe todo el archivo desde cero." El archivo guarda juicio que se pagó; el trabajo es moverlo a capas más fuertes, no perderlo.

## Enseñado en

La [lección de feedback-a-sistema](../../../phases/14-agent-engineering/46-turn-feedback-into-system/) da las comprobaciones de retiro y la [lección del feedback ratchet](../../../phases/14-agent-engineering/54-build-the-feedback-ratchet/) da los campos de ownership y expiración.