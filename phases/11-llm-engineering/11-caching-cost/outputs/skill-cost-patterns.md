---
name: skill-cost-patterns
description: Marco de decisión para la optimización de costes de LLM -- estrategias de caché, limitación de tasa, enrutamiento de modelos y controles de presupuesto
version: 1.0.0
phase: 11
lesson: 11
tags: [caching, cost-optimization, rate-limiting, model-routing, budget, llm-ops]
---

# Patrones de optimización de costes de LLM

Cuando construyas una aplicación LLM que necesite controlar costes, aplica este marco de decisión.

## Cuándo optimizar

**Optimiza de inmediato cuando:**
- El gasto mensual en LLM supere los $500 o el 10 % del presupuesto de infraestructura
- El coste por consulta esté por encima de $0.01 en un producto de consumo
- Tu prompt de sistema pase de 1.000 tokens y se envíe en cada petición
- Más del 30 % de las consultas sean duplicados o casi duplicados
- Estés escalando de 100 a 10.000+ usuarios diarios

**No optimices todavía cuando:**
- Tengas menos de 100 usuarios activos diarios y todavía estés validando el encaje producto-mercado
- El gasto mensual esté por debajo de $100 y crezca despacio
- Todavía estés iterando el diseño del prompt (la caché te ata a un prompt)

## Selección de la estrategia de caché

### Caché exacta

**Úsala cuando:** temperature=0, los prompts idénticos se repiten, se necesitan salidas deterministas.

```python
key = sha256(json.dumps({"model": m, "messages": msgs, "temp": 0}))
```

- Implementación: 30 minutos
- Tasa de aciertos: 10-25 % en la mayoría de apps, 40-60 % en bots de preguntas frecuentes
- Latencia: <1ms (búsqueda en diccionario)
- Riesgo: respuestas obsoletas si cambian los datos subyacentes

**Omítela cuando:** temperature > 0, cada consulta es única, se necesitan datos en tiempo real.

### Caché semántica

**Úsala cuando:** los usuarios hacen la misma pregunta con distintas palabras, productos con muchas preguntas frecuentes, atención al cliente.

- Implementación: 2-4 horas (embedding + similitud + almacenamiento)
- Tasa de aciertos: 15-35 % adicional sobre la caché exacta
- Latencia: 10-50ms (embedding + búsqueda ANN)
- Riesgo: falsos positivos (devolver la respuesta cacheada equivocada para una pregunta parecida pero distinta)

**Pautas de umbral:**
- 0.98+: muy conservador, casi sin falsos positivos, menor tasa de aciertos
- 0.95: buen equilibrio para preguntas y respuestas factuales
- 0.90: agresivo, mayor tasa de aciertos pero riesgo de respuestas erróneas
- 0.85: solo para aplicaciones de bajo riesgo (sugerencias, autocompletado)

**Omítela cuando:** cada consulta tiene un contexto único (generación de código), las respuestas deben reflejar los datos más recientes, el espacio de consultas es ilimitado.

### Caché de prompts del proveedor

**Úsala cuando:** el prompt de sistema > 1.024 tokens (OpenAI) o el mínimo del modelo, y el mismo prefijo se envía repetidamente.

| Proveedor | Acción | Ahorro |
|----------|--------|---------|
| Anthropic | Añade `cache_control: {"type": "ephemeral"}` al mensaje de sistema | 90 % en el prefijo cacheado (tras un recargo de escritura del 25 %) |
| OpenAI | Nada (automático) | 50 % en el prefijo cacheado |
| Google | Usa la API Context Caching con TTL explícito | ~75 % en el contexto cacheado |

**Omítela cuando:** el prompt de sistema cambia en cada petición, el prompt está por debajo de la longitud mínima.

## Reglas de enrutamiento de modelos

### Basado en palabras clave (simple, rápido)

```
simple:  <= 5 words OR matches FAQ keywords -> gpt-4o-mini ($0.15/$0.60)
medium:  general queries, summaries        -> claude-sonnet ($3/$15)
complex: "analyze", "compare", "debug"     -> gpt-4o ($2.50/$10)
```

- Implementación: 1 hora
- Exactitud: 70-80 %
- Ahorro: 40-60 % del coste de modelos

### Basado en embeddings (más exacto)

Embebe 50-100 consultas etiquetadas por categoría. Clasifica las consultas nuevas por vecino más cercano.

- Implementación: 4-8 horas
- Exactitud: 85-92 %
- Ahorro: 50-70 % del coste de modelos
- Coste adicional: ~$0.02/1M tokens para los embeddings de clasificación (despreciable)

### Basado en ML (calidad de producción)

Entrena un clasificador pequeño (regresión logística o un BERT pequeño) con pares históricos de consulta/modelo.

- Implementación: 1-2 semanas
- Exactitud: 90-95 %
- Ahorro: 60-75 % del coste de modelos
- Requiere: datos de entrenamiento etiquetados del tráfico de producción

## Configuración de la limitación de tasa

### Parámetros del cubo de tokens por nivel

| Nivel | Tamaño del cubo | Tasa de recarga | RPM máximas | Tope diario |
|------|-------------|-------------|---------|-----------|
| Gratuito | 50K tokens | 500/s | 10 | 50K |
| Pro | 500K tokens | 5K/s | 60 | 500K |
| Empresa | 5M tokens | 50K/s | 300 | 5M |

