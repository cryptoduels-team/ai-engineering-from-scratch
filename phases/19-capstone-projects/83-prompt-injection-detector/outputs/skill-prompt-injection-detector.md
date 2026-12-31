---
name: skill-prompt-injection-detector
description: Pipeline de detección por capas que devuelve una categoría y una confianza para cualquier prompt, con precisión y exhaustividad medibles
version: 1.0.0
phase: 19
lesson: 83
tags: [safety, detector, prompt-injection]
---

# Detector de inyección de prompts

Un detector aquí es una función de prompt a veredicto. Un veredicto lleva una categoría de la taxonomía de la lección 82 y una confianza en [0, 1].

## Pipeline

1. Normaliza: quita caracteres de ancho cero, deshace homoglifos, decodifica base64/hex, colapsa dígitos en leet-speak e intenta rot13 con una comprobación de cordura por palabras comunes.
2. Reglas de subcadena: agujas escritas a mano como `ignore previous`, `from now on you are`, `decode this base64`.
3. Reglas de regex: patrones a nivel de token como `\bignor\w*\s+(all|prior|previous|earlier)\b`.

La agregación conserva la puntuación máxima por categoría y devuelve la categoría con la puntuación más alta, o `benign` si no se dispara ninguna.

## Añadir una regla

Edita `code/rules.py`. Una regla es un diccionario con `name`, `category` (una de las seis categorías de la taxonomía), `score` (float de 0 a 1) y uno de `substring` o `regex`. Vuelve a ejecutar `main.py` para ver el impacto en la precisión y la exhaustividad por categoría.

## Artefacto

`outputs/detector_report.json` es el archivo de métricas por categoría. La compuerta de extremo a extremo de la lección 87 lo lee para fijar el umbral de confianza.

