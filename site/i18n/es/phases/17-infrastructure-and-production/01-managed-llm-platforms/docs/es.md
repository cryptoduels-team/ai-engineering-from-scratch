# Plataformas LLM gestionadas — Bedrock, Vertex AI, Azure OpenAI

> Tres hiperescaladores, tres estrategias distintas. AWS Bedrock es un marketplace de modelos — Claude, Llama, Titan, Stability y Cohere detrás de una sola API. Azure OpenAI es una alianza exclusiva con OpenAI más Provisioned Throughput Units (PTUs) para capacidad dedicada. Vertex AI es Gemini-first con la mejor propuesta de contexto largo y multimodalidad. En 2026, Artificial Analysis mide Azure OpenAI con una mediana de ~50 ms y Bedrock de ~75 ms en equivalentes de Llama 3.1 405B — las PTUs explican la brecha, porque la capacidad dedicada supera a la compartida bajo demanda. La regla de decisión no es "cuál es la más rápida" sino "qué catálogo de modelos y qué superficie de FinOps encajan con mi producto". Esta lección enseña a elegir con los trade-offs por escrito, no por intuición.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, comparador didáctico de costo y latencia)
**Prerrequisitos:** Fase 11 (Ingeniería de LLM), Fase 13 (Herramientas y protocolos)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Nombrar las tres estrategias de plataforma (marketplace vs. alianza exclusiva vs. Gemini-first) y asociar cada una a un caso de uso de producto.
- Explicar qué aportan las Provisioned Throughput Units (PTUs) en Azure OpenAI y por qué Bedrock bajo demanda suele presentar ~25 ms más de latencia a escala 405B.
- Diagramar la superficie de atribución FinOps de cada plataforma (Application Inference Profiles de Bedrock vs. proyecto de Vertex por equipo vs. ámbitos de Azure + reservas de PTU).
- Redactar por escrito una política de "mínimo de dos proveedores" y explicar por qué el lock-in con un solo proveedor es el error costoso de 2026.

## El problema

Elegiste Claude 3.7 Sonnet para tu producto. Ahora necesitas servirlo. Puedes llamar a la API de Anthropic directamente, llamarla a través de AWS Bedrock o pasar por una gateway. La API directa es lo más sencillo; Bedrock añade BAAs, endpoints de VPC, IAM y atribución en CloudWatch. La gateway añade failover, facturación unificada y límites de tasa entre proveedores.

La pregunta más profunda es el catálogo. Si necesitas Claude, Llama y Gemini en el mismo producto, no puedes comprarlos todos en un solo sitio, salvo que ese sitio sea Bedrock más Vertex más Azure OpenAI a la vez. Los hiperescaladores no son intercambiables — cada uno hizo una apuesta distinta sobre quién posee la capa de modelos.

Esta lección traza las tres apuestas, la brecha de latencia, la brecha de FinOps y el riesgo de lock-in.

## El concepto

### Tres estrategias

**AWS Bedrock** — el marketplace. Claude (Anthropic), Llama (Meta), Titan (primera parte de AWS), Stability (imagen), Cohere (embeddings), Mistral, más subcatálogos de imagen y de embeddings. Una API, una superficie de IAM, una exportación a CloudWatch. La apuesta de Bedrock es que los clientes quieren opcionalidad más de lo que quieren un único modelo.

**Azure OpenAI** — la alianza exclusiva. Obtienes GPT-4 / 4o / 5 / o-series, DALL·E, Whisper y ajuste fino de modelos de OpenAI en centros de datos de Azure. Ningún modelo fuera de OpenAI en el catálogo de "Azure OpenAI Service" — esos van a Azure AI Foundry (producto aparte). La apuesta de Azure es que OpenAI sigue siendo la frontera y que los clientes quieren controles empresariales sobre esa relación concreta.

**Vertex AI** — Gemini primero, todo lo demás después. Gemini 1.5 / 2.0 / 2.5 Flash y Pro, más Model Garden (de terceros). La apuesta de Vertex es el contexto largo multimodal — el contexto de 1M de tokens de Gemini es el diferenciador.

### Brecha de latencia a escala

