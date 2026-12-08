---
id: chat-template-garbage
title: The notebook works and the service never stops talking
card: tokenization-decoding
kind: debug
level: 2
roles: [applied-ai-engineer, inference-engineer, forward-deployed-ai-engineer]
rounds: [debugging, screen]
tags: [chat-template, special-tokens, end-of-sequence, tokenizer, deployment]
minutes: 8
lessons: [phases/10-llms-from-scratch/02-building-a-tokenizer, phases/19-capstone-projects/30-bpe-tokenizer-from-scratch, phases/05-nlp-foundations-to-advanced/19-subword-tokenization]
manuals: []
practice: []
cheatsheet: [tokenization]
related: [tokenization-decoding/pre-tokenization-regex]
updated: 2026-11-03
---

Un modelo de chat fine-tuneado responde bien en el notebook de entrenamiento. El servicio desplegado, con pesos idénticos, devuelve texto dislate que corre hasta el límite de tokens. ¿Dónde miras primero, y qué esperas encontrar?

## Respuesta corta

En la secuencia plana de tokens que el modelo realmente recibe, no en la lista de mensajes. Un modelo de chat fue entrenado sobre un layout exacto de marcadores de rol, tokens especiales y newlines; un newline faltante, un marcador intercambiado o un espacio extra pone el input fuera de la distribución de entrenamiento, y el token de fin de turno deja de predecirse. Imprime los ids de tokens de la misma solicitud desde ambas rutas y hazles diff, y chequea que los tokens especiales hayan llegado como sus ids reservados y no como los bytes que los deletrean.

## Respuesta completa

### El modelo nunca ve el JSON

El servicio sostiene una lista de pares de rol y contenido. El modelo ve una secuencia plana construida por el chat template, que inserta marcadores como un token de inicio de texto, un encabezado por cada rol y un token de fin de turno después de cada mensaje, con newlines específicos entre ellos. Cada familia de modelo lo presenta distinto. El template es parte del modelo, de la misma manera que el vocabulario lo es.

### Las tres formas en que se rompe

1. **Un template distinto.** El servicio usó un layout genérico o una versión más vieja. Cada mensaje ahora se sienta en un marco que el modelo nunca vio, y el marcador de fin de turno que aprendió está ausente o mal placementado, así que nunca predice el token de stop.
2. **Tokens especiales deletreados.** Los tokens especiales deben matchearse exactamente antes del loop de merge y mapearse a ids fijos. Si el servicio construyó el prompt como texto simple y lo codificó con el flag de allow apagado, la cadena del marcador se volvió bytes y piezas ordinarios. El modelo ve texto que parece un marcador y no lo es.
3. **Desajuste del token de stop.** El servicio para en el id genérico de fin de secuencia mientras el modelo emite su id de fin de turno. La generación continúa más allá del final real.

### El chequeo que lo zanja

```text
ids_notebook = tokenizer(chat_template(messages))
ids_service  = ids the service sent to the engine
diff the two lists; the first difference is the bug
```

Luego decodifica cada id de vuelta a su cadena y busca un marcador que se decodificó como varias piezas en vez de un id reservado. Si las dos listas coinciden, el input está bien y el token de stop es lo siguiente: compara los ids de stop en la configuración del servicio con el id de fin de turno que el template pone después de cada mensaje.

### La corrección

Usa la función de template del modelo mismo, pasa los tokens especiales por la ruta de id reservado, y configura el token de stop al id con el que el template termina un turno. Congela el archivo del tokenizer y el template junto con los pesos.

## Seguimientos

- **Nivel 2:** ¿Qué hace el token de fin de turno en inferencia? Esperado: es la señal del modelo de que la respuesta está completa; el servidor debe parar en ese id, o la generación corre hasta el límite.
- **Nivel 3:** Un usuario teclea la cadena literal de un token especial en la caja de chat. ¿Qué debería pasar? Esperado: con el flag de allow apagado se vuelve bytes ordinarios, que es el default seguro para texto de usuario; con él prendido, el usuario podría inyectar un marcador de control.
- **Nivel 3:** ¿Cómo testearías una implementación de template? Esperado: construye la secuencia para una lista de mensajes fija y compárala id por id con la salida del código de template del modelo mismo.
- **Nivel 4:** El template es correcto y los ids aún difieren entre notebook y servicio. ¿Qué más? Esperado: una versión distinta del archivo de tokenizer, un paso de normalización distinto, o un setting distinto para agregar tokens especiales al inicio; hashea el archivo de tokenizer y compara los flags.

## Respuestas equivocadas

- "La temperatura de muestreo está muy alta en el servicio." La temperatura cambia qué token se escoge, no si el token de stop se predice alguna vez; los ids difieren antes del muestreo.
- "El fine-tune sobreajustó." Los mismos pesos se comportan en el notebook; la diferencia está en el layout del input.
- "Recorta la salida en el cliente." Eso esconde el síntoma y el modelo aún desperdicia cómputo en texto que no debería generar.

## Enseñado en

La [lección de construcción de tokenizer](../../../phases/10-llms-from-scratch/02-building-a-tokenizer/) muestra los templates y la ruta de tokens especiales, el [capstone de BPE](../../../phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/) explica el flag de allow, y la [lección de subword](../../../phases/05-nlp-foundations-to-advanced/19-subword-tokenization/) lista las trampas de deriva y de espacios.