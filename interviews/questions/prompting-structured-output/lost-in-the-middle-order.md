---
id: lost-in-the-middle-order
title: Where each part of the context goes, and why
card: prompting-structured-output
kind: concept
level: 2
roles: [applied-ai-engineer, agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [screen, system-design]
tags: [context-engineering, lost-in-the-middle, token-budget, ordering]
minutes: 8
lessons: [phases/11-llm-engineering/05-context-engineering]
manuals: []
practice: []
cheatsheet: [context-engineering]
related: [prompting-structured-output/tool-budget-fifty-tools, prompting-structured-output/timestamp-kills-the-cache]
updated: 2026-11-03
---

Armas un prompt desde un mensaje de sistema, diez documentos recuperados, el historial de chat hasta ahora y la pregunta del usuario. ¿En qué orden los colocas, y qué evidencia lo decide?

## Respuesta corta

Pon el system prompt y las instrucciones críticas primero, la pregunta actual y el contexto más relevante al final, y el material de menor prioridad en el medio. La evidencia es el hallazgo de lost-in-the-middle: con un documento relevante entre 20, la precisión era de 85 a 90 por ciento cuando se sentaba al principio o al final y caía a 60 a 70 por ciento en el medio. Si un punto clave tiene que sentar en el medio, repítelo al final.

## Respuesta completa

### El hallazgo

Los modelos prestan mejor atención al inicio y al final del contexto. El estudio colocó un documento relevante entre 20 irrelevantes y lo movió. Al principio o al final, 85 a 90 por ciento de precisión. En el medio, 60 a 70 por ciento. La lección lo generaliza como una caída de 10 a 20 por ciento para información al 40 a 70 por ciento del camino a través del contexto.

### El presupuesto

| Componente | Tamaño típico |
|---|---|
| System prompt | unos 500 tokens |
| Definiciones de herramientas | 2K a 8K tokens |
| Contexto recuperado | 2K a 10K tokens |
| Historial de conversación | 2K a 20K tokens |
| Ejemplos few-shot | 1K a 3K tokens |
| Query del usuario | 100 a 500 tokens |
| Reserva de generación | 2K a 8K tokens |

Cada token en la ventana desplaza un token que podría llevar más señal. Un prompt de 10K que es 90 por ciento señal gana a un prompt de 100K que es 10 por ciento señal.

### No incluyas los diez documentos

Una mala recuperación es peor que ninguna; llena la ventana de ruido y engaña al modelo. Puntúa cada documento contra la consulta y suelta los que estén por debajo de un umbral. Si recuperaste 10 chunks y 3 son relevantes, conserva los 3.

### El reorder

La función de la lección ordena los documentos por puntuación, envía los ranks impares al frente en orden y los ranks pares al fondo en reversa, para que los mejores se sienten en ambos extremos y los más débiles en el medio. Luego el historial, comprimido en un summary cuando pasa un umbral, luego la pregunta al final, con 2,000 a 4,000 tokens reservados para la respuesta.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué no incluir los diez documentos recuperados? Esperado: una mala recuperación es peor que ninguna; puntúa cada uno contra la consulta, suelta los que estén por debajo de un umbral, y conserva los 3 relevantes sobre 10 mediocres.
- **Nivel 2:** ¿Qué reservas al final de la ventana, y cuánto? Esperado: el presupuesto de generación, al menos 2,000 a 4,000 tokens, o el modelo no tiene espacio para responder.
- **Nivel 3:** ¿Cómo coloca el reorder de la lección cinco documentos scoreados? Esperado: ordenados por puntuación, los ranks impares van al frente en orden y los pares van al fondo en reversa, para que los mejores se sienten en ambos extremos.
- **Nivel 3:** El mismo system prompt se envía en cada turno. ¿Qué implica eso para su tamaño? Esperado: cada palabra se paga en cada llamada, así que mantenla tensa; la lección cita un asistente de código con unos 6,000 tokens de system prompt y definiciones de herramientas.

## Respuestas incorrectas

- "La ventana es enorme, más contexto siempre es mejor." Un prompt de 10K que es 90 por ciento señal gana a un prompt de 100K que es 10 por ciento señal; más contexto es más ruido para que la atención filtre.
- "Pon la pregunta primero para que el modelo sepa qué buscar." El final del contexto también recibe alta atención; la lección coloca la consulta actual al final y las instrucciones al principio.
- "El orden no importa, la atención ve todo." La caída medida en el medio es de 10 a 20 por ciento.

## Enseñado en

La lección de [context engineering](../../../phases/11-llm-engineering/05-context-engineering/) da los números de lost-in-the-middle, la tabla de presupuesto y la función de reorder.