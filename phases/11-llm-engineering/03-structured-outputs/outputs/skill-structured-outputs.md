---
name: skill-structured-outputs
description: Marco de decisión para elegir la estrategia de salida estructurada adecuada según el proveedor, la fiabilidad y la complejidad
version: 1.0.0
phase: 11
lesson: 03
tags: [structured-output, json, schema, constrained-decoding, pydantic, function-calling]
---

# Estrategia de salida estructurada

Cuando construyas una aplicación LLM que requiera datos estructurados, aplica este marco de decisión.

## Cuándo usar cada enfoque

**Basado en prompt ("Devuelve JSON")**: solo para prototipos. Aceptable en herramientas internas donde unos fallos de parseo ocasionales son tolerables. Añade un try/except con reintento. No lo uses nunca en pipelines de producción.

**Modo JSON (flag de la API)**: necesitas JSON válido garantizado pero el esquema es simple o flexible. Funciona cuando validas la forma en el lado de la aplicación. Disponible en: OpenAI, Anthropic (mediante uso de herramientas), Google.

**Modo esquema (decodificación restringida)**: sistemas de producción en los que toda salida debe coincidir con un esquema concreto. Cero fallos de parseo. Cero violaciones del esquema. Úsalo por defecto en cualquier tarea de extracción o clasificación en producción. Disponible en: salidas estructuradas de OpenAI, Outlines, Guidance.

**Llamada a funciones / uso de herramientas**: el modelo necesita elegir qué función llamar, no solo rellenar parámetros. Tienes varios esquemas y el modelo selecciona el adecuado. Úsalo también al integrarte con infraestructura existente de herramientas o funciones.

**Biblioteca Instructor**: quieres validación con Pydantic y reintento automático en cualquier proveedor. La mejor experiencia de desarrollo para proyectos en Python. Envuelve OpenAI, Anthropic, Google y modelos de código abierto.

## Guía por proveedor

**OpenAI:** usa `response_format` con el tipo `json_schema`. La decodificación restringida viene integrada. Los modelos Pydantic funcionan directamente. La implementación de salida estructurada más fiable.

**Anthropic:** usa el uso de herramientas para la salida estructurada. Define una sola herramienta con el esquema deseado. El modelo devuelve argumentos de llamada que coinciden con el esquema. Fiable, pero requiere el patrón de API de uso de herramientas.

**Modelos de código abierto (vLLM, Ollama):** usa Outlines o Guidance para la decodificación restringida. Estas bibliotecas compilan los JSON Schema en autómatas finitos que enmascaran los tokens inválidos durante la generación. Requiere ejecutar la inferencia en local.

## Pautas de diseño de esquemas

1. Mantén los esquemas planos cuando puedas. Los objetos anidados a más de 2 niveles aumentan los errores de extracción.
2. Usa enums para los campos categóricos. No confíes en que el modelo invente la cadena correcta.
3. Haz obligatorios los campos ambiguos con soporte explícito de null en lugar de opcionales. Obliga al modelo a decidir.
4. Añade descripciones a las propiedades del esquema. El modelo las lee como instrucciones.
5. Evita los tipos unión (oneOf/anyOf) salvo que hagan falta. Aumentan la complejidad de la decodificación.
6. Fija mínimo y máximo en los números. Atrapa valores extremos alucinados.
7. Usa minItems/maxItems en los arrays para evitar salidas vacías o sin límite.

## Patrones de fallo frecuentes y sus soluciones

- **El modelo envuelve el JSON en vallas de markdown**: cambia de basado en prompt a modo JSON o modo esquema
- **Válido según el esquema pero fácticamente erróneo**: añade un paso de validación con LLM como juez después de la extracción
- **Valores de enum inconsistentes**: pasa a decodificación restringida o añade normalización posterior
- **Faltan campos opcionales**: hazlos obligatorios o añade valores por defecto en el código de la aplicación
- **Extracción muy lenta**: la decodificación restringida añade un 5-15 % de latencia; reduce la complejidad del esquema si la latencia es sensible
- **Arrays grandes con elementos variados**: trocea la entrada y extrae por trozo, luego combina los resultados

## Escala de fiabilidad

| Enfoque | Éxito de parseo | Coincidencia con el esquema | Esfuerzo de configuración |
|----------|-------------|-------------|-------------|
| Basado en prompt | ~90% | ~80% | 1 minuto |
| Modo JSON | 100% | ~90% | 5 minutos |
| Modo esquema | 100% | ~99% | 15 minutos |
| Decodificación restringida | 100% | 100% | 30 minutos |
| Instructor + reintento | 100% | ~99.5% | 10 minutos |
