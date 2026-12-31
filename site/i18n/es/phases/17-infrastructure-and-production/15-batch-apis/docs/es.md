# APIs de batch — el descuento del 50% como estándar de la industria

> Cada proveedor importante ofrece una API de batch asíncrona con un descuento del 50% y un plazo de ~24 horas. OpenAI, Anthropic, Google y la mayoría de las plataformas de inferencia (Fireworks batch tier, Together batch) implementan el mismo patrón. Apila batch con prompt caching y los pipelines nocturnos bajan a ~10% del coste síncrono sin caché. La regla es brutalmente simple: si tolera horas de latencia, su sitio es batch. Pipelines de generación de contenido, clasificación de documentos, extracción de datos, generación de informes, etiquetado masivo, etiquetado de catálogos — cualquier cosa que tolere una latencia de 24 horas es dinero sobre la mesa hasta que pasa a batch. El patrón de producción de 2026 es hacer el triaje de cada carga de trabajo de LLM nueva en tres carriles: interactiva (síncrona con caché), semi-interactiva (cola asíncrona con fallback), batch (nocturna, con entrada cacheada apilada). Las cargas que se hacen pasar por interactivas pero toleran minutos de latencia desperdician la mayor parte.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib, simulador de juguete de costes batch vs. sync)
**Prerrequisitos:** Fase 17 · 14 (Prompt & Semantic Caching)
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Nombrar las tres APIs de batch de proveedores (OpenAI, Anthropic, Google) y las garantías comunes de 50% de descuento + plazo de 24h.
- Calcular el coste de apilar batch + entrada cacheada en una carga de clasificación nocturna y compararlo con la línea base síncrona sin caché.
- Hacer el triaje de una carga de trabajo en interactiva / semi-interactiva / batch y justificar el carril.
- Nombrar las dos trampas: interactividad parcial (el usuario espera algo en menos de 24h) y deriva del esquema de salida (el formato de archivo de batch difiere según el proveedor).

## El problema

Tu equipo pone en producción un pipeline nocturno de generación de informes. 50.000 documentos, resumir cada uno, agrupar los resúmenes, redactar un brief ejecutivo. Ejecutándose de forma síncrona tarda 4 horas a $2.000 por noche. Oyes hablar de las APIs de batch.

El batch te da un 50% de descuento. También activas prompt caching sobre el system prompt (compartido entre las 50k llamadas). Apilando ambos, la factura baja a $180 por noche — ~9% de la línea base. El mismo pipeline, tres cambios de configuración.

Batch es la palanca más barata del toolkit de costes de LLM y nadie la acciona. La razón es mayormente organizativa: los equipos piensan en "tiempo real" cuando el SLA en realidad es "para la mañana". Esta lección trata de no dejar el 90% de la factura sobre la mesa.

## El concepto

### Las tres APIs de batch

**OpenAI Batch API**: subida de archivo JSONL con una lista de peticiones. Plazo prometido de 24 horas (normalmente ~2-8 horas en la práctica). 50% de descuento en tokens de entrada y salida. Endpoint `/v1/batches`. Las entradas elegibles para caché también obtienen el precio de entrada cacheada además del descuento.

**Anthropic Message Batches**: subida en JSONL. Plazo de 24 horas. 50% de descuento. Soporta `cache_control` — las escrituras de caché son explícitas, las lecturas suceden automáticamente dentro del batch.

**Google Vertex AI Batch Prediction**: entrada desde BigQuery o GCS. Descuento similar del 50% para Gemini. Se integra con los pipelines de Vertex.

### Semántica: asíncrono, no lento

Batch significa "te prometo devolver el resultado dentro de 24 horas" — no "esto tardará 24 horas". El P50 típico es de 2-6 horas. El proveedor programa tu batch durante ventanas fuera de pico, cuando el inventario de GPU está infrautilizado.

### Apilar con caché

Una sumarización de 50k documentos con el mismo system prompt de 4K tokens:

- Síncrono sin caché: 50000 × ($input × 4000 + $output × 200) a tarifas completas.
- Síncrono con caché: el system prompt se cachea tras la primera escritura; los 49999 restantes obtienen entrada 10 veces más barata.
- Batch con caché: todo lo anterior más 50% de descuento tanto en lectura como en escritura.

El stack: batch + caché = ~10% de la factura síncrona sin caché. Cualquier carga que se ejecute de noche y tenga un system prompt compartido debería usar esto.

### Triaje de cargas de trabajo

**Interactiva** — el usuario espera la respuesta. El TTFT importa. Llamada síncrona con prompt caching. No admite batch.

**Semi-interactiva** — el usuario envía una tarea y consulta el resultado a los minutos. Cola asíncrona con fallback a síncrono si batch no está disponible. Piensa en indexación RAG de volumen moderado.

