# Caché de prompts y caché de contexto

> Tu prompt de sistema tiene 4.000 tokens. Tu contexto RAG tiene 20.000 tokens. Envías ambos con cada petición. Y pagas por ambos — cada vez. La caché de prompts permite al proveedor mantener ese prefijo caliente de su lado y facturarte el 10% de la tarifa normal en cada reutilización. Bien usada, recorta el coste de inferencia en un 50–90% y la latencia del primer token en un 40–85%.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 11 · 01 (Ingeniería de prompts), Fase 11 · 05 (Ingeniería de contexto), Fase 11 · 11 (Caché y coste)
**Tiempo:** ~60 minutos

## El problema

Un agente de código envía el mismo prompt de sistema de 15.000 tokens a Claude en cada turno de una conversación. Veinte turnos a 3 USD/M de tokens de entrada son 0,90 USD solo en coste de entrada — antes de cualquier mensaje real del usuario. Multiplica por 10.000 conversaciones diarias y la factura llega a $9.000/día por un texto que nunca cambia.

No puedes reducir el prompt sin perjudicar la calidad. No puedes dejar de enviarlo — el modelo lo necesita en cada turno. La única jugada es dejar de pagar precio completo por un prefijo que el proveedor ya ha visto.

Esa jugada es la caché de prompts. Anthropic la lanzó en agosto de 2024 (con una variante de TTL extendido de 1 hora en 2025), OpenAI la automatizó más tarde ese mismo año, Google lanzó la caché de contexto explícita junto con Gemini 1.5, y los tres la ofrecen ahora como una función de primera clase en sus modelos frontera.

## El concepto

![Caché de prompts: una escritura y lecturas de menor costo](../assets/prompt-caching.svg)

**La mecánica.** Cuando el prefijo de una petición coincide con el de una petición reciente, el proveedor sirve el KV-cache de la ejecución anterior en lugar de volver a codificar los tokens. Pagas una pequeña prima de escritura la primera vez y un gran descuento de lectura todas las veces siguientes.

**Tres variantes de proveedor en 2026.**

| Proveedor | Estilo de API | Descuento por acierto | Prima de escritura | TTL por defecto | Mínimo cacheable |
|---------|-----------|--------------|---------------|-------------|---------------|
| Anthropic | Marcadores explícitos `cache_control` en bloques de contenido | 90% de descuento en entrada | Recargo del 25% | 5 min (ampliable a 1 hora) | 1.024 tokens (Sonnet/Opus), 2.048 (Haiku) |
| OpenAI | Detección automática de prefijos | 50% de descuento en entrada | ninguna | Hasta 1 hora (mejor esfuerzo) | 1.024 tokens |
| Google (Gemini) | API explícita `CachedContent` | Facturación por almacenamiento; lectura a ~25% de lo normal | Tarifa de almacenamiento por token·hora | Definido por el usuario (1 hora por defecto) | 4.096 tokens (Flash), 32.768 (Pro) |

**La invariante.** Los tres solo almacenan prefijos en caché. Si un solo token difiere entre peticiones, todo lo que sigue al primer token distinto es un fallo. Pon las partes *estables* arriba, las *variables* abajo.

### La estructura compatible con la caché

```
[system prompt]          <-- cache this
[tool definitions]       <-- cache this
[few-shot examples]      <-- cache this
[retrieved documents]    <-- cache if reused, else don't
[conversation history]   <-- cache up to last turn
[current user message]   <-- never cache (different every time)
```

Quebranta el orden — coloca el mensaje del usuario por encima del prompt de sistema, intercala recuperaciones dinámicas entre los few-shots — y la caché nunca acierta.

### El cálculo del punto de equilibrio

La prima de escritura del 25% de Anthropic (TTL de 5 minutos) se amortiza en la primera lectura, porque leer de la caché cuesta 0,1x. 1 escritura + 1 lectura da una media de 0,675x de coste por petición (ahorra un 32%); 1 escritura + 10 lecturas da una media de 0,205x (ahorra un 80%). El TTL de 1 hora cobra 2x por la escritura, así que ese bloque necesita dos lecturas para salir ganando. Regla práctica: guarda en caché todo lo que esperes reutilizar al menos 3 veces dentro del TTL; eso supera el punto de equilibrio con cualquiera de los dos TTL.

