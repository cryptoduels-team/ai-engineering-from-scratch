---
id: rollback-without-redeploy
title: Make the next rollback take seconds
card: production-mlops
kind: design
level: 2
roles: [ai-evaluation-reliability-engineer, inference-engineer, applied-ai-engineer]
rounds: [system-design, design-review]
tags: [rollback, feature-flags, model-registry, canary]
minutes: 10
lessons: [phases/17-infrastructure-and-production/20-shadow-canary-progressive]
manuals: []
practice: []
cheatsheet: [progressive-delivery]
related: [production-mlops/canary-gates-above-noise, production-mlops/shadow-mode-is-a-smoke-test]
updated: 2026-11-03
---

El trimestre pasado un lanzamiento de modelo malo tomó tres horas en deshacerse, porque la única manera de volver era un deployment nuevo. Ahora tú posees el path de release. Diséñalo para que la próxima vez el camino de vuelta tome segundos. Nombra las piezas y di qué sostiene cada una.

## Respuesta corta

Separa la política del modelo. Mantén el split de tráfico en un feature flag que un cambio de configuración voltea, y mantén el modelo en un registro bajo un digest fijado que nunca se upgradea solo. Un rollback son entonces dos acciones: revierte el flag, y apunta el pin al digest anterior, lo que también restaura la versión de prompt y template fijada con ese modelo. Nada se reconstruye y nada se redeploya.

## Respuesta completa

### Dos cosas cambian en un lanzamiento

1. **La política.** Qué porción de tráfico va a qué modelo. Vive en un sistema de feature flags, y un flip toma segundos.
2. **El modelo.** El artifact en sí. Vive en un registro con un digest de contenido. Un digest fijado no se mueve cuando aparece un build nuevo.

Un deployment acopla los dos: para cambiar la política envías un build nuevo. La regla de la lección es contundente: si tu stack necesita un redeploy para hacer rollback, arregla eso antes de lanzar nada.

### La reversión

Revierte el flag, fija el digest fijado al anterior, y restaura los umbrales de puerta que venían con él. La lección sitúa la secuencia completa en segundos, contra horas para un redeploy. En su historia de apertura, el redeploy tomó tres horas y el flip del flag habría tomado 30 segundos.

### El mismo flag corre el canary

La porción del canary vive en el mismo flag: 1, 10, 25, 50, 75 y luego 100 por ciento. Una brecha de puerta pone la porción de vuelta a cero. Eso hace que la parada y el rollback sean el mismo mecanismo, así que el path que ensayas en cada rollout es el path que usas en un incidente.

### La shape del tooling

Un controlador de progressive delivery en el cluster desplaza pesos en el service mesh o el ingress. Una plataforma de model-serving puede sostener el split de canary ella misma. Un servicio de feature flags sostiene la política. Escoge uno de cada, y mantén el modelo viejo deployado hasta que el nuevo haya llegado al 100 por ciento a través de las puertas.

### Ensáyalo

El ejercicio de la lección pide un rollback bajo 60 segundos end to end. Mídelo en staging en cada release, y trata un resultado más lento como un release blocker.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué fijar el modelo por digest y no por tag? Esperado: un tag puede moverse a un build nuevo. Un digest es inmutable, así que el objetivo de rollback es exactamente el modelo que corrió antes.
- **Nivel 2:** ¿Qué más debe revertir junto con el modelo? Esperado: los umbrales de puerta, y cualquier versión de prompt o template que se haya enviado con el modelo.
- **Nivel 3:** ¿Cómo sabes que el path funciona antes de necesitarlo? Esperado: ensáyalo en staging en cada release y mídelo end to end, contra un objetivo como los 60 segundos de la lección.
- **Nivel 3:** El modelo nuevo necesita una imagen de engine nueva. ¿El flag aún funciona? Esperado: sí, cuando ambas imágenes corren lado a lado y el flag escoge entre ellas. El deployment viejo se queda vivo hasta que el nuevo haya llegado al 100 por ciento.

## Respuestas incorrectas

- "Haz rollback redeployando la imagen anterior." Un redeploy toma horas, y el punto de la lección es separar el rollback del despliegue.
- "Borra el modelo viejo un día después del lanzamiento." El modelo viejo debe quedar disponible hasta que el canary haya llegado a tráfico completo a través de cada puerta.
- "Un rollback rápido hace innecesarias las puertas." Las puertas deciden cuándo hacer rollback. El path rápido solo limita el daño una vez que disparan.

## Enseñado en

La [lección de progressive delivery](../../../phases/17-infrastructure-and-production/20-shadow-canary-progressive/) separa los policy flags de los model pins y hace del rollback un cambio de configuración.