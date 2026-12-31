---
name: skill-function-calling-patterns
description: Marco de decisión para implementar llamada a funciones en producción -- diseño de herramientas, manejo de errores, seguridad y patrones por proveedor
version: 1.0.0
phase: 11
lesson: 09
tags: [function-calling, tool-use, agents, mcp, security, openai, anthropic]
---

# Patrones de llamada a funciones

Cuando construyas una aplicación LLM que use herramientas, aplica este marco de decisión.

## Cuándo usar llamada a funciones

**Usa llamada a funciones cuando:**
- El modelo necesita datos en tiempo real (tiempo atmosférico, precios de acciones, consultas a base de datos)
- La tarea requiere efectos secundarios (enviar correos, crear registros, desplegar código)
- El modelo debe elegir entre varias acciones según la intención del usuario
- Estás construyendo un agente que interactúa con sistemas externos

**Usa salidas estructuradas en su lugar cuando:**
- Necesitas extracción de datos de texto (no hacen falta llamadas externas)
- La salida es el producto final, no un paso intermedio
- Tienes un solo esquema, no varias herramientas entre las que elegir

**Usa ambas cuando:**
- El modelo llama a una herramienta y luego estructura el resultado en un formato de salida concreto

## Pautas de diseño de herramientas

1. **Una herramienta, una acción.** Una herramienta llamada `manage_database` que maneja consultas, inserciones, actualizaciones y borrados es demasiado amplia. Divídela en `query_records`, `insert_record`, `update_record`. El modelo elige mejor con herramientas específicas.

2. **Las descripciones son prompts.** El modelo lee las descripciones de las herramientas para decidir la selección. Escríbelas como escribirías instrucciones para un desarrollador júnior. Incluye qué devuelve la herramienta, no solo qué hace.

3. **Restringe con enums.** Si un parámetro tiene 3-10 valores válidos, usa un enum. El modelo inventará cadenas ("celsius", "Celsius", "C", "metric") a menos que las restrinjas.

4. **Menos herramientas es mejor.** GPT-4o maneja bien 5-10 herramientas. Con 20+ herramientas cae la exactitud de selección. Con 50+ herramientas, espera un 10-15 % de selección errónea. Agrupa funcionalidad relacionada o usa una capa de enrutamiento.

5. **Obligatorio significa obligatorio.** Marca un parámetro como obligatorio solo si la herramienta literalmente no puede funcionar sin él. Los parámetros opcionales con buenos valores por defecto reducen los fallos de llamada.

## Patrones por proveedor

### OpenAI (GPT-4o, o3, GPT-4o-mini)

```python
tools=[{"type": "function", "function": {"name": ..., "parameters": ...}}]
tool_choice="auto"       # model decides
tool_choice="required"   # must call at least one tool
tool_choice={"type": "function", "function": {"name": "specific_tool"}}
```

- Admite llamadas a herramientas en paralelo (varios `tool_calls` en una respuesta)
- Los IDs de llamada deben devolverse junto con los resultados
- `gpt-4o-mini` es 10x más barato y maneja bien el enrutamiento simple de herramientas
- El modo de salidas estructuradas funciona con parámetros de herramientas para garantizar el cumplimiento del esquema

### Anthropic (Claude 3.5 Sonnet, Claude 4 Opus)

```python
tools=[{"name": ..., "description": ..., "input_schema": ...}]
tool_choice={"type": "auto"}     # model decides
tool_choice={"type": "any"}      # must call at least one tool
tool_choice={"type": "tool", "name": "specific_tool"}
```

- Las llamadas a herramientas aparecen como bloques de contenido con `type: "tool_use"`
- Los resultados van en mensajes de usuario con `type: "tool_result"`
- El nombre del campo es `input_schema`, no `parameters` (error frecuente de migración)
- Admite varias llamadas a herramientas por respuesta

### Google (Gemini 2.0 Flash, Gemini 2.0 Pro)

```python
function_declarations=[{"name": ..., "description": ..., "parameters": ...}]
function_calling_config={"mode": "AUTO"}   # or "ANY" or "NONE"
```

- Usa `function_declarations` en el nivel superior
- Los resultados se devuelven mediante partes `function_response`
- Admite llamada a funciones en paralelo

### Modelos de código abierto (Llama 3, Hermes, Qwen)

