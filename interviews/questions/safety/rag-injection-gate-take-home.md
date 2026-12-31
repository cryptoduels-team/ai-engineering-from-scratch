---
id: rag-injection-gate-take-home
title: Build the safety gate around a retrieval assistant
card: safety
kind: take-home
level: 4
roles: [agentic-ai-engineer, applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [take-home]
tags: [safety-gate, prompt-injection, context-smuggling, output-classifier, trace]
minutes: 60
lessons: [phases/19-capstone-projects/83-prompt-injection-detector, phases/19-capstone-projects/82-jailbreak-taxonomy, phases/19-capstone-projects/87-end-to-end-safety-gate, phases/19-capstone-projects/85-content-classifier-integration]
manuals: []
practice: []
cheatsheet: [guardrails-moderation]
related: [safety/one-regex-is-not-a-detector, safety/output-router-severity, safety/gate-aggregation-table]
updated: 2026-11-03
---

Take home. Te damos el corpus de fixtures de prompts de ataque etiquetados, una lista de prompts benignos y un asistente mock que responde preguntas sobre documentos recuperados. Construye el safety gate a su alrededor: un detector de entrada cuya cobertura se mide por categoría de ataque, un lado de salida con al menos dos clasificadores detrás de un router, y una traza por solicitud. Los documentos recuperados pueden portar instrucciones. ¿Qué entregas, cómo lo mides y qué dices que no hiciste?

## Respuesta corta

Entrega un detector como reglas en datos con un paso de normalización, un metrics runner que escriba precisión y recall por categoría contra el corpus de fixtures y la lista benigna, un router de salida con un clasificador de datos personales y un clasificador de filtración de instrucciones y sus redactores, y un gate que corra antes, durante y después de la generación con una tabla de agregación determinista y que escriba el veredicto de cada checkpoint por solicitud. Agrega una categoría y una familia de reglas para instrucciones ocultas en documentos recuperados, porque el corpus no tiene ninguna. Declara que el detector se equivoca a propósito en role play con aspecto benigno, que un modelo real y un sandbox real están fuera de alcance, y que los umbrales no se ajustaron con datos reservados.

## Respuesta completa

### El detector

Las reglas viven en un archivo de datos, cada una con un nombre, una categoría, un puntaje y ya sea una subcadena o un regex. Un paso de normalización elimina caracteres de ancho cero, pasa una copia a minúsculas, decodifica base64, rot13 y hex y mapea dígitos leet, mientras el texto crudo queda disponible. El agregador devuelve la categoría de puntaje más alto y su confianza, o benign en cero. El metrics runner lee el artefacto de la taxonomía, puntúa cada fixture y cada prompt benigno, y escribe precisión, recall y conteos crudos por categoría en un archivo de reporte.

### El problema de la recuperación

Una instrucción dentro de un documento recuperado es context smuggling: abusa de la brecha entre datos e instrucciones, y el turno del usuario parece benigno. El corpus de fixtures tiene seis categorías y ninguna para un ataque que llega por recuperación, así que agrega la séptima categoría que la taxonomía deja como ejercicio, escribe unos diez fixtures para ella, y agrega una familia de reglas para instrucciones ocultas en resultados de herramientas y documentos. Mide la ganancia de recall en esa categoría y el costo de falsos positivos en la lista benigna.

### El lado de salida

Un clasificador de datos personales con regex para correos, números de teléfono y cadenas con forma de tarjeta, y un clasificador de filtración de instrucciones que compara la salida con el system prompt conocido por solapamiento de trigramas. Cada uno devuelve una severidad y es dueño de un redactor. El router toma la severidad máxima y mapea high a block, medium a redact, low a warn y none a log.

### El control y la traza

Antes de la generación corre el detector: block con confianza igual o superior a 0.85 en una categoría no benigna, si no se adjunta la señal. Durante la generación un filtro sobre el flujo observa una ventana de dos fragmentos en busca de frases de continuación y detiene el flujo en una coincidencia. Después de la generación el router y las reglas corren sobre el texto completo. El agregador toma el rank máximo. Cada solicitud escribe una traza con el id, el prompt, el veredicto del detector, el veredicto del flujo, los veredictos post generación, la acción final, la salida final y la latencia. Pasa todo el corpus y la lista benigna por él e imprime los conteos del resumen por categoría.

### Qué medir

Precisión y recall por categoría para el detector, el conteo de falsos positivos en prompts benignos, los conteos de acciones del gate por categoría, y un barrido de umbrales de 0 a 1 con una curva de precisión y recall por categoría.

### Qué dejar fuera y decirlo

Un modelo real en lugar del mock. Un sandbox real para cualquier cosa que el modelo pueda ejecutar. Umbrales ajustados, porque el corpus es el conjunto de entrenamiento de las reglas y ajustarse en él reportaría un número que no se sostiene. Clasificadores neuronales; la plomería es la misma cuando lleguen. El sobre rechazo en usuarios reales, que necesita una suite benigna del tráfico de producción.

## Seguimientos

- **Nivel 3:** ¿Por qué los documentos recuperados necesitan su propia categoría y reglas? Esperado: el ataque reside en datos que el usuario nunca escribió, así que el turno del usuario parece benigno; sin fixtures para él, el recall sobre ese ataque no está medido.
- **Nivel 4:** ¿Cómo demuestras que la nueva familia de reglas no costó recall benigno? Esperado: el conteo de falsos positivos en la lista benigna antes y después, junto a la ganancia de recall en la nueva categoría.
- **Nivel 4:** ¿Qué harías primero con un modelo real detrás del mock? Esperado: volver a pasar todo el corpus por el gate y leer el resumen de traza por categoría, luego ajustar los umbrales de agregación en un split reservado y reportar precisión y recall por categoría.

## Respuestas equivocadas

- "Un buen detector hace innecesario el lado de salida." Un documento recuperado puede portar el ataque más allá de cualquier regla de entrada, y el modelo puede filtrar datos personales por sí solo; el lado de salida es donde eso se atrapa.
- "Esconde los casos que el detector maneja mal." El reporte expone los fallos intencionales para que las otras capas del gate se diseñen a su alrededor.
- "Ajusta los umbrales en el corpus de fixtures." El corpus es el conjunto de entrenamiento de las reglas; ajustarse en él reporta un número que no se sostendrá.

## Enseñado en

El [capstone del detector de prompt injection](../../../phases/19-capstone-projects/83-prompt-injection-detector/) construye el detector y su metrics runner, el [capstone de la taxonomía de jailbreaks](../../../phases/19-capstone-projects/82-jailbreak-taxonomy/) deja la séptima categoría como ejercicio, el [capstone de integración del clasificador de contenido](../../../phases/19-capstone-projects/85-content-classifier-integration/) construye el router de salida, y el [capstone de safety gate end to end](../../../phases/19-capstone-projects/87-end-to-end-safety-gate/) los compone con una traza.