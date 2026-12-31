# FinOps para LLMs — Economía unitaria y atribución multi-tenant

> El FinOps tradicional falla con el gasto en LLM. Los costos son transacciones de tokens, no uptime de recursos. Las etiquetas no mapean — una llamada a la API es una transacción, no un activo. Las decisiones de ingeniería (diseño de prompts, ventana de contexto, longitud de salida) son decisiones financieras. El playbook de 2026 tiene tres dimensiones de atribución que instrumentar desde el primer día: por usuario (`user_id`) para el precio por asiento y la expansión, por tarea (`task_id` + `route`) para el costo por superficie de producto y la priorización, por tenant (`tenant_id`) para la economía unitaria y la renovación. Cuatro capas de tokens — prompt, tool, memoria, respuesta — un solo bucket oculta el gasto. Escalera de enforcement para productos multi-tenant: rate limits por tenant (2-3x el pico esperado, 429 claro + retry-after); tope de gasto diario (1.5-3x el techo contratado; dispara endurecimiento del rate limit + alerta); kill switches con z-score de gasto > 4 (auto-pausa + page al on-call). Patrones de atribución: tag-and-aggregate, telemetry-joiner (trace-ID → facturación; máxima precisión), sampling-and-extrapolation, model-based allocation, event-sourced, real-time streaming. Métrica unitaria: costo por consulta resuelta, costo por artefacto generado — no $/M tokens. La etiquetación retroactiva siempre falla; instrumenta al crear la solicitud.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, simulador de juguete de atribución de costos con kill switch)
**Prerrequisitos:** Fase 17 · 13 (Observabilidad), Fase 17 · 14 (Caché)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Explicar por qué el FinOps tradicional (etiquetas + tiers) falla con el gasto en LLM y nombrar las tres nuevas dimensiones de atribución.
- Enumerar las cuatro capas de tokens (prompt, tool, memoria, respuesta) y por qué la facturación en un solo bucket oculta el costo.
- Diseñar una escalera de enforcement (rate limit → tope de gasto → kill switch) para un producto multi-tenant.
- Elegir una métrica unitaria (costo por consulta resuelta / artefacto) en lugar de $/M tokens.

## El problema

Tu factura dice $40,000. No sabes:
- Qué tenant lo gastó.
- Qué funcionalidad del producto lo originó.
- Si algún usuario en particular fue abusivo.
- Si el culpable fue el bloat del prompt, las tool calls o la amplificación de memoria.

El tag-and-aggregate del lado del proveedor funciona para recursos en la nube (EC2, S3), donde las etiquetas se propagan a las partidas de la factura. Las llamadas a la API de LLM no se auto-etiquetan — tienes que estampar usuario/tarea/tenant en el punto de llamada y arrastrarlo hasta el final. La atribución retroactiva siempre pierde casos límite.

## El concepto

### Tres dimensiones de atribución

**Por usuario** (`user_id`): quién está costando qué. Impulsa el precio por asiento, las conversaciones de expansión e identifica a los power users.

**Por tarea** (`task_id` + `route`): qué superficie del producto cuesta qué. Impulsa la priorización de funcionalidades y las decisiones de eliminar funcionalidades caras.

**Por tenant** (`tenant_id`): qué cliente es rentable. Impulsa la economía unitaria, el precio de renovación y los umbrales de tier.

Instrumenta las tres en el punto de llamada desde el día uno. Lo retroactivo siempre es peor.

### Cuatro capas de tokens

| Capa | Ejemplo | % típico del total |
|-------|---------|---------------------|
| Prompt | system + entrada del usuario | 40-60% |
| Tool | resultados de tool-calls retroalimentados | 20-40% (cargas de trabajo de agentes) |
| Memoria | conversación previa / documentos recuperados | 10-30% |
| Respuesta | salida del modelo | 10-30% |

Agrupar las cuatro juntas vuelve ciega la optimización. Sepáralas en tu esquema de atribución.

### Escalera de enforcement

1. **Rate limit** por tenant. 2-3x el pico esperado. Devolver 429 con `Retry-After`. El tenant percibe fricción; no hay factura sorpresa.

2. **Tope de gasto diario** por tenant. 1.5-3x el techo contratado. Disparador: endurecer el rate limit + alertar a customer-success.

3. **Kill switch** con z-score de gasto > 4 respecto de la línea base del tenant. Auto-pausar el tenant; paginar al on-call; escalar a ops + CS.

### Patrones de atribución

- **Tag-and-aggregate**: estampar headers de metadata; agregar después. Simple; tosco.
- **Telemetry joiner**: unir trazas a la facturación vía trace IDs. Máxima precisión. Lo que hacen los equipos maduros.
- **Sampling + extrapolation**: muestrear 5-10% y multiplicar. Rentable para un gasto aproximado; pierde las colas.
- **Model-based allocation**: regresión para inferir el factor de costo. Para datos legacy sin etiquetas.
- **Event-sourced**: el costo como eventos en un stream (Kafka / Kinesis). Tiempo real.
- **Real-time streaming**: actualizaciones del dashboard en menos de un segundo.

