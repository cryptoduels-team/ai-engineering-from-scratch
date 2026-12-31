# APIs y claves

> Toda API de IA funciona igual: envías una petición, recibes una respuesta. Los detalles cambian, el patrón no.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 0, Lección 01
**Tiempo:** ~30 minutos

## Objetivos de aprendizaje

- Almacenar claves de API de forma segura usando variables de entorno y archivos `.env`
- Hacer una llamada a la API de un LLM usando tanto el SDK de Python de Anthropic como HTTP crudo
- Comparar los formatos de petición/respuesta basados en SDK y en HTTP crudo para depurar
- Identificar y manejar errores comunes de API, incluidos los errores de autenticación y los límites de tasa

## El problema

A partir de la Fase 11, llamarás a APIs de LLM (Anthropic, OpenAI, Google). En las Fases 13-16 construirás agentes que usan estas APIs en bucles. Necesitas saber cómo funcionan las claves de API, cómo almacenarlas de forma segura y cómo hacer tu primera llamada a la API.

## El concepto

```mermaid
sequenceDiagram
    participant C as Tu código
    participant S as Servidor de API
    C->>S: Solicitud HTTP (con clave de API)
    S->>C: Respuesta HTTP (JSON)
```

Toda llamada a la API tiene:
1. Un endpoint (URL)
2. Una clave de API (autenticación)
3. Un cuerpo de petición (lo que quieres)
4. Un cuerpo de respuesta (lo que recibes)

```figure
s0-secret-inject
```

## Constrúyelo

### Paso 1: Almacenar las claves de API de forma segura

Nunca pongas claves de API en el código. Usa variables de entorno.

```bash
export ANTHROPIC_API_KEY="sk-ant-..."
export OPENAI_API_KEY="sk-..."
```

O usa un archivo `.env` (añádelo a `.gitignore`):

```
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...
```

### Paso 2: Primera llamada a la API (Python)

```python
import os

import anthropic

client = anthropic.Anthropic()

MODEL = os.environ.get("LLM_MODEL", "claude-sonnet-5")

response = client.messages.create(
    model=MODEL,
    max_tokens=256,
    messages=[{"role": "user", "content": "What is a neural network in one sentence?"}]
)

print(response.content[0].text)
```

`LLM_MODEL` selecciona el id del modelo de Anthropic, y el valor por defecto es el alias de Sonnet sin fecha. Otros proveedores (OpenAI, Google y otros) siguen el mismo patrón de clave más id de modelo, pero cada uno tiene su propio SDK, endpoint y esquema de petición/respuesta.

### Paso 3: Primera llamada a la API (TypeScript)

```typescript
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

const MODEL = process.env.LLM_MODEL ?? "claude-sonnet-5";

const response = await client.messages.create({
  model: MODEL,
  max_tokens: 256,
  messages: [{ role: "user", content: "What is a neural network in one sentence?" }],
});

console.log(response.content[0].text);
```

### Paso 4: HTTP crudo (sin SDK)

```python
import os
import urllib.request
import json

url = "https://api.anthropic.com/v1/messages"
headers = {
    "Content-Type": "application/json",
    "x-api-key": os.environ["ANTHROPIC_API_KEY"],
    "anthropic-version": "2023-06-01",
}
body = json.dumps({
    "model": os.environ.get("LLM_MODEL", "claude-sonnet-5"),
    "max_tokens": 256,
    "messages": [{"role": "user", "content": "What is a neural network in one sentence?"}],
}).encode()

req = urllib.request.Request(url, data=body, headers=headers, method="POST")
with urllib.request.urlopen(req) as resp:
    result = json.loads(resp.read())
    print(result["content"][0]["text"])
```

Esto es lo que hacen los SDK por debajo. Entender la llamada HTTP cruda ayuda al depurar.

## Úsalo

Para este curso:

| API | Cuándo la necesitas | Nivel gratuito |
|-----|-----------------|-----------|
| Anthropic (Claude) | Fases 11-16 (agentes, herramientas) | Crédito de $5 al registrarte |
| OpenAI | Fase 11 (comparación) | Crédito de $5 al registrarte |
| Hugging Face | Fases 4-10 (modelos, datasets) | Gratis |

No necesitas todas ahora mismo. Configúralas cuando la lección lo requiera.

## Entrégalo

Esta lección produce:
- `outputs/prompt-api-troubleshooter.md` - diagnosticar errores comunes de API

## Ejercicios

1. Obtén una clave de API de Anthropic y haz tu primera llamada a la API
2. Prueba la versión con HTTP crudo y compara el formato de la respuesta con la versión del SDK
3. Usa intencionadamente una clave de API incorrecta y lee el mensaje de error

### Pistas

**Ejercicio 1.** Crea una clave en la consola de Anthropic, ponla en `ANTHROPIC_API_KEY` como se muestra en la lección y ejecuta `code/first_api_call.py`. La llamada funciona cuando el script imprime la respuesta del modelo y no imprime ningún error.

**Ejercicio 2.** Ambas funciones en `code/first_api_call.py` imprimen solo el texto y los recuentos de tokens. Añade `print(response)` en `call_with_sdk()` y `print(result)` en `call_raw_http()`, y luego ejecuta el script para ver ambas respuestas completas. Compara los nombres de los campos: el JSON crudo tiene los mismos campos `content`, `usage` y `stop_reason` que el SDK convierte en atributos del objeto.

**Ejercicio 3.** Establece `ANTHROPIC_API_KEY` con un valor falso solo en una terminal y ejecuta el script de nuevo. Busca el código de estado HTTP y el tipo de error en la salida; un fallo de autenticación devuelve un estado 401.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|----------------------|
| Clave de API | "Contraseña de la API" | Una cadena única que identifica tu cuenta y autoriza las peticiones |
| Límite de tasa | "Me están limitando" | Máximo de peticiones por minuto/hora para prevenir abusos y garantizar un uso justo |
| Token | "Una palabra" (en contexto de API) | Una unidad de facturación: los tokens de entrada y de salida se cuentan y se cobran por separado |
| Streaming | "Respuestas en tiempo real" | Recibir la respuesta palabra por palabra en lugar de esperar la respuesta completa |