---
id: batched-inference-api-budget
title: Design a chat API for ten thousand daily users
card: system-design
kind: design
level: 3
roles: [applied-ai-engineer, inference-engineer, agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design]
tags: [llm-api, gateway, semantic-cache, observability, capacity]
minutes: 25
lessons: [phases/11-llm-engineering/13-production-app, phases/10-llms-from-scratch/13-building-complete-llm-pipeline]
manuals: []
practice: []
cheatsheet: [production-llm-app, llm-cost-caching]
related: [system-design/llm-cost-projection, system-design/streaming-and-fallback, system-design/demo-to-product-signals]
updated: 2026-11-03
---

Diseña el servicio detrás de un producto de chat con 10,000 usuarios activos diarios que envían unas 5 consultas cada uno, con aproximadamente 1,500 tokens de entrada y 400 tokens de salida por consulta. Los usuarios deben ver empezar una respuesta rápido, la cola debe acotarse, y el producto tiene un objetivo de costo unitario. Traza la ruta de la solicitud, los componentes, los presupuestos a los que sujetas a cada uno, y cómo lo escalarías.

## Respuesta corta

La solicitud entra por un gateway que autentica y aplica rate limits por usuario, pasa guardrails de entrada, se compara contra un semantic cache, y en un miss va al modelo con streaming, luego por guardrails de salida, un eval logger y un cost tracker. Los presupuestos son una mediana bajo 2s, un p99 bajo 10s, una tasa de hit de caché arriba del 30%, una tasa de bloqueo de guardrails bajo 5%, y un costo por solicitud bajo $0.01. Con 50,000 consultas al día esto corre en unos pocos servidores async detrás de un balanceador de carga; los servidores son I/O bound, así que un solo proceso async sostiene cien o más solicitudes concurrentes y escalar significa más servidores, no más cores.

## Respuesta completa

### La ruta

Gateway para autenticación, rate limits de 10-50 solicitudes por minuto por usuario y CORS; guardrails de entrada para patrones de inyección y datos personales; un prompt router que elige la plantilla y versión; un semantic cache llaveado por el embedding de la consulta con un umbral de similitud y un time to live; la llamada al modelo con streaming y una cadena de fallback; guardrails de salida; un eval logger; un cost tracker; una respuesta server-sent events. Siete componentes, cada uno una pieza conocida; la ingeniería es el cableado y los presupuestos.

### Presupuestos

| Métrica | Objetivo | Por qué |
|---|---|---|
| Latencia mediana | Bajo 2s | La experiencia típica |
| Latencia p99 | Bajo 10s | La cola impulsa el churn |
| Tasa de hit de caché | Arriba del 30% | Ahorro directo de costo |
| Tasa de bloqueo de guardrails | Bajo 5% | Más alto significa falsos positivos |
| Costo por solicitud | Bajo $0.01 | Economía unitaria |

El streaming pone el primer token dentro del presupuesto de la mediana incluso cuando la respuesta completa toma segundos. Los límites máximos de tokens en entrada y salida acotan tanto el costo como la cola. Toda llamada externa tiene un tiempo de espera.

### Carga y capacidad

El tráfico es de 50,000 consultas al día, y con la tasa de hit de caché medida unas 32,500 llegan al modelo. El pico importa más que el promedio; dimensiona para el minuto más ocupado. Los servidores esperan I/O de red, así que un proceso async sirve 100+ solicitudes concurrentes y una máquina con cuatro workers sirve 400+. La tabla de escalado de la lección sitúa este nivel en unos pocos servidores async con un cache y una cola, por unos $500 al mes de infraestructura, con la factura del modelo encima. El connection pooling al provider evita un nuevo handshake TLS por solicitud, que cuesta 100-200ms. El trabajo que no es interactivo, como resumir, va a una cola con workers y un job id que el cliente sondea.

### Observabilidad

Cada solicitud escribe una línea de log estructurado con el id de solicitud, el usuario, la plantilla y versión, el modelo, los conteos de tokens de entrada y salida, la latencia, el resultado del cache, los resultados de los guardrails y el costo. Los traces a través de los componentes muestran a dónde fue el tiempo. Los cinco números de la tabla se sientan en un dashboard.

### Si el modelo es self-hosted

La etapa de serving de la lección del pipeline agrega continuous batching, speculative decoding, y eviction del KV cache, con pesos cuantizados para serving y el eval gate re-ejecutado sobre el modelo cuantizado. El mismo gateway, cache y guardrails se sientan delante de él.

### Antes del lanzamiento

La lista de verificación de despliegue tiene quince puntos; los que la gente salta son los rate limits por usuario, los límites máximos de tokens, un punto de acceso de salud que reporta el estado de las dependencias, timeouts en toda llamada externa, y una prueba de carga con 100 usuarios concurrentes.

## Seguimientos

- **Nivel 3:** Un usuario pega un documento mucho más largo que la ventana de contexto. ¿Dónde se atrapa? Esperado: en el límite máximo de tokens de entrada antes de la llamada al modelo, con un error claro, no en el proveedor.
- **Nivel 3:** ¿Por qué importa el costo por usuario cuando el costo por solicitud ya está bajo objetivo? Esperado: unos pocos usuarios pesados dominan la factura; el tracking por usuario y un tope diario los mueven a un modelo más barato o los detienen.
- **Nivel 4:** El proveedor sufre una caída regional durante el pico diario. Recorre la ruta de la solicitud. Esperado: backoff y reintentos en el primario, caída por la cadena a un segundo modelo, luego respuestas almacenadas en caché para consultas repetidas, luego un mensaje de no disponible; el cost tracker muestra el precio del fallback y el dashboard muestra el paso que respondió.
- **Nivel 4:** ¿Cómo demuestras que el servicio cumple sus presupuestos antes del primer usuario? Esperado: una prueba de carga con 100 usuarios concurrentes contra el stack de staging con las métricas del dashboard como criterios de paso, más una ejecución shadow de los prompts sobre tráfico registrado.

## Respuestas equivocadas

- "Escala primero los servidores del modelo." El servicio es I/O bound con este tráfico; el gateway, el cache y los servidores async son el diseño, y el modelo es una dependencia.
- "Sáltate el cache; el modelo es el producto." Un tercio del tráfico se repite, y el cache es el ahorro individual más grande en la factura.
- "El p99 es problema del vendor." Timeouts, tokens máximos, streaming y la cadena de fallback son lo que acota la cola de tu lado.

## Enseñado en

La [lección de aplicación LLM en producción](../../../phases/11-llm-engineering/13-production-app/) da la arquitectura, los presupuestos, la tabla de escalado y el checklist, y la [lección del pipeline LLM completo](../../../phases/10-llms-from-scratch/13-building-complete-llm-pipeline/) describe la etapa de serving detrás de un modelo self-hosted.