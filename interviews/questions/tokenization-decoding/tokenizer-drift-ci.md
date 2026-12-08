---
id: tokenizer-drift-ci
title: The weights did not change and the score fell
card: tokenization-decoding
kind: debug
level: 3
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer, ai-data-engineer]
rounds: [debugging, design-review]
tags: [tokenizer-drift, normalization, prefix-space, ci, evaluation]
minutes: 10
lessons: [phases/05-nlp-foundations-to-advanced/19-subword-tokenization, phases/10-llms-from-scratch/02-building-a-tokenizer]
manuals: []
practice: []
cheatsheet: [tokenization]
related: [tokenization-decoding/chat-template-garbage, tokenization-decoding/pre-tokenization-regex]
updated: 2026-11-03
---

Después de un upgrade de dependencia de rutina, un puntaje de evaluación de un modelo desplegado cayó bruscamente. Ningún peso del modelo cambió. Dame un plan de diagnóstico que empiece en el tokenizer, y el control que agregas para que no pueda volver a pasar.

## Respuesta corta

Un modelo entrenado con un vocabulario y servido con otro recibe ids distintos para el mismo texto y produce basura, así que primero hashea el archivo de tokenizer en ambos entornos y compáralos. Si los hashes coinciden, chequea los settings que cambian ids sin cambiar el vocabulario: si se agregan tokens especiales, si se agrega un espacio de prefijo, y el paso de normalización, porque un espacio inicial o una ligadura que normaliza distinto mueve tokens enteros. Luego congela el hash del tokenizer en CI y guarda ids de tokens golden para un corpus fijo para que cualquier cambio falle un test antes de salir.

## Respuesta completa

### Paso uno: el archivo

La tabla de merges y el vocabulario son el tokenizer. Un upgrade de library puede traer un archivo distinto, o resolver un nombre de modelo a una revisión más nueva. Compara el hash del archivo de tokenizer en el entorno de evaluación con el que el modelo entrenó.

### Paso dos: los settings alrededor del archivo

| Setting | Qué cambia | Síntoma |
|---|---|---|
| Agregar tokens especiales | aparece o desaparece un id de inicio de texto al comienzo | cada posición se desplaza por uno |
| Agregar espacio de prefijo | la primera palabra recibe un id inicial de palabra o un id interno de palabra | el primer token de cada prompt difiere |
| Normalización | una ligadura como la "fi" de dos letras se vuelve dos caracteres, o una letra de ancho completo se vuelve ASCII | la misma palabra recibe piezas distintas en los dos entornos |
| Motor de pre-tokenizer | el patrón consciente de Unicode cae a clases ASCII | el texto no latino se parte distinto |

Cada uno de estos es un default que una versión de library puede cambiar. Ninguno toca el archivo de vocabulario, así que el hash solo no los atrapa.

### Paso tres: pruébalo

Toma una muestra fija de prompts de la evaluación. Codifícalos en ambos entornos y haz diff de las listas de ids. La primera posición que difiere te dice qué setting se movió. Decodifica los ids distintos para ver las piezas.

### Los controles

1. Fija el archivo de tokenizer por hash en el despliegue y falla el build cuando cambia.
2. Guarda ids de tokens golden para un corpus fijo que cubra inglés, escrituras no latinas, código, emoji y un prompt con un espacio inicial; el test codifica el corpus y compara.
3. Aserción de un round trip, codifica luego decodifica, sobre el mismo corpus. Compara contra el texto que el normalizer configurado produce, y exige igualdad byte-exacto para el texto que el normalizer deja sin cambios.
4. Registra los settings del tokenizer junto con los pesos, para que la config de serving no pueda derivar de la config de entrenamiento.

### El plan de validación de la lección

Promedio de tokens por palabra en un conjunto sellado, la tasa de desconocidos, la razón de compresión y la igualdad del round trip. Esos cuatro números, rastreados en el tiempo, muestran la deriva antes de que lo haga una evaluación.

## Seguimientos

- **Nivel 3:** ¿Cómo cambia un espacio de prefijo los ids? Esperado: el espacio es parte del token inicial de palabra, así que con él la primera palabra recibe un id y sin él otro, y el desplazamiento puede continuar a través de los merges.
- **Nivel 3:** ¿Qué hace la normalización de compatibilidad, y cuándo es dañina? Esperado: mapea caracteres de compatibilidad a sus formas simples, como una ligadura a dos letras o una letra de ancho completo a ASCII; es con pérdida, así que código o texto que depende de la forma exacta cambia de significado.
- **Nivel 4:** Los hashes coinciden y los ids aún difieren solo en texto no latino. ¿Qué se movió? Esperado: el motor de pre-tokenizer; el entorno sin el módulo consciente de Unicode cayó al patrón ASCII.
- **Nivel 4:** Diseña el gate de CI en dos oraciones. Esperado: un test que codifica un corpus multilingüe fijo y compara contra ids golden almacenados y un hash de tokenizer almacenado; cualquier diferencia falla el build e imprime la primera posición que difiere.

## Respuestas equivocadas

- "Los pesos no cambiaron, así que el modelo es el mismo." El modelo es los pesos y el mapeo de texto a ids; cambia el mapeo y el modelo ve inputs distintos.
- "Reentrena el modelo con el nuevo tokenizer." Una corrección de varias semanas para un bug de configuración; restaura el tokenizer y los settings de tiempo de entrenamiento.
- "Pon todo en minúsculas para que la normalización no importe." Eso cambia los ids de nuevo y tira la información con la que se entrenó el modelo.

## Enseñado en

La [lección de tokenización de subword](../../../phases/05-nlp-foundations-to-advanced/19-subword-tokenization/) lista las trampas de deriva y de espacios en blanco y el plan de validación, y la [lección de construcción de tokenizer](../../../phases/10-llms-from-scratch/02-building-a-tokenizer/) cubre la normalización y los motores regex.