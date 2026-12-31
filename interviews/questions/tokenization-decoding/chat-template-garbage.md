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

Un modelo de chat ajustado con fine-tuning responde bien en el notebook de entrenamiento. El servicio desplegado, con pesos idénticos, devuelve texto sin sentido que corre hasta el límite de tokens. ¿Dónde miras primero, y qué esperas encontrar?

## Respuesta corta

En la secuencia plana de tokens que el modelo realmente recibe, no en la lista de mensajes. Un modelo de chat fue entrenado sobre una plantilla exacta de marcadores de rol, tokens especiales y saltos de línea; un salto de línea faltante, un marcador intercambiado o un espacio extra ponen la entrada fuera de la distribución de entrenamiento, y el token de fin de turno deja de predecirse. Imprime los ids de tokens de la misma solicitud desde ambas rutas y compáralos con un diff, y comprueba que los tokens especiales hayan llegado como sus ids reservados y no como los bytes que los deletrean.

## Respuesta completa

### El modelo nunca ve el JSON

El servicio sostiene una lista de pares de rol y contenido. El modelo ve una secuencia plana construida por la plantilla de chat, que inserta marcadores como un token de inicio de texto, un encabezado por cada rol y un token de fin de turno después de cada mensaje, con saltos de línea específicos entre ellos. Cada familia de modelo la presenta distinto. La plantilla es parte del modelo, igual que el vocabulario.

### Las tres formas en que se rompe

1. **Una plantilla distinta.** El servicio usó un formato genérico o una versión más vieja. Cada mensaje ahora cae en un marco que el modelo nunca vio, y el marcador de fin de turno que aprendió está ausente o mal colocado, así que nunca predice el token de parada.
2. **Tokens especiales deletreados.** Los tokens especiales se reconocen por coincidencia exacta antes del bucle de fusión y se mapean a ids fijos. Si el servicio construyó el prompt como texto simple y lo codificó con la opción de permitir tokens especiales apagada, la cadena del marcador se volvió bytes y piezas ordinarios. El modelo ve texto que parece un marcador y no lo es.
3. **Desajuste del token de parada.** El servicio para en el id genérico de fin de secuencia mientras el modelo emite su id de fin de turno. La generación continúa más allá del final real.

### El chequeo que lo zanja

```text
ids_notebook = tokenizer(chat_template(messages))
ids_service  = ids the service sent to the engine
diff the two lists; the first difference is the bug
```

Luego decodifica cada id de vuelta a su cadena y busca un marcador que se decodificó como varias piezas en vez de un id reservado. Si las dos listas coinciden, la entrada está bien y el token de parada es lo siguiente que hay que revisar: compara los ids de parada en la configuración del servicio con el id de fin de turno que la plantilla pone después de cada mensaje.

### La corrección

Usa la función de plantilla del modelo mismo, pasa los tokens especiales por la ruta de id reservado y configura el token de parada al id con el que la plantilla termina un turno. Congela el archivo del tokenizador y la plantilla junto con los pesos.

## Seguimientos

- **Nivel 2:** ¿Qué hace el token de fin de turno en inferencia? Esperado: es la señal del modelo de que la respuesta está completa; el servidor debe parar en ese id, o la generación corre hasta el límite.
- **Nivel 3:** Un usuario teclea la cadena literal de un token especial en la caja de chat. ¿Qué debería pasar? Esperado: con la opción de permitir tokens especiales apagada se vuelve bytes ordinarios, que es el valor predeterminado seguro para texto de usuario; con ella encendida, el usuario podría inyectar un marcador de control.
- **Nivel 3:** ¿Cómo probarías una implementación de plantilla? Esperado: construye la secuencia para una lista de mensajes fija y compárala id por id con la salida del código de plantilla del modelo mismo.
- **Nivel 4:** La plantilla es correcta y los ids aún difieren entre notebook y servicio. ¿Qué más? Esperado: una versión distinta del archivo del tokenizador, un paso de normalización distinto, o una configuración distinta para agregar tokens especiales al inicio; calcula el hash del archivo del tokenizador y compara los flags.

## Respuestas equivocadas

- "La temperatura de muestreo está muy alta en el servicio." La temperatura cambia qué token se escoge, no si el token de parada se predice alguna vez; los ids difieren antes del muestreo.
- "El fine-tuning sobreajustó." Los mismos pesos se comportan en el notebook; la diferencia está en el formato de la entrada.
- "Recorta la salida en el cliente." Eso esconde el síntoma y el modelo aún desperdicia cómputo en texto que no debería generar.

## Enseñado en

La [lección sobre construcción de tokenizadores](../../../phases/10-llms-from-scratch/02-building-a-tokenizer/) muestra las plantillas y la ruta de tokens especiales, el [capstone sobre BPE](../../../phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/) explica la opción para permitir tokens especiales, y la [lección sobre subpalabras](../../../phases/05-nlp-foundations-to-advanced/19-subword-tokenization/) lista las trampas de deriva y de espacios.