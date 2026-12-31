---
id: read-the-constrained-decoder
title: Read the constrained generation loop
card: prompting-structured-output
kind: code-reading
level: 2
roles: [applied-ai-engineer, inference-engineer, agentic-ai-engineer]
rounds: [coding, ml-depth]
tags: [constrained-decoding, logit-processor, fsm, code-reading]
minutes: 8
lessons: [phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding]
manuals: []
practice: []
cheatsheet: [structured-outputs]
related: [prompting-structured-output/answer-before-reasoning, prompting-structured-output/json-mode-is-not-a-schema]
updated: 2026-11-03
---

Lee este loop de generación restringida de la lección. Explica qué hace la máscara a las probabilidades, qué registra el estado de la máquina, y por qué el bucle puede terminar siendo más rápido que la generación sin restricciones.

```python
def mask_logits(logits, valid_token_ids):
    mask = [float("-inf")] * len(logits)
    for tid in valid_token_ids:
        mask[tid] = logits[tid]
    return mask


def generate_constrained(model, tokenizer, prompt, fsm):
    ids = tokenizer.encode(prompt)
    state = fsm.initial_state
    while not fsm.is_accept(state):
        logits = model.next_token_logits(ids)
        valid = fsm.valid_tokens(state, tokenizer)
        logits = mask_logits(logits, valid)
        tok = sample(logits)
        ids.append(tok)
        state = fsm.transition(state, tok)
    return tokenizer.decode(ids)
```

## Respuesta corta

La máscara pone el logit de cada token inválido en negativo infinito, así que después del softmax esos tokens llevan probabilidad cero y el sampler solo puede escoger un token que mantenga la salida dentro de la gramática. La máquina guarda la posición en la gramática alcanzada hasta ahora, y `valid_tokens` devuelve los tokens que la hacen avanzar sin salir de un path de aceptación. Puede ser más rápido porque el espacio de búsqueda se encoge, y porque una posición donde solo un token es válido no necesita ninguna llamada al modelo.

## Respuesta completa

### Recorre el bucle

1. Encodea el prompt y arranca la máquina en su estado inicial.
2. Hasta que la máquina acepte: pídele al modelo los logits del siguiente token sobre todo el vocabulario.
3. Pregúntale a la máquina qué token ids son válidos en el estado actual.
4. Reemplaza cada logit otro con negativo infinito; los válidos conservan su valor.
5. Muestrea desde los logits enmascarados, añade el token, y mueve la máquina al siguiente estado.
6. Decodifica los ids.

La pieza entre el modelo y el sampler es el logit processor. Nada en el modelo cambia; la edición es a los logits de un paso.

### De dónde viene el conjunto válido

De una gramática compilada. Una máquina de estados finita construida desde un regex o un JSON Schema da un lookup de tiempo constante de los tokens válidos por estado. Un motor de gramática libre de contexto maneja la recursión que una máquina finita no puede expresar. Los inference servers envían la misma idea como guided decoding, con modos de JSON, regex, choice y gramática.

### Por qué puede correr más rápido

Dos razones de la lección. El espacio de búsqueda next-token se encoge. Y una implementación lista salta la llamada al modelo para tokens forzados: cuando la gramática deja exactamente un token válido, como el scaffolding de un nombre de clave, el token se añade sin generación. Este código aún no hace eso.

### Lo que este código no arregla

Una gramática demasiado estricta hace que el modelo invente un valor, porque ningún token válido le deja decir desconocido. Un enum enorme compila lento. Un esquema recursivo no calza con una máquina finita. Y una librería de retry que valida después de la generación no hace nada de esto; nunca toca los logits.

## Preguntas de seguimiento

- **Nivel 2:** ¿De dónde saca `valid_tokens` su respuesta? Esperado: de la gramática compilada; una máquina de estados finita da un lookup de tiempo constante por estado.
- **Nivel 2:** ¿Qué hace una implementación de producción que este loop no? Esperado: saltar tokens forzados; cuando exactamente un token es válido se añade sin una llamada al modelo.
- **Nivel 3:** ¿Qué schemas derrotan a una máquina de estados finita? Esperado: los recursivos, como comentarios anidados o un árbol de sintaxis, que necesitan un motor de gramática libre de contexto.
- **Nivel 3:** La gramática fuerza un patrón de fecha estricto y la fuente no tiene fecha. ¿Qué produce el bucle? Esperado: una fecha inventada bien formada, porque ningún token válido le deja al modelo decir desconocido; permite null o un sentinel en la gramática.

## Respuestas incorrectas

- "La máscara cambia los pesos del modelo." No cambia nada en el modelo; edita los logits de un paso antes del sampleo.
- "El decoding restringido siempre ralentiza la generación." La lección lo llama a menudo más rápido: un espacio de búsqueda más pequeño, y tokens forzados que saltan la llamada al modelo.
- "Una librería de retry hace lo mismo." Formatea el esquema en el prompt y valida a posteriori; no toca los logits.

## Enseñado en

La lección de [decoding restringido](../../../phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/) da este loop, el logit processor, el argumento de velocidad y las trampas de la gramática.