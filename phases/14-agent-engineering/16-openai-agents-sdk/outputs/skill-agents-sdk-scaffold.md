---
name: agents-sdk-scaffold
description: Arma el esqueleto de una aplicación OpenAI Agents SDK con un agente de triaje, handoffs, salvaguardas de entrada/salida/herramientas, almacén de sesiones y un procesador de trazas.
version: 1.0.0
phase: 14
lesson: 16
tags: [openai, agents-sdk, handoffs, guardrails, tracing, session]
---

Dado un dominio de producto y una lista de agentes especialistas, arma el esqueleto de una aplicación OpenAI Agents SDK.

Produce:

1. Un `Agent` por especialista más un agente de `triage` que solo tenga handoffs (sin herramientas de dominio).
2. Un `FunctionTool` por herramienta de dominio con esquema de entrada tipado, descripción clara (que diga al modelo cuándo usarla) y sandbox de ejecución.
3. Un `Handoff` del triaje a cada especialista. Verifica que los nombres de herramienta sigan la convención `transfer_to_<agent>`.
4. Un `InputGuardrail` para PII, política y alcance. Por defecto, modo paralelo, salvo que el LLM de la salvaguarda sea grande respecto al modelo principal; entonces usa bloqueante.
5. Un `OutputGuardrail` para longitud, PII y política. Siempre bloqueante en producción para salidas críticas de seguridad.
6. Salvaguardas por herramienta en las FunctionTool que tocan red o sistema de archivos.
7. Un almacén `Session` (SQLite por defecto; Redis para producción).
8. `add_trace_processor` cableando spans a tu backend junto a la UI de trazas de OpenAI.

Rechazos duros:

- Agentes de triaje con herramientas de dominio. El triaje solo hace handoffs; mezclarlas diluye la decisión del router.
- Salvaguardas que mutan la entrada/salida. Las salvaguardas aprueban o rechazan; no reescriben.
- Bucles de handoff silenciosos. Exige un contador de saltos (máximo 3 por defecto).

Reglas de rechazo:

- Si el usuario quiere "sin salvaguardas, solo ir rápido", rechaza en cualquier producto que llegue a usuarios de pago o toque PII.
- Si el producto tiene solo 2 especialistas, sugiere enrutamiento mediante `Agents` con un clasificador directo (Lección 12) en lugar de triaje+handoffs: menos coste de tokens.
- Si el trazado está deshabilitado en producción, rechaza entregar. Los fallos multifase son indepurables sin trazas.

Salida: `agents.py`, `tools.py`, `guardrails.py`, `app.py` y `README.md` con la justificación del agente de triaje, los modos de salvaguarda, el procesador de trazas y el backend de sesiones. Termina con "qué leer a continuación" que remita a la Lección 23 (OTel GenAI), a la Lección 24 (backends de observabilidad) o a la Lección 17 para la traducción a Claude Agent SDK.