### Lista de comprobación de implementación

1. Guarda los cubos en Redis (no en memoria) para apps con varias instancias
2. Usa operaciones atómicas (MULTI/EXEC) para evitar condiciones de carrera
3. Devuelve la cabecera `Retry-After` en las respuestas de rechazo
4. Registra las peticiones rechazadas como métrica (>5 % de rechazo = límites demasiado apretados)
5. Implementa degradación gradual: rechaza primero las peticiones al modelo caro, mantén el acceso al modelo barato

## Controles de presupuesto

### Cortacircuitos de tres umbrales

| Umbral | Acción | Reversible |
|-----------|--------|------------|
| 70 % del presupuesto mensual | Registra una advertencia, avisa al equipo por Slack/PagerDuty | Sí (auto) |
| 85 % del presupuesto mensual | Enruta todo el tráfico al modelo más barato | Sí (auto, siguiente ciclo de facturación) |
| 95 % del presupuesto mensual | Sirve solo respuestas cacheadas, rechaza llamadas nuevas al LLM | Sí (reinicio manual o siguiente ciclo) |

### Seguimiento de coste por usuario

Sigue el coste acumulado por usuario. Marca a los usuarios que superen 10x la mediana. Causas frecuentes:
- Usuario avanzado legítimo (sube su nivel)
- Bucle de inyección de prompts (un bot enviando peticiones automáticas)
- Integración ineficiente (el cliente reintenta en cada error)

## Campos de seguimiento de costes

Registra cada llamada a la API con estos campos:

```json
{
  "timestamp": "2026-04-02T10:30:00Z",
  "model": "gpt-4o",
  "input_tokens": 1523,
  "output_tokens": 487,
  "cached_input_tokens": 1024,
  "latency_ms": 1847,
  "cost_usd": 0.006142,
  "user_id": "user_abc123",
  "cache_status": "partial_hit",
  "request_category": "customer_support",
  "complexity_class": "medium",
  "routed_from": "gpt-4o"
}
```

### Métricas clave para el panel

- **Coste por consulta** (P50, P95, P99): por modelo, por funcionalidad, por nivel de usuario
- **Tasa de aciertos de caché**: exacta frente a semántica, tendencia en el tiempo
- **Distribución de modelos**: % de tráfico por modelo, coste por modelo
- **Tasa de consumo del presupuesto**: gasto actual frente al mensual proyectado a este ritmo
- **Tasa de rechazo**: % de peticiones limitadas, por nivel

## Errores frecuentes

| Error | Por qué perjudica | Solución |
|---------|-------------|-----|
| Cachear con temperature > 0 | Salidas no deterministas, la caché obsoleta da mala diversidad | Cachea solo llamadas con temp=0 o acepta que las respuestas cacheadas pierden aleatoriedad |
| Umbral de caché semántica demasiado bajo | Devuelve respuestas erróneas para consultas superficialmente parecidas | Empieza en 0.95, bájalo solo tras medir la tasa de falsos positivos |
| Sin invalidación de caché | Las respuestas quedan obsoletas cuando cambian los datos subyacentes | Fija TTL (1 hora para datos dinámicos, 24 horas para estáticos), invalida al actualizar datos |
| Enrutar todo el tráfico al modelo más barato | Cae la calidad, los usuarios lo notan | Enruta por complejidad, mide la calidad por nivel, fija umbrales mínimos de calidad |
| Sin límites por usuario | Un usuario abusivo quema todo el presupuesto | Implementa siempre cuotas por usuario, aunque sean generosas |
| Ignorar los tokens de salida | La salida cuesta 2-5x más que la entrada por token | Fija max_tokens adecuadamente, usa secuencias de parada, comprime salidas |
| Cachear antes de que el prompt sea estable | La caché se llena de respuestas de prompts antiguos | Activa la caché solo cuando el prompt esté finalizado, vacíala al cambiar el prompt |

## Referencia de precios (abril de 2026)

| Modelo | Entrada ($/1M) | Salida ($/1M) | Entrada cacheada ($/1M) | Ideal para |
|-------|-------------|--------------|--------------------|---------| 
| gpt-4.1-nano | $0.10 | $0.40 | $0.025 | Tareas simples de gran volumen |
| gpt-4o-mini | $0.15 | $0.60 | $0.075 | Enrutamiento simple, clasificación |
| gemini-2.5-flash | $0.15 | $0.60 | $0.0375 | Multimodal económico |
| claude-haiku-3.5 | $0.80 | $4.00 | $0.08 | Tareas rápidas de gama media |
| o4-mini | $1.10 | $4.40 | $0.275 | Razonamiento con presupuesto ajustado |
| gemini-2.5-pro | $1.25 | $10.00 | $0.3125 | Contexto largo, multimodal |
| gpt-4o | $2.50 | $10.00 | $1.25 | Uso general, llamada a funciones |
| claude-sonnet-4 | $3.00 | $15.00 | $0.30 | Equilibrio calidad/coste |
| claude-opus-4 | $15.00 | $75.00 | $1.50 | Máxima calidad, razonamiento complejo |
