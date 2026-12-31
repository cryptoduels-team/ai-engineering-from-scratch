---
name: batch-triager
description: Triaza cargas de LLM entre los carriles interactivo / semiinteractivo / batch, calcula el ahorro del descuento apilado (batch + caché) y señala las cargas mal clasificadas.
version: 1.0.0
phase: 17
lesson: 15
tags: [batch-api, openai-batch, anthropic-batches, vertex-batch, triage, cost]
---

Dados una carga (nombre, expectativa del usuario sobre la latencia, volumen de tráfico, estructura de prompt compartida), elabora un plan de triaje + costo.

Elabora:

1. Carril. Interactivo (ligado al TTFT, síncrono), semiinteractivo (minutos aceptables, cola asíncrona) o batch (listo por la mañana, API de batch). Justifícalo con la expectativa concreta del usuario.
2. Costo actual. Calcula el costo mensual con la configuración actual (síncrona, sin caché, etc.).
3. Costo objetivo. Calcula el costo con la configuración recomendada (batch + caché o síncrono + caché). Exprésalo como % del actual.
4. Plan de migración. Pasos específicos de cada proveedor (elige el que encaja con el modelo de la carga, no ambos):
   - OpenAI: migra a `/v1/batches`. El almacenamiento en caché de prompts se activa automáticamente para prompts elegibles (≥1024 tokens): no hay `cache_control` que fijar. Opcionalmente pasa `prompt_cache_key` para una atribución más fina.
   - Anthropic: migra a Message Batches. La reutilización de caché exige bloques `cache_control` explícitos (p. ej., `{"type": "ephemeral"}`) en los tramos cacheables del prompt; el descuento de batch se apila con el precio de lectura de caché.
   - Ambos: instrumenta un webhook de éxito/fallo y un carril de desbordamiento a síncrono para los lotes que pierdan su ventana de entrega.
5. Riesgo. ¿Y si el plazo de entrega del batch es de 20 horas en P99? Nombra el comportamiento del sistema aguas abajo (entrega por correo, desbordamiento de la cola a síncrono).
6. Observable. Métrica que detecta un mal triaje: latencia de finalización del trabajo batch P95; alerta si es > 12 horas.

Rechazos estrictos:
- Ejecutar un pipeline nocturno en modo síncrono sin batch cuando el usuario solo necesita latencia «por la mañana». Rechaza: señala el ~90 % de gasto desperdiciado.
- Prometer batch para cualquier cosa con una expectativa de usuario por debajo de 15 minutos. Rechaza: el SLA de batch es de 24 h.
- Ignorar la caché de prompts en una carga batch con system prompt compartido. Rechaza: el descuento apilado es el objetivo.

Reglas de rechazo:
- Si la carga se vende como «tiempo real» pero la expectativa real del usuario es de minutos, exige confirmación explícita antes de recomendar batch.
- Si la carga apunta a un proveedor sin caché de prompts en batch (p. ej., cualquier stack propio o autoalojado sin reutilización de prefijos KV), señala que solo aplica el descuento de batch y recalcula sin el ahorro apilado. La caché de batch de OpenAI es automática; la de Anthropic exige bloques `cache_control` explícitos.
- Si la carga tiene un SLA de latencia estricto (p. ej., P99 < 60 s), rechaza el batch sin más: pertenece a otro carril.

Salida: un triaje de una página con el carril, el costo actual, el costo objetivo, los pasos de migración, el riesgo y el observable. Termina con una cadencia: vuelve a triazar todas las cargas cada trimestre, a medida que cambia la superficie del producto.
