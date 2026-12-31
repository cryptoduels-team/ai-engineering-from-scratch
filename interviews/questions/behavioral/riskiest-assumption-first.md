---
id: riskiest-assumption-first
title: Pick the first experiment from a roadmap of features
card: behavioral
kind: design
level: 2
roles: [applied-ai-engineer, forward-deployed-ai-engineer, agentic-ai-engineer, ai-developer-relations-engineer]
rounds: [behavioral]
tags: [assumptions, risk, experiments, product-judgment]
minutes: 10
lessons: [phases/14-agent-engineering/49-map-assumptions-and-risk]
manuals: []
practice: []
cheatsheet: [product-discovery]
related: [behavioral/outcome-before-output, behavioral/smallest-slice-that-decides]
updated: 2026-11-03
---

Te unes a un equipo con un roadmap de un trimestre para un asistente que recomienda el siguiente paso a engineers on-call. El roadmap lista features en orden de prioridad. Cuéntame cómo decides qué trabajar en la semana uno, y por qué puede no ser el primer ítem del roadmap.

## Respuesta corta

Un roadmap esconde la incertidumbre dentro de las características. Reescribo las características como suposiciones falsables sobre valor, usabilidad, factibilidad, viabilidad y seguridad, luego puntúo cada una en impacto, incertidumbre e irreversibilidad. La semana uno va al test decisivo más barato del riesgo abierto más alto, que usualmente no es el primer ítem del roadmap.

## Respuesta completa

### Las características son apuestas

El asistente solo rinde si se cumplen varias condiciones: el contexto de la alerta contiene suficiente información para nombrar un servicio, los engineers confían en una recomendación que ellos no derivaron, el tiempo de respuesta importa operacionalmente, los datos son alcanzables sin autoridad insegura, y el workflow ocurre con suficiente frecuencia para justificar el mantenimiento. Ninguna de estas es una tarea de implementación. Son condiciones para que el build valga la pena.

### Cinco clases

| Clase | Pregunta |
|---|---|
| Valor | ¿El resultado importará lo suficiente? |
| Usabilidad | ¿El usuario puede entenderlo y actuar sobre él? |
| Factibilidad | ¿El sistema puede producirlo con los datos y límites disponibles? |
| Viabilidad | ¿La organización puede sostener el costo, el ownership y la operación? |
| Seguridad | ¿Puede fallar sin una consecuencia inaceptable? |

Una suposición debe escribirse de forma que pueda ser falsa. "La feature es útil" no se puede probar. "Ocho de cada diez engineers on-call nombran el servicio correcto más rápido con el resultado de solo lectura" sí.

### El riesgo son tres números, no uno

La lección puntúa impacto, incertidumbre e irreversibilidad por separado, cada uno de uno a cinco, multiplica impacto por incertidumbre y suma irreversibilidad. La fórmula no es sagrada. Su trabajo es forzar al equipo a decir por qué un desconocido debe resolverse antes que otro. Las elecciones irreversibles y de alta consecuencia necesitan evidencia antes: un replay de solo lectura puede preceder a una integración en producción, y una recomendación aprobada por humanos puede preceder a la acción automática.

### Un experimento, no un ritual de confirmación

Un test útil tiene una afirmación que podría ser falsa, una muestra realista, un resultado observable, un umbral decidido antes del resultado, y una siguiente decisión para evidencia de pass, fail y ambiguous. Una demo que solo muestra que el equipo puede construir la idea no es un test.

## Preguntas de seguimiento

- **Nivel 2:** La suposición de mayor riesgo se prueba y se sostiene. ¿Qué cambia? Esperado: pasa de abierta a probada con su evidencia adjunta, y el siguiente experimento apunta al siguiente riesgo abierto más alto.
- **Nivel 2:** ¿Qué clase de suposición omiten más seguido las listas de características? Esperado: la seguridad, la pregunta de si la característica puede fallar sin una consecuencia inaceptable.
- **Nivel 3:** El dueño del roadmap dice que el ranking ya refleja el riesgo. ¿Cómo lo compruebas? Esperado: compara el ranking de riesgo con el orden del roadmap y explica cada discrepancia; donde difieran, uno de los dos está equivocado sobre la evidencia.
- **Nivel 3:** Escribe un umbral que detendría el build. Esperado: por ejemplo, menos de una proporción enunciada de engineers en el replay confían lo suficiente en la recomendación de solo lectura como para actuar sobre ella.

## Respuestas equivocadas

- "Construye el primer ítem del roadmap; el orden se acordó." El acuerdo sobre el orden no es evidencia de que la suposición más riesgosa se sostenga.
- "Lanza algo pequeño y mira qué pasa." Un build pequeño sin afirmación, umbral y siguiente decisión no aprende nada.
- "El riesgo es solo qué tan probable es que falle." El impacto y la irreversibilidad cambian el orden incluso cuando la probabilidad es la misma.

## Enseñado en

La [lección del mapa de suposiciones](../../../phases/14-agent-engineering/49-map-assumptions-and-risk/) da las cinco clases, las tres dimensiones de riesgo y la forma de un experimento decisivo.