```figure
prompt-cache-hit
```

## Constrúyelo

### Paso 1: caché de prompts de Anthropic con marcadores explícitos

```python
import anthropic

client = anthropic.Anthropic()

SYSTEM = [
    {
        "type": "text",
        "text": "You are a senior Python reviewer. Follow the rubric exactly.\n\n" + RUBRIC_15K_TOKENS,
        "cache_control": {"type": "ephemeral"},
    }
]

def review(code: str):
    return client.messages.create(
        model="claude-opus-4-7",
        max_tokens=1024,
        system=SYSTEM,
        messages=[{"role": "user", "content": code}],
    )
```

El marcador `cache_control` le indica a Anthropic que almacene el bloque durante 5 minutos. La reutilización dentro de esa ventana acierta; la reutilización después de la expiración vuelve a escribir en caché.

**Campos de uso de la respuesta:**

```python
response = review(code_a)
response.usage
# InputTokensUsage(
#     input_tokens=120,
#     cache_creation_input_tokens=15023,   # paid at 1.25x
#     cache_read_input_tokens=0,
#     output_tokens=340,
# )

response_b = review(code_b)
response_b.usage
# cache_creation_input_tokens=0
# cache_read_input_tokens=15023           # paid at 0.1x
```

Comprueba ambos campos en CI — si `cache_read_input_tokens` se queda en cero entre peticiones, tus claves de caché están cambiando de una petición a otra.

### Paso 2: TTL extendido de una hora

Para trabajos por lotes de larga duración, el valor por defecto de 5 minutos expira entre un trabajo y el siguiente. Establece `ttl`:

```python
{"type": "text", "text": RUBRIC, "cache_control": {"type": "ephemeral", "ttl": "1h"}}
```

El TTL de 1 hora cuesta 2x la prima de escritura (un 50% sobre la base en lugar del 25%), pero se amortiza rápido en cualquier lote que reutilice el prefijo más de 5 veces.

### Paso 3: caché automática de OpenAI

OpenAI no ofrece nada que configurar. Cualquier prefijo de más de 1.024 tokens que coincida con una petición reciente recibe automáticamente un descuento del 50%.

```python
from openai import OpenAI
client = OpenAI()

resp = client.chat.completions.create(
    model="gpt-5",
    messages=[
        {"role": "system", "content": SYSTEM_PROMPT},   # largo y estable
        {"role": "user", "content": user_msg},
    ],
)
resp.usage.prompt_tokens_details.cached_tokens  # la parte con descuento
```

Vale la misma regla de estructura compatible con la caché. Dos cosas matan la caché de OpenAI que no matan la de Anthropic: cambiar el campo `user` (usado como componente de la clave de caché) y reordenar las herramientas.

### Paso 4: caché de contexto explícita de Gemini

Gemini trata la caché como un objeto de primera clase que creas y nombras:

```python
from google import genai
from google.genai import types

client = genai.Client()

cache = client.caches.create(
    model="gemini-3.8-flash",
    config=types.CreateCachedContentConfig(
        display_name="rubric-v3",
        system_instruction=RUBRIC,
        contents=[FEW_SHOT_EXAMPLES],
        ttl="3600s",
    ),
)

resp = client.models.generate_content(
    model="gemini-3.8-flash",
    contents=["Review this code:\n" + code],
    config=types.GenerateContentConfig(cached_content=cache.name),
)
```

Gemini cobra almacenamiento por token·hora durante toda la vida de la caché, y las lecturas a ~25% de la tarifa normal de entrada. Es el modelo adecuado cuando reutilizas el mismo prompt gigante a través de muchas sesiones a lo largo de días.

### Paso 5: medir la tasa de acierto en producción