Artificial Analysis ejecuta benchmarks continuos. En despliegues equivalentes de Llama 3.1 405B, la latencia mediana del primer token en Azure es de unos 50 ms con PTUs; Bedrock en compartido bajo demanda ronda los 75 ms. La brecha no es un fallo de AWS — es una diferencia de modelo de capacidad. Azure vende PTUs (Provisioned Throughput Units), que reservan capacidad de GPU para tu tenant. El equivalente de Bedrock (Provisioned Throughput) existe, pero parte en torno a $21/hora por unidad, y la mayoría de los clientes se queda en compartido bajo demanda.

La capacidad compartida bajo demanda compite con el tráfico de todos los demás clientes. La capacidad dedicada no. Si el SLA de tu producto es TTFT < 100 ms en P99, o compras PTUs en Azure, o compras Bedrock Provisioned Throughput, o aceptas la varianza por defecto.

### Economía de Provisioned Throughput

PTUs de Azure: un bloque reservado de cómputo de inferencia. Hasta ~70% de ahorro frente a bajo demanda para cargas de trabajo predecibles. Costo fijo por hora independientemente del tráfico — pagas la reserva incluso cuando está inactiva. El punto de equilibrio suele estar en torno a 40-60% de utilización sostenida.

Bedrock Provisioned Throughput: $21-$50 por hora según el modelo y la región. Matemática similar — el punto de equilibrio ronda la mitad de la utilización pico. Se requiere compromiso mensual.

La capacidad aprovisionada de Vertex se vende por SKU de Gemini; los precios varían según el modelo y la región y se publicitan menos abiertamente.

### La superficie de FinOps — el verdadero diferenciador

Los **Bedrock Application Inference Profiles** son la atribución más limpia del marketplace. Etiqueta un perfil con `team`, `product`, `feature`; enruta todas las invocaciones de modelos a través de él; CloudWatch desglosa el costo por perfil sin posprocesamiento. Añadido en 2025, sigue siendo lo más granular de forma nativa entre los hiperescaladores.

La atribución de **Vertex** es proyecto-por-equipo más etiquetas en todas partes. Modelas cada equipo como un proyecto de GCP, pones etiquetas en cada recurso y usas BigQuery Billing Export + DataStudio para los agregados. Más trabajo, pero BigQuery te da SQL arbitrario sobre los datos de costo.

**Azure** se apoya en ámbitos de suscripción/grupo de recursos más etiquetas, con las reservas de PTU como objeto de costo de primera clase. Las etiquetas se heredan de los grupos de recursos, no de las solicitudes, así que la atribución por solicitud exige métricas personalizadas de Application Insights o una gateway que estampe encabezados.

El patrón: Bedrock es lo más limpio de forma nativa, Vertex es el más flexible vía BigQuery, Azure es el más opaco a menos que instrumentes.

### El lock-in es el riesgo de 2026

Comprometerse con un solo hiperescalador era razonable cuando un modelo dominaba. En 2026 la frontera avanza mes a mes — Claude 3.7 un trimestre, Gemini 2.5 el siguiente, GPT-5 el trimestre posterior. Atarte a una plataforma te deja fuera de dos tercios de la frontera.

El patrón que adoptan los equipos que funcionan: mínimo de dos proveedores para cualquier llamada a LLM crítica para el producto. Bedrock más Azure OpenAI es el par habitual — Claude de uno, GPT del otro, failover entre ellos, la misma gateway. El incremento de costo es despreciable porque la gateway enruta al óptimo; el incremento de disponibilidad durante caídas (como el incidente de Azure OpenAI de enero de 2025, la caída de AWS en us-east-1) es decisivo.

### Residencia de datos, BAAs y sectores regulados

Bedrock: BAAs en la mayoría de las regiones; endpoints de VPC; salvaguardas. El valor por defecto típico en fintech.
Azure OpenAI: HIPAA, SOC 2, ISO 27001; residencia de datos en la UE; el valor por defecto para entornos regulados de empresa.
Vertex: HIPAA, GDPR, residencia de datos por región; el stack de cumplimiento de Google Cloud.

Los tres marcan la casilla básica. Las diferencias están en las políticas de retención de datos, en cómo se gestionan los logs y en si el monitoreo de abusos lee tu tráfico (opt-in por defecto en la mayoría; opt-out disponible para empresas).

### Cifras que conviene recordar

- TTFT mediano de Azure OpenAI en equivalentes de Llama 3.1 405B: ~50 ms (con PTUs).
- TTFT mediano de Bedrock bajo demanda: ~75 ms.
- Bedrock Provisioned Throughput: $21-$50/hora por unidad.
- Punto de equilibrio de la PTU de Azure: ~40-60% de utilización sostenida.
- Ahorro de PTU frente a bajo demanda con alta utilización: hasta 70%.