- No hay formato estandarizado: varía según el modelo y el framework de servicio
- El formato Hermes (NousResearch) es la convención de ajuste fino más común
- vLLM admite llamada a herramientas compatible con OpenAI para los modelos que lo soportan
- Ollama admite llamada a herramientas básica con modelos compatibles
- Prueba la exactitud de selección antes de producción: los modelos abiertos son un 15-30 % menos exactos que GPT-4o en el Berkeley Function Calling Leaderboard

## Patrones de manejo de errores

### Devuelve errores estructurados

```json
{"error": true, "message": "City 'Toky' not found. Did you mean 'Tokyo'?", "code": "NOT_FOUND", "suggestions": ["Tokyo"]}
```

Incluye información accionable. "No encontrado" es malo. "No encontrado, ¿querías decir X?" es bueno. El modelo usa los mensajes de error para autocorregirse.

### Estrategia de reintentos

1. La llamada a la herramienta falla con un error corregible (errata, valor de enum equivocado)
2. Devuelve el error al modelo como resultado de la herramienta
3. El modelo se ajusta y reintenta
4. Máximo 3 reintentos por llamada a herramienta
5. Tras 3 fallos, devuelve el error al usuario

### Manejo de tiempos de espera

Fija tiempos de espera en todas las ejecuciones de herramientas. 30 segundos es un valor por defecto razonable. Si una herramienta agota el tiempo, devuelve un error estructurado de tiempo agotado para que el modelo pueda informar al usuario en lugar de quedarse colgado.

## Lista de comprobación de seguridad

| Comprobación | Por qué | Cómo |
|-------|-----|-----|
| Permitir solo funciones de una lista blanca | Evitar ejecución arbitraria de código | Registra solo las herramientas que el usuario necesita |
| Validar tipos de argumentos | Evitar ataques de confusión de tipos | Comprueba los tipos antes de ejecutar |
| Sanear argumentos de cadena | Evitar inyección | Rechaza o escapa caracteres especiales |
| Parametrizar consultas a base de datos | Evitar inyección SQL | Nunca pases SQL generado por el modelo directamente |
| Filtrar resultados de herramientas | Evitar fuga de datos | Elimina claves de API, PII y errores internos |
| Limitar la tasa de llamadas | Evitar bucles desbocados | Máximo 10-20 llamadas por conversación |
| Registrar todas las llamadas | Pista de auditoría | Guarda nombre de la herramienta, argumentos, resultado y marca de tiempo |
| Bloquear el recorrido de rutas | Evitar acceso al sistema de archivos | Rechaza `..` y rutas absolutas en herramientas de archivos |
| Aislar la ejecución de código | Evitar acceso al sistema | Usa contenedores o builtins restringidos |
| Validar el tamaño de la respuesta | Evitar el relleno de contexto | Trunca resultados de más de 10KB |

## Optimización de rendimiento

- **Llamadas en paralelo:** cuando el modelo pide varias herramientas independientes, ejecútalas de forma concurrente con `asyncio.gather()` o `concurrent.futures`
- **Caché:** cachea los resultados de herramientas con argumentos idénticos dentro de la misma sesión (el tiempo no cambia en 60 segundos)
- **Streaming:** emite la respuesta final del modelo mientras se obtienen los resultados de las herramientas
- **Poda de herramientas:** si el contexto está ajustado, incluye solo las definiciones relevantes para la consulta actual (usa un clasificador para filtrar)
- **Modelos más pequeños para enrutar:** usa `gpt-4o-mini` o `claude-haiku-4-5` para la selección de herramientas y pasa los resultados a un modelo más fuerte para la síntesis

## Patrones de fallo frecuentes

| Fallo | Causa | Solución |
|---------|-------|-----|
| Se elige la herramienta equivocada | Descripciones ambiguas | Reescribe las descripciones con palabras disparadoras concretas |
| Faltan argumentos obligatorios | El modelo olvidó un parámetro | Añade ejemplos claros en las descripciones de parámetros |
| Bucle infinito de herramientas | El modelo llama una y otra vez a la misma herramienta | Fija un máximo de iteraciones (5-10) y detecta llamadas repetidas |
| Argumentos alucinados | El modelo inventa valores plausibles pero erróneos | Usa enums, valida contra valores conocidos |
| Resultado de herramienta demasiado grande | La API devolvió 100KB de datos | Trunca o resume antes de devolverlo |
| El modelo ignora el resultado | Formato del resultado confuso | Devuelve JSON limpio con nombres de campo claros |