Consulta `code/main.py` para ver un contable simulado de tres proveedores que registra los conteos de escritura/lectura/fallo y calcula el coste combinado por cada 1K de peticiones. Condiciona los despliegues a una tasa de acierto objetivo — la mayoría de las configuraciones de Anthropic en producción deberían mostrar >80% de fracción de lecturas tras el calentamiento.

## Errores que aún se cuelan en 2026

- **Marcas de tiempo dinámicas arriba.** `"Current time: 2026-04-22 15:30:02"` al principio del prompt de sistema. Todas las peticiones fallan. Mueve las marcas de tiempo por debajo del punto de corte de caché.
- **Reordenación de herramientas.** Serializa las herramientas en un orden estable — una reorganización del dict entre despliegues rompe todos los aciertos.
- **Casi duplicados en texto libre.** "You are helpful." vs "You are a helpful assistant." — una diferencia de un byte = fallo total.
- **Bloques demasiado pequeños.** Anthropic impone un mínimo de 1.024 tokens (2.048 para Haiku). Los bloques más pequeños no se almacenan en caché, sin avisar.
- **Paneles de coste a ciegas.** Divide los "tokens de entrada" en cacheados y no cacheados. De lo contrario, una caída de tráfico parece una victoria de la caché.

## Úsalo

La pila de caché de 2026:

| Situación | Qué elegir |
|-----------|------|
| Agente con prompt de sistema estable de 10k+ y muchos turnos | Anthropic `cache_control` con TTL de 5 min |
| Trabajo por lotes que reutiliza un prefijo durante 30+ minutos | Anthropic con `ttl: "1h"` |
| Endpoints serverless en GPT-5, sin infraestructura propia | Automático de OpenAI (basta con que tu prefijo sea estable y largo) |
| Reutilización durante varios días de un corpus gigante de código/docs | `CachedContent` explícito de Gemini |
| Fallback entre proveedores | Mantén la estructura del prefijo almacenable en caché idéntica entre proveedores para que cualquier acierto funcione |

Combínalo con la caché semántica (Fase 11 · 11) para la capa de mensajes del usuario: la caché de prompts se encarga de la reutilización *idéntica en tokens*; la caché semántica, de la reutilización *idéntica en significado*.

## Ponlo en producción

Guarda `outputs/skill-prompt-caching-planner.md`:

```markdown
---
name: prompt-caching-planner
description: Diseña una disposición de prompt compatible con la caché y elige el modo de caché adecuado del proveedor.
version: 1.0.0
phase: 11
lesson: 15
tags: [llm-engineering, caching, cost]
---

Dados un prompt (sistema + herramientas + few-shot + recuperación + historial + usuario) y un perfil de uso (peticiones por hora, TTL necesario, proveedor), produce:

1. Disposición. Secciones reordenadas con un único punto de corte de caché marcado; explica qué secciones son estables y cuáles volátiles.
2. Modo del proveedor. `cache_control` de Anthropic, automático de OpenAI o `CachedContent` de Gemini. Justifícalo por el TTL y el patrón de reutilización.
3. Punto de equilibrio. Lecturas esperadas por escritura dentro del TTL; coste neto frente a no usar caché con cuentas explícitas.
4. Plan de verificación. Aserción de CI de que `cache_read_input_tokens` > 0 en la segunda petición idéntica; panel dividido por tokens en caché y sin caché.
5. Modos de fallo. Enumera los tres motivos más probables de que la caché falle en esta configuración (marca de tiempo dinámica, reordenación de herramientas, texto casi duplicado) y cómo vas a prevenir cada uno.

Rechaza entregar un plan de caché que coloque un campo dinámico por encima del punto de corte. Rechaza activar el TTL de 1h sin un recuento de reutilización que amortice la prima de escritura de 2x.
```

## Ejercicios

