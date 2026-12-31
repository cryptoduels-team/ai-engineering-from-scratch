---
id: cot-when-it-hurts
title: Where step-by-step prompting helps and where it costs
card: prompting-structured-output
kind: concept
level: 1
roles: [applied-ai-engineer, agentic-ai-engineer, ai-developer-relations-engineer]
rounds: [screen, ml-breadth]
tags: [chain-of-thought, reasoning, latency, cost]
minutes: 7
lessons: [phases/11-llm-engineering/02-few-shot-cot]
manuals: []
practice: []
cheatsheet: [prompt-engineering]
related: [prompting-structured-output/self-consistency-at-temperature-zero, prompting-structured-output/few-shot-example-count]
updated: 2026-11-03
---

Tu equipo añade "piensa paso a paso" a cada prompt del producto, incluyendo un clasificador de alto volumen y las llamadas a un modelo de razonamiento. ¿Dónde ayuda eso, dónde daña, y por qué?

## Respuesta corta

Ayuda en problemas multi-paso, donde cada token de razonamiento se vuelve contexto para el siguiente y el modelo calcula su camino hacia la respuesta. Daña en el recall simple y en la clasificación de paso único, donde añade 50 a 200 tokens de razonamiento por consulta sin ganancia, y en modelos de razonamiento, que ya corren una cadena de pensamiento internamente y pueden empeorar con la instrucción extra. Escoge la técnica por tarea desde el requisito de precisión, el presupuesto de latencia y el costo.

## Respuesta completa

### Por qué funciona

Un transformer sin una cadena visible tiene que comprimir todo el razonamiento en el estado oculto de un forward pass. Con la cadena, los pasos intermedios son tokens, y cada token extiende el contexto para el siguiente. En el benchmark de matemáticas de nivel escolar la lección muestra un modelo que pasa de 78 por ciento zero-shot a 91 por ciento solo con la frase y a 95 por ciento con ejemplos trabajados.

### Dónde no paga

- **Recall factual simple y clasificación de paso único.** No hay nada que razonar, y la cadena es overhead puro.
- **Tareas de alto throughput y baja complejidad.** Los 50 a 200 tokens extra en cada llamada son costo y latencia.
- **Modelos de razonamiento.** Corren la cadena internamente antes de responder; la instrucción es redundante y a veces contraproducente.
- **Problemas de búsqueda amplia.** En el puzzle aritmético de la lección, el prompting estándar resolvió 7.3 por ciento de los casos, una cadena simple resolvió 4.0 por ciento, y una búsqueda en árbol sobre ramas resolvió 74 por ciento.

### Escoge por tarea

| Técnica | Llamadas | Overhead de tokens | Calza |
|---|---|---|---|
| Zero-shot | 1 | ninguno | tareas simples |
| Few-shot | 1 | 200 a 500 tokens | match de formato |
| Cadena zero-shot | 1 | 50 a 200 tokens | un lift rápido de razonamiento |
| Cadena few-shot | 1 | 300 a 600 tokens | la mejor llamada simple |
| Self-consistency con 5 samples | 5 | cinco veces los tokens | razonamiento de alto riesgo |

## Preguntas de seguimiento

- **Nivel 1:** ¿Por qué escribir los pasos eleva la precisión? Esperado: cada token de razonamiento se vuelve contexto para el siguiente token, así que el modelo calcula la respuesta en pasos en vez de en un pase.
- **Nivel 2:** ¿Qué paga el clasificador por la frase extra? Esperado: 50 a 200 tokens de razonamiento por consulta, que a volumen son costo y latencia sin ganancia de precisión.
- **Nivel 2:** ¿Por qué dejar fuera la frase para un modelo de razonamiento? Esperado: ya corre su cadena internamente antes de la respuesta, así que la instrucción es redundante y a veces contraproducente.
- **Nivel 3:** ¿Hay una tarea donde una cadena simple sea peor que una respuesta simple? Esperado: sí, el puzzle de búsqueda de la lección, donde la cadena resolvió menos casos que el prompting estándar y una búsqueda en árbol resolvió la mayoría.

## Respuestas incorrectas

- "Nunca daña, en el peor caso es neutral." Cuesta tokens en cada llamada, y bajó la precisión en el puzzle de búsqueda amplia y en modelos de razonamiento.
- "Few-shot y chain of thought son lo mismo." Few-shot muestra ejemplos; chain of thought muestra razonamiento; los dos se combinan en few-shot chain of thought.
- "Siempre corrrelo a temperatura cero." Una cadena simple a cero está bien, pero muestrear varias cadenas para un voto necesita temperatura por encima de cero, o cada sample es idéntico.

## Enseñado en

La lección de [few-shot y chain-of-thought](../../../phases/11-llm-engineering/02-few-shot-cot/) da el mecanismo, la tabla del benchmark, los casos donde la cadena daña y la comparación de técnicas.