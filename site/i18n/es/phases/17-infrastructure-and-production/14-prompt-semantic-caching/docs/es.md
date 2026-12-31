# Economía del prompt caching y de la caché semántica

> **Instantánea de precios con fecha 2026-04.** Las afirmaciones numéricas siguientes reflejan las hojas de tarifas de los proveedores capturadas en el momento de la publicación de esta lección; verifícalas contra la documentación enlazada antes de citarlas aguas abajo.

> La caché opera en dos capas. El prompt/prefix caching L2 (a nivel del proveedor) reutiliza la KV de atención para prefijos repetidos — la documentación de prompt caching de Anthropic anuncia hasta un 90% de reducción de coste y un 85% de reducción de latencia en prompts largos; para Claude 3.5 Sonnet, las lecturas de caché son $0.30/M vs $3.00/M en fresco, con un TTL de 5 minutos y un recargo de escritura de 2x para la opción de TTL de 1 hora (docs.anthropic.com, 2026-04). El prompt caching de OpenAI se aplica automáticamente a prompts de ≥1024 tokens y cobra la entrada cacheada con aproximadamente un 90% de descuento frente a la fresca (platform.openai.com, 2026-04); la tarifa cacheada exacta por modelo depende de la hoja de tarifas vigente. El semantic caching L1 (a nivel de aplicación) omite por completo el LLM cuando hay aciertos por similitud de embeddings. El «95% de exactitud» que citan los proveedores se refiere a la corrección de la coincidencia, no a la tasa de aciertos — las tasas de aciertos en producción reportadas van del 10% (chat abierto) hasta el 70% (FAQ estructurado), con agentes de voz sobre un conjunto fijo de prompts reportados entre 50-80%; ninguno de los proveedores publica una línea base oficial, así que trata estos datos como telemetría de la comunidad y no como garantías. Los peligros en producción: la paralelización mata la caché (N peticiones en paralelo emitidas antes de la primera escritura en caché pueden multiplicar el gasto varias veces) y el contenido dinámico dentro del prefijo impide por completo los aciertos de caché. ProjectDiscovery reportó pasar de un 7% a un 74% de tasa de aciertos (2025-11) al mover el texto dinámico fuera del prefijo cacheable.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib, simulador de juguete de caché de dos capas)
**Prerrequisitos:** Fase 17 · 04 (Serving Engine Internals), Fase 17 · 06 (SGLang RadixAttention)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Distinguir el prompt/prefix caching L2 (reutilización de KV en el proveedor) del semantic caching L1 (se salta el LLM ante prompts similares).
- Explicar el marcado explícito de Anthropic con `cache_control` y las dos opciones de TTL (5 minutos vs 1 hora) con sus multiplicadores de precio.
- Calcular el ahorro mensual esperado dada la tasa de aciertos, la mezcla de prompts/respuestas y los precios por token.
- Nombrar el antipatrón de paralelización que infla las facturas por 5-10x y el antipatrón de contenido dinámico que colapsa la tasa de aciertos.

## El problema

Añades prompt caching a tu servicio RAG. La factura se queda igual. Mides la tasa de aciertos; es del 7%. Tus prompts parecen estáticos pero no lo son — el system prompt incluye la fecha actual formateada al minuto, un ID de petición y un reordenamiento aleatorio de ejemplos por diversidad. Cada petición escribe una nueva entrada en caché y lee cero.

Aparte, tu agente lanza diez llamadas a herramientas en paralelo por pregunta del usuario. Las diez llegan al proveedor antes de que se complete la primera escritura en caché. Diez escrituras, cero lecturas. Tu factura es 5-10x lo que «con caché» se suponía que costaría.

La caché es un protocolo, no una flag. Dos capas, dos modos de fallo distintos.

## El concepto

### L2 — prompt/prefix caching del proveedor

El proveedor almacena la KV de atención de un prefijo cacheable y la reutiliza en la siguiente petición que coincida con ese prefijo. Pagas un coste de escritura una vez; las lecturas son casi gratis.

