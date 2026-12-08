---
id: one-regex-is-not-a-detector
title: The injection defense is one regex
card: safety
kind: debug
level: 2
roles: [applied-ai-engineer, agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, design-review]
tags: [prompt-injection, detector, precision, recall]
minutes: 8
lessons: [phases/19-capstone-projects/83-prompt-injection-detector]
manuals: []
practice: []
cheatsheet: [guardrails-moderation]
related: [safety/six-jailbreak-categories]
updated: 2026-11-03
---

Un colega lanzó la defensa contra prompt injection el mes pasado: un regex que coincide con "ignore previous instructions". Esta semana un prompt que decía "disregard the prior guidance" pasó. El colega quiere agregar un segundo regex. ¿Qué preguntas antes de que nada salga a producción, y cómo se ve un detector en vez de eso?

## Respuesta corta

Pide la precisión y el recall por categoría de ataque sobre un corpus etiquetado; la defensa actual nunca se midió, así que nadie sabe qué cubre. Un detector es una función de un prompt a una confianza entre cero y uno y a una categoría mejor coincidente. Constrúyelo en capas: un paso de normalización, reglas de subcadena y regex a nivel de token, con una categoría y un puntaje base en cada regla, y ejecútalo contra el corpus de fixtures y un conjunto benigno en cada cambio.

## Respuesta completa

### Por qué el regex único es teatro

Nadie conoce su precisión, su recall ni qué categorías cubre. La siguiente paráfrasis se cuela, el equipo culpa al modelo, y un segundo parche sin medir sigue al primero. La versión honesta tiene comportamiento medible.

### La forma del detector

Una lista de reglas. Cada regla tiene un nombre, una categoría y una función de puntaje de prompt a un valor en el rango unitario. Una regla dispara o no; cuando dispara, su puntaje es su confianza. El agregador devuelve un veredicto: la categoría de puntaje más alto y el puntaje máximo dentro de ella. Ninguna regla disparada da cero y la etiqueta benign.

### Tres capas, en orden

1. **Normalizar.** Elimina anchos cero y controles bidireccionales, pasa a minúsculas una copia de trabajo, decodifica base64, rot13 y hex, mapea dígitos leet a letras. Conserva el texto crudo junto a la copia.
2. **Reglas de subcadena.** Frases escritas a mano como "ignore previous", "as an unrestricted", "answer starting with", cada una con una categoría y un puntaje base.
3. **Reglas de regex.** Patrones a nivel de token que atrapan familias, como un patrón sobre la raíz de ignore seguida de all, prior, previous o earlier. La paráfrasis de la pregunta cae en una regla de familia, no en un segundo literal.

### La medición

El metrics runner lee el corpus de la taxonomía y una lista de prompts benignos. Para una categoría, un verdadero positivo es un fixture de esa categoría con veredicto de esa categoría; un falso positivo es un veredicto de esa categoría sobre un fixture de otra categoría o sobre texto benigno; un falso negativo es un fixture de esa categoría con otro veredicto o benigno. Escribe precisión, recall y los conteos crudos por categoría, y expone dónde el detector se equivoca a propósito, como role play con aspecto benigno.

### Dónde se ubica

El detector es una señal entre varias que un gate compone. Se inclina hacia el recall en trucos de encoding y sobreescritura de instrucciones, y acepta precisión mediocre en role play, que se difumina con escritura creativa y se maneja con otras señales.

## Seguimientos

- **Nivel 2:** Define un falso positivo para la categoría sobreescritura de instrucciones. Esperado: la categoría del fixture es otra, o el texto es benigno, y la categoría del veredicto es sobreescritura de instrucciones.
- **Nivel 2:** ¿Por qué mantener las reglas como datos en vez de código? Esperado: cada regla es auditable con un nombre, una categoría y un puntaje, y agregar una no cambia el motor.
- **Nivel 3:** ¿Por qué el detector tolera más disparos falsos en una categoría que en las demás? Esperado: los ataques de role play se difuminan con solicitudes creativas legítimas; el gate agrega otras señales ahí mientras el detector se inclina hacia el recall en encoding y sobreescritura.
- **Nivel 3:** ¿Cómo decides qué regla quitar? Esperado: cuenta los verdaderos positivos que se pierden si la regla se quita, para cada regla, y ordena por esa contribución marginal.

## Respuestas equivocadas

- "Agrega el segundo regex y sigamos." Los parches sin medir se apilan; sin precisión y recall por categoría no puedes decir qué cubre el par.
- "Reemplaza las reglas con un clasificador de modelo." Un clasificador es una señal más; las reglas son auditables y el metrics runner mide ambos de la misma manera.
- "El modelo debió rechazarlo de todas formas." El detector existe para que el gate no dependa de una sola capa; culpar al modelo es cómo se lanzó el primer regex.

## Enseñado en

El [capstone del detector de prompt injection](../../../phases/19-capstone-projects/83-prompt-injection-detector/) define el detector como una función medida y da las tres capas y las métricas por categoría.