1. **Fácil.** Toma una conversación de 10 turnos con un prompt de sistema de 5.000 tokens contra Claude. Ejecútala sin `cache_control` y luego con. Informa de la factura de tokens de entrada en cada caso.
2. **Intermedio.** Escribe un arnés de pruebas que, dados una plantilla de prompt y un registro de peticiones, calcule la tasa de acierto esperada y el ahorro en dólares por proveedor (Anthropic 5 min, Anthropic 1 h, OpenAI automática, Gemini explícita).
3. **Difícil.** Construye un optimizador de estructura: dado un prompt y una lista de campos marcados con `stable=True/False`, reescribe el prompt para colocar un único punto de corte de caché en la posición más adelantada compatible con la caché sin perder información. Verifícalo en un endpoint real de Anthropic.

## Términos clave

| Término | Lo que dice la gente | Qué significa en realidad |
|------|-----------------|-----------------------|
| Caché de prompts | "Hace baratos los prompts largos" | Reutilizar un KV-cache del lado del proveedor para prefijos coincidentes; descuento de 50-90% en los tokens de entrada repetidos. |
| `cache_control` | "El marcador de Anthropic" | Atributo del bloque de contenido que declara "todo hasta aquí es almacenable en caché"; `{"type": "ephemeral"}`. |
| Escritura de caché | "Pagar la prima" | La primera petición que llena la caché; se factura a ~1,25x la tarifa de entrada en Anthropic, gratis en OpenAI. |
| Lectura de caché | "El descuento" | Las peticiones siguientes que coinciden con el prefijo; se facturan al 10% (Anthropic), 50% (OpenAI), ~25% (Gemini). |
| TTL | "Cuánto tiempo vive" | Los segundos que la caché permanece caliente; Anthropic 5 m por defecto (ampliable a 1 h), OpenAI mejor esfuerzo hasta 1 h, Gemini definido por el usuario. |
| TTL extendido | "Caché de Anthropic de 1 hora" | `{"type": "ephemeral", "ttl": "1h"}`; prima de escritura de 2x, pero vale la pena para reutilización en lotes. |
| Coincidencia de prefijo | "Por qué mi caché falló" | Las cachés solo aciertan cuando cada token, desde el inicio hasta el punto de corte, es idéntico byte a byte. |
| Caché de contexto (Gemini) | "La explícita" | Objeto de caché con nombre y facturación por almacenamiento de Google; lo mejor para reutilizar grandes corpus durante varios días. |

## Lecturas adicionales

- [Anthropic — Caché de prompts](https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching) — `cache_control`, TTL de 1 h, tablas de punto de equilibrio.
- [OpenAI — Caché de prompts](https://platform.openai.com/docs/guides/prompt-caching) — coincidencia automática de prefijos.
- [Google — Caché de contexto](https://ai.google.dev/gemini-api/docs/caching) — API `CachedContent` y precios de almacenamiento.
- [Ingeniería de Anthropic — Caché de prompts para cargas de trabajo de contexto largo](https://www.anthropic.com/news/prompt-caching) — publicación original de lanzamiento con cifras de latencia.
- Fase 11 · 05 (Ingeniería de contexto) — dónde cortar el prompt para que la caché pueda acertar.
- Fase 11 · 11 (Caché y coste) — combina la caché de prompts con una caché semántica sobre los mensajes del usuario.
- [Pope et al., "Efficiently Scaling Transformer Inference" (2022)](https://arxiv.org/abs/2211.05102) — el modelo de memoria del KV-cache que la caché de prompts expone a los usuarios; explica por qué releer un prefijo cacheado cuesta ~10× menos que recomputarlo.
- [Agrawal et al., "SARATHI: Efficient LLM Inference by Piggybacking Decodes with Chunked Prefills" (2023)](https://arxiv.org/abs/2308.16369) — el prefill es la fase que la caché de prompts se salta; este artículo explica por qué el TTFT cae drásticamente en un acierto de caché mientras que el TPOT no se ve afectado.
- [Leviathan et al., "Fast Inference from Transformers via Speculative Decoding" (2023)](https://arxiv.org/abs/2211.17192) — la caché de prompts se sitúa junto a la decodificación especulativa, Flash Attention y MQA/GQA como palancas que doblan la curva de coste de la inferencia; lee este para las otras tres.