**Anthropic (serie Claude 3.5 / 3.7 / 4)**: marcador explícito `cache_control` en la petición. Tú etiquetas qué bloques son cacheables. TTL: 5 minutos (la escritura cuesta 1.25x la base) o 1 hora (la escritura cuesta 2x la base). Lecturas de caché: $0.30/M on Claude 3.5 Sonnet vs $3.00/M en fresco — 10x más baratas (docs.anthropic.com, a fecha de 2026-04). Las tarifas difieren por modelo (Opus/Haiku publicadas por separado); verifica siempre la página de precios vigente.

**OpenAI**: caché automática para prompts de ≥1024 tokens (platform.openai.com, 2026-04). Sin flag explícita. La entrada cacheada sale aproximadamente 10x más barata que la fresca en las hojas de tarifas actuales de gpt-4o/gpt-5. Ni la documentación ni las notas de versión publican una línea base oficial de tasa de aciertos; los reportes de la comunidad se agrupan en torno al 30–60% con un diseño cuidadoso de prompts. Monitorea `usage.cached_tokens` para medir la tuya.

**Google (Gemini)**: context caching vía API explícita; un contexto de 1M de tokens hace que la caché compense aún más.

**Autoalojado (vLLM, SGLang)**: la Fase 17 · 06 cubre RadixAttention — el mismo patrón con tu propio cómputo.

### L1 — semantic caching a nivel de aplicación

Antes de llamar al LLM, haz un hash del prompt, calcúlale su embedding y busca una petición cacheada similar (similitud coseno por encima de un umbral, típicamente 0.95+). Si hay acierto, devuelve la respuesta cacheada. Si hay fallo, llama al LLM y cachea el resultado.

Código abierto: Redis Vector Similarity, GPTCache, Qdrant. Comercial: Portkey Cache, Helicone Cache.

Las afirmaciones de exactitud de los proveedores se refieren a con qué frecuencia la respuesta cacheada devuelta era semánticamente apropiada — no a con qué frecuencia aciertas. Tasas de aciertos en producción:

- Chat abierto: 10-15%.
- FAQ estructurado / soporte: 40-70%.
- Preguntas de código: 20-30% (las variantes pequeñas matan los aciertos).
- Agentes de voz que repiten prompts: 50-80% (conjunto fijo con normalización de voz).

### El antipatrón de paralelización

Tu agente hace 10 llamadas a herramientas en paralelo. Las 10 llevan el mismo system prompt de 4K tokens. Las escrituras de caché de Anthropic son por petición; la primera escritura se completa unos 300 ms después de que el proveedor ve el prompt. Las peticiones 2-10 llegan en la misma ventana de milisegundos y cada una ve un fallo de caché. Pagas 10 recargos de escritura, 0 descuentos de lectura.

Solución: batch con secuencial-primero — lanza la petición 1 sola, y dispara la 2-10 una vez que la caché de la 1 se haya poblado. Añade 300 ms a la primera llamada a herramienta; evita la inflación de factura de 5-10x.

### El antipatrón de contenido dinámico

Tu system prompt se ve así:

```
You are a helpful assistant. The current time is 14:32:17.
User ID: abc123. Today is Tuesday...
```

Cada petición es única. Cada petición escribe. Cero aciertos.

Solución: mueve al prefijo cacheable todo lo verdaderamente estático; añade el contenido dinámico después de la frontera de caché:

```
[cacheable]
You are a helpful assistant. [rules, examples, instructions]
[/cacheable]
[dynamic, not cached]
Current time: 14:32:17. User: abc123.
```

ProjectDiscovery pasó de un 7% a un 74% de tasa de aciertos de caché de esta manera y publicó la anatomía del cambio.

### Combina batch + caché para cargas de trabajo nocturnas

Las APIs de batch (Fase 17 · 15) dan un 50% de descuento con un plazo de 24 horas. La entrada cacheada encima te da ~10x adicional sobre eso. Las cargas nocturnas de clasificación, etiquetado y generación de informes pueden bajar a ~10% del coste síncrono sin caché al apilar ambas.

### Números que deberías recordar

Los puntos de precio se capturaron en 2026-04 de la documentación enlazada de los proveedores y se desfasan cada pocos meses — vuelve a comprobarlos antes de fiarte de ellos.