### El costo por X es la métrica unitaria

$/M tokens es jerga de proveedor. Métricas de producto:

- Costo por ticket de soporte resuelto.
- Costo por artículo generado.
- Costo por tarea de agente exitosa.
- Costo por minuto de sesión de usuario.

Ata el costo a un resultado de producto. Si no, la optimización queda sin ancla.

### Forma de la traza de atribución de costos

```
trace_id: abc123
  user_id: u_42
  tenant_id: t_7
  task_id: task_classify_doc
  route: model_haiku
  layers:
    prompt_tokens: 1800
    tool_tokens: 600
    memory_tokens: 400
    response_tokens: 150
  cost_usd: 0.0135
  cached_input: true
  batch: false
```

Emítela en cada llamada. Guárdala en el data lake. Agrega por dimensión. El stack de observabilidad de la Fase 17 · 13 es donde vive esto.

### El stack de ahorros compuestos

Stack: cache + batch + route + gateway. Con los cuatro:
- Cache L2 (Fase 17 · 14): entrada ~10x más barata.
- Batch (Fase 17 · 15): 50% de descuento.
- Enrutar a modelo barato (Fase 17 · 16): reducción de costo del 60%.
- Eficiencia de gateway (Fase 17 · 19): redundancia + retries.

Mejor caso apilado: ~5-10% del baseline ingenuo. La mayoría de los equipos tiene 2-3 palancas activas; pocos apilan las cuatro.

### Números que deberías recordar

- Dimensiones de atribución: por usuario, por tarea, por tenant.
- Cuatro capas de tokens: prompt, tool, memoria, respuesta.
- Kill switch: z-score de gasto > 4.
- Métrica unitaria: costo por consulta resuelta, no $/M tokens.
- Optimizaciones apiladas: ~5-10% del baseline es posible.

```figure
i4-spend-ladder
```

## Úsalo

`code/main.py` simula un servicio de LLM multi-tenant con la escalera de enforcement de tres niveles. Inyecta un tenant abusivo y demuestra el disparo del kill switch.

## Ponlo en producción

Esta lección produce `outputs/skill-finops-plan.md`. Dado el producto y la escala, diseña el esquema de atribución y la escalera de enforcement.

## Ejercicios

1. Ejecuta `code/main.py`. ¿Con qué z-score dispara el kill switch? ¿Cómo eliges el umbral?
2. Diseña un dashboard de costos por tenant y por tarea. ¿Cuáles son las 5 vistas que construyes primero?
3. Tu tenant más grande tiene economía unitaria negativa. Propón tres intervenciones ordenadas por impacto en el cliente.
4. Calcula el costo por ticket resuelto para un producto de soporte: 3M tokens/ticket, ~800 tickets/día, toda la entrada a la tarifa cacheada de GPT-5 de $0.125/M (precio de lista al lanzamiento; consulta la rate card vigente).
5. Argumenta si la etiquetación retroactiva puede llegar a funcionar. ¿Cuándo es aceptable?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|------------------------|
| Atribución por usuario | "costo a nivel de usuario" | `user_id` estampado en cada llamada |
| Atribución por tarea | "costo de funcionalidad" | `task_id` + `route` identifican la superficie de producto |
| Atribución por tenant | "costo de cliente" | `tenant_id`; impulsa la economía unitaria |
| Cuatro capas de tokens | "capas de costo" | prompt + tool + memoria + respuesta |
| Rate limit | "429 guard" | Techo por tenant aplicado en el gateway |
| Tope de gasto diario | "techo diario" | Presupuesto acotado al tenant con alerta |
| Kill switch | "auto-pausa" | El z-score de gasto > 4 dispara la auto-suspensión |
| Costo por consulta resuelta | "métrica unitaria de producto" | Costo atado a un resultado de producto, no a tokens |
| Telemetry joiner | "trace-to-billing" | Patrón de atribución de máxima precisión |
| Optimización apilada | "cache+batch+route+gateway" | Ahorros compuestos hasta ~5-10% del baseline |

## Lecturas adicionales

- [FinOps Foundation — FinOps for AI Overview](https://www.finops.org/wg/finops-for-ai-overview/)
- [FinOps School — Cost per Unit 2026 Guide](https://finopsschool.com/blog/cost-per-unit/)
- [Digital Applied — LLM Agent Cost Attribution 2026](https://www.digitalapplied.com/blog/llm-agent-cost-attribution-guide-production-2026)
- [PointFive — Managed LLMs in Azure OpenAI](https://www.pointfive.co/blog/finops-for-ai-economics-of-managed-llms-in-azure-open-ai)