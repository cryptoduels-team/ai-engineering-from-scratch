---
id: constrained-decoding-how
title: How a grammar edits the logits and why it can be faster
card: tokenization-decoding
kind: concept
level: 2
roles: [applied-ai-engineer, agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [ml-depth, system-design]
tags: [constrained-decoding, logit-processor, json-schema, finite-state-machine, structured-output]
minutes: 8
lessons: [phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding]
manuals: []
practice: []
cheatsheet: [structured-outputs]
related: []
updated: 2026-11-03
---

Un prompt de clasificador pide una de tres etiquetas y el modelo responde con un párrafo, así que el analizador truena. Existen tres capas de corrección. Explica cómo funciona la más fuerte a nivel de los logits, y por qué a menudo es más rápida que la generación libre, no más lenta.

## Respuesta corta

El prompting lo pide amablemente, una API de salida estructurada del proveedor lo hace en el servidor, y el constrained decoding lo hace localmente editando los logits. En cada paso un logit processor computa qué tokens del vocabulario pueden avanzar la gramática objetivo, un JSON schema, un regex o una gramática libre de contexto compilada a una máquina de estados, y pone todos los demás logits en menos infinito, de modo que el softmax pone probabilidad solo en continuaciones válidas y una salida inválida es inalcanzable. Puede ser más rápida porque el espacio de búsqueda se encoge y porque los tokens que la gramática fuerza, como un nombre de clave fijo, se emiten sin un paso del modelo.

## Respuesta completa

### Las tres capas

1. **Prompting.** "Return only the JSON object." La lección lo sitúa en ~80 por ciento de cumplimiento en modelos fuertes y menor en los pequeños. No es un contrato.
2. **Salida estructurada nativa.** El proveedor corre la restricción de su lado. Confiable para los esquemas que admite; atado a ese proveedor.
3. **Constrained decoding.** La restricción corre en tu propio bucle de decodificación y funciona con cualquier modelo local.

### El bucle

```python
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

La máquina de estados rastrea cuánto de la gramática está satisfecho. `valid_tokens` devuelve los tokens del vocabulario que mantienen la máquina en un camino de aceptación; la máscara pone el resto en menos infinito. El vocabulario es de ~100k tokens, así que la máscara se computa por estado por adelantado.

### Máquina de estados o motor de gramática

Un regex o un JSON schema plano compilan a una máquina de estados finita con una búsqueda de tiempo constante de tokens válidos por estado. Los esquemas recursivos, los comentarios anidados o un árbol de sintaxis necesitan un motor de gramática libre de contexto, que maneja recursión con un costo extra de decodificación cercano a cero en las implementaciones actuales. Los servidores de inferencia exponen ambos como decodificación guiada (guided decoding).

### Por qué puede ser más rápida

Menos tokens candidatos significa una búsqueda efectiva más pequeña en cada paso. Más importante, tramos largos de la salida están completamente determinados por la gramática: la llave de apertura, una clave entrecomillada, los dos puntos. Una buena implementación salta el modelo para esos tokens y solo lo llama donde la gramática deja una elección.

### La biblioteca que no toca los logits

Un cliente basado en reintentos formatea el esquema dentro del prompt, analiza la salida y reintenta ante una falla de validación, 3 veces por defecto. Funciona a través de proveedores, y cada reintento cuesta latencia y dinero. Es un mecanismo distinto, no una versión más débil del mismo.

## Seguimientos

- **Nivel 2:** ¿Cuándo no basta una máquina de estados finita? Esperado: para schemas recursivos; la máquina aplana la recursión a una profundidad fija, y se necesita un motor de gramática libre de contexto.
- **Nivel 3:** ¿Qué garantiza el modo JSON simple de un proveedor, y qué no? Esperado: sintaxis JSON válida, no conformidad con tu schema; siempre envía un esquema completo.
- **Nivel 3:** ¿En qué se diferencia la biblioteca de reintentos del logit processor? Esperado: nunca cambia la distribución del modelo; valida después del hecho y reintenta, lo cual agrega latencia y costo por falla.
- **Nivel 4:** El esquema tiene un enum con 10,000 opciones y la compilación hace timeout. ¿Qué haces? Esperado: predice primero una lista corta de candidatos con un retriever, luego restringe la decodificación a esos.

## Respuestas equivocadas

- "El constrained decoding hace que la respuesta sea correcta." Hace que la respuesta sea válida para la gramática; una respuesta incorrecta pero bien formada aún pasa.
- "Chequear la gramática en cada token hace la generación más lenta." Los conjuntos de tokens válidos se precomputan por estado, y los tokens forzados saltan el modelo, así que a menudo es más rápida.
- "Suficientes ejemplos en el prompt alcanzan cumplimiento total." La cifra de la lección para prompting solo es ~80 por ciento; un contrato necesita los logits o el servidor.

## Enseñado en

La [lección de salidas estructuradas](../../../phases/05-nlp-foundations-to-advanced/20-structured-outputs-constrained-decoding/) construye el logit processor y compara las tres capas.