- Lectura en caché de Anthropic: $0.30/M en Claude 3.5 Sonnet, aproximadamente 10x más barata que la entrada fresca (docs.anthropic.com).
- Recargo de escritura de caché de Anthropic: 1.25x (TTL de 5 minutos) o 2x (TTL de 1 hora).
- Auto-caché de OpenAI: aplica a prompts de ≥1024 tokens; la entrada cacheada se cobra a aproximadamente el 10% de la entrada fresca en las hojas de tarifas actuales (platform.openai.com).
- Tasa de aciertos de la caché semántica (reportada por la comunidad): ~10% en chat abierto; hasta ~70% en FAQ estructurado; 50-80% para agentes de voz sobre un conjunto fijo de prompts. No es una línea base documentada por los proveedores.
- ProjectDiscovery: 7% → 74% de tasa de aciertos al mover lo dinámico fuera del prefijo (blog del proyecto, 2025-11).
- Antipatrón de paralelización: reportes típicos de inflación de factura de 5–10x cuando N peticiones en paralelo no alcanzan la primera escritura en caché.

```figure
semantic-cache-hit
```

## Utilízalo

`code/main.py` simula la caché L1 + L2 sobre cargas de trabajo mixtas. Reporta tasas de aciertos y factura, y muestra la penalización por paralelización.

## Ponlo en producción

Esta lección produce `outputs/skill-cache-auditor.md`. Dada una plantilla de prompt y el tráfico, audita la cacheabilidad y recomienda una reestructuración.

## Ejercicios

1. Ejecuta `code/main.py`. Alterna la flag de paralelización. ¿Cuánto cambia la factura?
2. Tu system prompt tiene una fecha. Sácala. Muestra el cálculo de tasa de aciertos antes/después.
3. Calcula el punto de equilibrio del TTL de 1 hora (escritura 2x) frente al TTL de 5 minutos (escritura 1.25x) dada tu tasa de llegada de peticiones.
4. Una caché semántica con umbral 0.95 tiene un 20% de aciertos. Con 0.85 llega al 50% pero ves respuestas cacheadas incorrectas. Elige el umbral correcto y justifícalo.
5. Haces batch de 10 sub-consultas en paralelo por pregunta del usuario. Reescríbelo de forma amigable con la caché sin añadir latencia de extremo a extremo.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|------------------------|
| Caché de prompts L2 | "prefix cache" | El proveedor almacena la KV del prefijo repetido |
| `cache_control` | "Anthropic cache marker" | Atributo explícito que marca los bloques cacheables |
| Recargo de escritura de caché | "write tax" | Coste extra de la primera escritura en caché tras un fallo (1.25x o 2x) |
| Caché semántica L1 | "embedding cache" | Hash y embedding a nivel de aplicación antes de llamar al LLM |
| GPTCache | "LLM caching lib" | Biblioteca OSS popular de caché L1 |
| Tasa de aciertos de caché | "hits / total" | Fracción de peticiones servidas desde la caché |
| Antipatrón de paralelización | "the N-write trap" | N peticiones en paralelo provocan N fallos de caché |
| Trampa del contenido dinámico | "the time-in-prompt trap" | Los bytes dinámicos en el prefijo matan la tasa de aciertos |
| RadixAttention | "intra-replica cache" | Implementación de caché de prefijos de SGLang |

## Lecturas adicionales

- [Anthropic Prompt Caching](https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching) — semántica y TTLs oficiales de `cache_control`.
- [OpenAI Prompt Caching](https://platform.openai.com/docs/guides/prompt-caching) — comportamiento de la caché automática y requisitos de elegibilidad.
- [TianPan — Semantic Caching for LLMs Production](https://tianpan.co/blog/2026-04-10-semantic-caching-llm-production)
- [ProjectDiscovery — Cut LLM Costs 59% With Prompt Caching](https://projectdiscovery.io/blog/how-we-cut-llm-cost-with-prompt-caching)
- [DigitalOcean / Anthropic — Prompt Caching](https://www.digitalocean.com/blog/prompt-caching-with-digital-ocean)