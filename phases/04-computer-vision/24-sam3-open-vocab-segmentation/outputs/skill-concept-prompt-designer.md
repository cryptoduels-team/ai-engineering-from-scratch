---
name: skill-concept-prompt-designer
description: Convierte enunciados de usuario en prompts de concepto de SAM 3 bien formados, con división, desambiguación y alternativas
version: 1.0.0
phase: 4
lesson: 24
tags: [sam3, open-vocab, prompt-engineering, segmentation]
---

# Diseñador de prompts de concepto

La exactitud de SAM 3 depende mucho de cómo se frasea el prompt de concepto. Esta skill normaliza enunciados de usuario en forma libre hacia prompts que SAM 3 maneja bien.

## Cuándo usarlo

- Construir una interfaz que acepte consultas de objetos en lenguaje natural.
- Exponer SAM 3 mediante una API donde los llamadores aguas arriba envían frases.
- Depurar coincidencias pobres de SAM 3: a menudo el prompt está mal formado, no el modelo.

## Entradas

- `utterance`: cadena cruda del usuario.
- `context`: pista de dominio opcional (p. ej. "vigilancia", "médico", "comercio minorista").
- `max_concepts`: conceptos máximos a extraer por enunciado; por defecto 5.

## Reglas que SAM 3 prefiere

- **Frases nominales cortas, no oraciones.** `"cat"` gana a `"there is a cat"`.
- **Sustantivos concretos.** `"skateboard"` gana a `"thing to ride on"`.
- **Modificadores inmediatamente antes del sustantivo.** `"red car"` gana a `"car that is red"`.
- **Minúsculas.** SAM 3 es robusto pero empíricamente un poco mejor en entradas en minúsculas.
- **Singular o plural.** Ambos funcionan; el plural ayuda cuando se esperan varias instancias.

## Pasos

1. **Tokeniza por separadores comunes**: coma, punto y coma, "and", "or", "&".
2. **Quita prefijos de relleno**: "find", "show me", "segment", "detect", "locate", "a", "an", "the".
3. **Conserva los modificadores preposicionales** solo si son visuales: `"striped red umbrella"` sí, `"umbrella from yesterday"` no (el `"from yesterday"` no está en la imagen).
4. **Desambigua colisiones** usando el `context` opcional:
   - `"window"` en contexto de vigilancia -> `"building window"`.
   - `"window"` en contexto médico -> a menudo error; sugiere al usuario que aclare.
5. **Alternativa**: usa la cadena exacta si la división produce cero conceptos *y* el enunciado contiene al menos un sustantivo concreto. Si no se puede extraer ningún sustantivo concreto, no emitas un concepto: devuelve solo las advertencias y pide al usuario que aclare (ver Reglas).
6. **Limita a `max_concepts`.** Si se extrajeron más conceptos de los que pidió quien llama, conserva los primeros `max_concepts` en el orden del enunciado y emite el resto bajo `dropped` con la razón `"exceeded max_concepts"`. Esto mantiene acotada la latencia cuando un usuario pega una enumeración larga.

## Formato de salida

```
[designed prompts]
  utterance:    <original>
  concepts:     ["concept_1", "concept_2", ...]
  dropped:      ["filler_1", ...]
  warnings:     ["concept too abstract", "may match many classes", ...]

[sam3 calls]
  For each concept run: sam3.detect(image, concept)
  Merge outputs with distinct concept tags per detection.
```

## Ejemplos

```
in:  "can you find me a cat or two dogs?"
out: ["cat", "dogs"]
dropped: ["can you find me", "a", "or two", "?"]
note: "dogs" kept plural because the utterance says "two dogs" — plural hint preserved.

in:  "segment the big red truck and the blue sedan"
out: ["big red truck", "blue sedan"]
dropped: ["segment", "the", "and"]

in:  "thing near the door"
out: ["door"]
warnings: ["'thing' is too abstract for SAM 3; fell back to 'door'"]

in:  "striped red umbrella, green hat, pink balloon"
out: ["striped red umbrella", "green hat", "pink balloon"]
```

## Reglas

- Nunca pases oraciones de más de 8 palabras a SAM 3: la exactitud cae por encima de eso.
- Cuando un enunciado no contiene sustantivos concretos extraíbles, no ejecutes SAM 3; devuelve las advertencias y pide aclaración.
- No dividas por puntuación dentro de cadenas entre comillas; conserva `"black and white cat"` como un solo concepto si está entre comillas.
- Registra siempre el enunciado original y los conceptos derivados para depuración en producción.