**Batch** — el usuario espera resultados "para la mañana" o "para el final del día". Pipelines de contenido, clasificación a escala, análisis offline. Siempre batch, siempre apilar caché.

Error común: clasificar todo como interactivo porque el pipeline está en producción. Producción no es una especificación de latencia — el SLA sí lo es.

### La trampa de la interactividad parcial

Algunas funcionalidades parecen interactivas pero toleran 5-10 minutos. Ejemplo: un informe nocturno de salud del cliente con botón de "actualizar". El usuario pulsa actualizar; esperar 10 minutos está bien. El equipo lo lanza como síncrono. 50 actualizaciones concurrentes cuestan 10 veces lo que costaría un flujo por batch entregado por email.

La pregunta a hacer: "¿Qué significa 24 horas para este usuario?" Si la respuesta es "que no lo notaría", muévelo a batch.

### La trampa del esquema de salida

Los formatos de archivo de batch difieren según el proveedor:

- OpenAI: JSONL, una petición por línea.
- Anthropic: JSONL, un mensaje por línea; formato de respuesta incrustado.
- Vertex: tabla de BigQuery o prefijo de GCS con TFRecord.

Escribir "un solo cliente de batch" para varios proveedores implica código de adaptador por proveedor. Los gateways que anuncian batch multi-proveedor (Portkey, LiteLLM en algunos tiers) siguen siendo un envoltorio ligero sobre el formato crudo.

### Números que deberías recordar

- Descuento de batch entre proveedores: 50% fijo en entrada + salida.
- SLA de plazo de entrega: 24 horas garantizadas, 2-6 horas es el P50 típico.
- Batch apilado + entrada cacheada: ~10% del coste síncrono sin caché.
- Regla de triaje: si se acepta una latencia de 24h, siempre batch.

```figure
batch-lane-triage
```

## Úsalo

`code/main.py` calcula los costes en los modos síncrono, síncrono+caché, batch y batch+caché para una carga de 50k documentos. Reporta el ahorro en $ y en porcentaje.

## Ponlo en producción

Esta lección produce `outputs/skill-batch-triager.md`. Dadas las características de la carga, hace el triaje en interactivo/semi/batch y estima el ahorro.

## Ejercicios

1. Ejecuta `code/main.py`. Para un pipeline de 100k documentos con system prompt de 3K tokens y salida de 500 tokens, calcula el ahorro del stack completo (batch + caché) frente a la línea base síncrona.
2. Elige tres funcionalidades de un producto real que conozcas. Haz el triaje de cada una en interactivo/semi/batch.
3. Un usuario se queja de que su informe tardó 3 horas. ¿Fue un triaje erróneo hacia batch o un interactivo legítimo? Escribe el criterio de decisión.
4. Tu SLA de devolución de la API de batch es de 24h pero el P99 es de 20 horas. ¿Cómo se lo comunicas al usuario — cuál es el comportamiento del sistema aguas abajo en el caso límite?
5. Calcula el punto de equilibrio: ¿a qué longitud de prefijo compartido batch + caché se vuelve más barato que ejecutar de noche en tu propia GPU reservada?

## Términos clave

| Término | Lo que la gente dice | Lo que significa realmente |
|------|------------------------|------------------------|
| Batch API | "descuento asíncrono" | 50% de descuento con plazo de 24h |
| JSONL | "formato de batch" | Una petición JSON por línea; estándar de OpenAI/Anthropic |
| Message Batches | "batch de Anthropic" | Nombre del producto de API de batch de Anthropic |
| Batch prediction | "batch de Vertex" | Producto de API de batch de Vertex AI |
| SLA de entrega | "promesa de 24h" | Garantía, no lo típico; lo típico es 2-6h |
| Triaje de cargas | "decisión de interactividad" | Decisión de enrutamiento interactiva / semi / batch |
| Esquema de salida | "formato de respuesta" | Estructura JSONL por proveedor; no portable |
| Descuento apilado | "batch + caché" | ~10% de la factura síncrona sin caché cuando ambos aplican |

## Lecturas adicionales

- [OpenAI Batch API](https://platform.openai.com/docs/guides/batch) — formato JSONL y semántica de `/v1/batches`.
- [Anthropic Message Batches](https://docs.anthropic.com/en/docs/build-with-claude/batch-processing) — formato de batch e interacción con `cache_control`.
- [Vertex AI Batch Prediction](https://cloud.google.com/vertex-ai/generative-ai/docs/multimodal/batch-prediction-gemini) — semántica de batch de Gemini.
- [Finout — OpenAI vs Anthropic API Pricing 2026](https://www.finout.io/blog/openai-vs-anthropic-api-pricing-comparison)
- [Zen Van Riel — LLM API Cost Comparison 2026](https://zenvanriel.com/ai-engineer-blog/llm-api-cost-comparison-2026/)