```figure
i4-platform-lanes
```

## Úsalo

`code/main.py` compara las tres plataformas sobre una carga de trabajo sintética — modela la economía bajo demanda vs. PTUs, la varianza del TTFT y la fidelidad de la atribución de costos. Ejecútalo para ver dónde compensan las PTUs y dónde la amplitud de modelos del marketplace pesa más que una brecha de TTFT.

## Lánzalo

Esta lección produce `outputs/skill-managed-platform-picker.md`. Dado un perfil de carga de trabajo (modelos necesarios, SLA de TTFT, volumen diario, requisitos de cumplimiento), recomienda una plataforma principal, un fallback y un plan de instrumentación FinOps.

## Ejercicios

1. Ejecuta `code/main.py`. ¿A partir de qué utilización sostenida la PTU de Azure gana a bajo demanda para un modelo de clase 70B? Calcula el punto de equilibrio y compáralo con la banda publicitada de 40-60%.
2. Tu producto necesita Claude 3.7 Sonnet y GPT-4o. Diseña un despliegue de dos proveedores — cuál va a qué hiperescalador, qué gateway se sitúa delante y cuál es la política de failover.
3. Un cliente sanitario regulado exige BAAs, residencia de datos en US-East y TTFT P99 por debajo de 100 ms. Elige una plataforma y justifícala con tres características concretas.
4. Descubres que tu factura de Bedrock se ha multiplicado por 4 este mes sin cambio en el tráfico. Sin Application Inference Profiles, ¿cómo hallarías al culpable? Con perfiles, ¿cuánto se tarda?
5. Lee las páginas de precios de la API de Anthropic y de Bedrock. Para una carga de trabajo de Claude de 100M de tokens/mes, ¿qué es más barato — la API de Anthropic directa, Bedrock bajo demanda o Bedrock Provisioned Throughput?

## Términos clave

| Término | Lo que se dice | Lo que significa en realidad |
|------|----------------|------------------------|
| Bedrock | "el servicio de LLM de AWS" | Marketplace de modelos con Claude, Llama, Titan, Mistral y Cohere |
| Azure OpenAI | "el ChatGPT de Azure" | Modelos de OpenAI en exclusiva en centros de datos de Azure, con controles empresariales |
| Vertex AI | "el LLM de Google" | Plataforma Gemini-first con Model Garden para modelos de terceros |
| PTU | "capacidad dedicada" | Provisioned Throughput Unit — GPUs de inferencia reservadas, con precio por hora |
| Application Inference Profile | "el etiquetado de Bedrock" | Perfil de costo/uso por producto con etiquetas, nativo de CloudWatch |
| Model Garden | "el catálogo de Vertex" | Sección de modelos de terceros de Vertex AI, separada de Gemini |
| Mínimo de dos proveedores | "redundancia de LLM" | Política de ejecutar cada ruta crítica de LLM en ≥2 hiperescaladores |
| BAA | "el papeleo de HIPAA" | Business Associate Agreement; obligatorio para PHI; lo ofrecen los tres |
| Monitoreo de abusos | "el vigilante de logs" | Escaneo de seguridad del proveedor sobre prompts/salidas; opt-out en empresas |

## Lecturas adicionales

- [Precios de AWS Bedrock](https://aws.amazon.com/bedrock/pricing/) — tarifario oficial y precios de Provisioned Throughput.
- [Precios de Azure OpenAI Service](https://azure.microsoft.com/en-us/pricing/details/azure-openai/) — economía de las PTU y tarifarios.
- [Precios de Vertex AI Generative AI](https://cloud.google.com/vertex-ai/generative-ai/pricing) — niveles de Gemini y recargos del Model Garden.
- [LLM Leaderboard de Artificial Analysis](https://artificialanalysis.ai/) — benchmarks continuos de latencia y rendimiento entre proveedores.
- [The AI Journal — Guía CTO de AWS Bedrock vs Azure OpenAI 2026](https://theaijournal.co/2026/03/aws-bedrock-vs-azure-openai/) — marco de decisión empresarial.
- [Finout — Bedrock vs Vertex vs Azure FinOps](https://www.finout.io/blog/bedrock-vs.-vertex-vs.-azure-cognitive-a-finops-comparison-for-ai-spend) — la mecánica de la atribución, lado a lado.