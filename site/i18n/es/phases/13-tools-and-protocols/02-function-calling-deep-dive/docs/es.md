# Function calling en profundidad — OpenAI, Anthropic, Gemini

> Los tres proveedores frontera convergieron en 2024 en el mismo bucle de llamadas a herramientas y luego divergieron en todo lo demás. OpenAI usa `tools` y `tool_calls`. Anthropic usa bloques `tool_use` y `tool_result`. Gemini usa `functionDeclarations` y correlación por id único. Esta lección compara los tres lado a lado para que el código que se pone en producción en un proveedor no se rompa al portarlo.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript (biblioteca estándar, traductores de esquemas)
**Prerrequisitos:** Fase 13 · 01 (la interfaz de herramientas)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Enunciar las tres diferencias de forma entre los payloads de function calling de OpenAI, Anthropic y Gemini (declaración, llamada, resultado).
- Traducir una declaración de herramienta entre los tres formatos de proveedor y predecir dónde diferirán las restricciones del modo estricto.
- Usar `tool_choice` en cada proveedor para forzar, prohibir o elegir automáticamente llamadas a herramientas.
- Conocer los límites duros de cada proveedor (número de herramientas, profundidad del esquema, longitud de los argumentos) y las firmas de error que cada uno emite cuando se violan.

## El problema

La forma de una solicitud de function calling difiere según el proveedor. Tres ejemplos concretos de pilas de producción de 2026:

**Chat Completions / Responses API de OpenAI.** Pasas `tools: [{type: "function", function: {name, description, parameters, strict}}]`. La respuesta del modelo contiene `choices[0].message.tool_calls: [{id, type: "function", function: {name, arguments}}]` donde `arguments` es una cadena JSON que debes parsear. El modo estricto (`strict: true`) hace cumplir el esquema mediante decodificación restringida.

**Messages API de Anthropic.** Pasas `tools: [{name, description, input_schema}]`. La respuesta vuelve como `content: [{type: "text"}, {type: "tool_use", id, name, input}]`. `input` ya viene parseado (un objeto, no una cadena). Respondes con un nuevo mensaje `user` que contiene un bloque `{type: "tool_result", tool_use_id, content}`.

**API de Google Gemini.** Pasas `tools: [{functionDeclarations: [{name, description, parameters}]}]` (anidado bajo `functionDeclarations`). La respuesta llega como `candidates[0].content.parts: [{functionCall: {name, args, id}}]` donde `id` es único en Gemini 3 y posteriores para la correlación de llamadas en paralelo. Respondes con `{functionResponse: {name, id, response}}`.

Mismo bucle. Nombres de campo distintos, anidado distinto, convenciones distintas de cadena vs. objeto, mecanismos de correlación distintos. Un equipo que escribe un agente de clima en OpenAI paga dos días de migración a Anthropic y otro día más a Gemini solo por la fontanería.

Esta lección construye un traductor que unifica los tres formatos en una única declaración de herramienta canónica y enruta en el borde. Phase 13 · 17 generaliza el mismo patrón en un gateway de LLM.

## El concepto

### La estructura común

Cada proveedor necesita cinco cosas:

1. **Lista de herramientas.** Nombre, descripción y esquema de entrada por herramienta.
2. **Elección de herramienta.** Forzar una herramienta específica, prohibir herramientas o dejar que el modelo decida.
3. **Emisión de la llamada.** Salida estructurada que nombra la herramienta y los argumentos.
4. **Id de la llamada.** Correlacionar la respuesta con la llamada correcta (importa con llamadas en paralelo).
5. **Inyección del resultado.** Un mensaje o bloque que conecta el resultado con la llamada.

### Diferencias de forma, campo por campo

| Aspecto | OpenAI | Anthropic | Gemini |
|--------|--------|-----------|--------|
| Envoltura de la declaración | `{type: "function", function: {...}}` | `{name, description, input_schema}` | `{functionDeclarations: [{...}]}` |
| Campo del esquema | `parameters` | `input_schema` | `parameters` |
| Contenedor de la respuesta | `tool_calls[]` en el mensaje del asistente | `content[]` de tipo `tool_use` | `parts[]` de tipo `functionCall` |
| Tipo de los argumentos | JSON serializado como cadena | objeto parseado | objeto parseado |
| Formato del id | `call_...` (lo genera OpenAI) | `toolu_...` (Anthropic) | UUID (Gemini 3+) |
| Bloque de resultado | rol `tool`, `tool_call_id` | `user` con `tool_result`, `tool_use_id` | `functionResponse` con `id` coincidente |
| Forzar una herramienta | `tool_choice: {type: "function", function: {name}}` | `tool_choice: {type: "tool", name}` | `tool_config: {function_calling_config: {mode: "ANY"}}` |
| Prohibir herramientas | `tool_choice: "none"` | `tool_choice: {type: "none"}` | `mode: "NONE"` |
| Esquema estricto | `strict: true` | `strict: true` por herramienta (opt-in) | `responseSchema` a nivel de solicitud |

### Límites que de verdad vas a encontrar

- **OpenAI.** 128 herramientas por solicitud. Profundidad de esquema 5. Cadena de argumentos <= 8192 bytes. El modo estricto no admite `$ref`, ni `oneOf`/`anyOf`/`allOf` con solapamiento, y exige que cada propiedad esté listada en `required`.
- **Anthropic.** 64 herramientas por solicitud. La profundidad del esquema es efectivamente ilimitada, pero el límite práctico es 10. El uso estricto de herramientas es opt-in con `strict: true` en la definición de la herramienta. Sin él, el esquema es un contrato que el modelo tiende a respetar, no una garantía.
- **Gemini.** 64 funciones por solicitud. Los tipos de esquema son un subconjunto de OpenAPI 3.0 (ligera divergencia de JSON Schema 2020-12). Llamadas en paralelo con id único desde Gemini 3.

### Comportamiento de `tool_choice`

Tres modos que todos admiten, con nombres distintos.

- **Auto.** El modelo elige herramienta o texto. Valor por defecto.
- **Required / Any.** El modelo debe invocar al menos una herramienta.
- **None.** El modelo no debe invocar herramientas.

Además, un modo exclusivo de cada proveedor:

- **OpenAI.** Forzar una herramienta específica por nombre.
- **Anthropic.** Forzar una herramienta específica por nombre; el flag `disable_parallel_tool_use` distingue entre llamada única y múltiple.
- **Gemini.** `mode: "VALIDATED"` enruta cada respuesta a través de un validador de esquema independientemente de la intención del modelo.

### Llamadas en paralelo

El `parallel_tool_calls: true` de OpenAI (valor por defecto) emite varias llamadas en un solo mensaje del asistente. Las ejecutas todas y respondes con un mensaje agrupado de rol tool que contiene una entrada por cada `tool_call_id`. Anthropic históricamente hacía llamadas únicas; `disable_parallel_tool_use: false` (valor por defecto desde Claude 3.5) habilita múltiples. Gemini 2 permitía llamadas en paralelo pero no daba ids estables; Gemini 3 añade UUIDs, de modo que las respuestas fuera de orden se correlacionan de forma limpia.

### Streaming

Los tres admiten llamadas a herramientas en streaming. El formato de transmisión difiere:

- **OpenAI.** Los fragmentos delta de `tool_calls[i].function.arguments` llegan de forma incremental. Acumulas hasta `finish_reason: "tool_calls"`.
- **Anthropic.** Eventos block-start / block-delta / block-stop. Los fragmentos `input_json_delta` llevan argumentos parciales.
- **Gemini.** `streamFunctionCallArguments` (nuevo en Gemini 3) emite fragmentos con un `functionCallId` para que varias llamadas en paralelo puedan intercalarse.

Phase 13 · 03 profundiza en el reensamblado de llamadas en paralelo + streaming. Esta lección se centra en las formas de declaración y de llamada única.

### Errores y reparación

Los errores por argumentos inválidos también se ven distintos.

- **OpenAI (sin modo estricto).** El modelo devuelve `arguments: "{bad json}"`, tu parseo de JSON falla, inyectas un mensaje de error y vuelves a llamar.
- **OpenAI (modo estricto).** La validación ocurre durante la decodificación; el JSON inválido es imposible, pero puede aparecer `refusal`.
- **Anthropic (sin modo estricto).** `input` puede contener campos inesperados; el esquema es orientativo. Valida del lado del servidor. Con `strict: true`, el muestreo queda restringido al esquema.
- **Gemini.** Peculiaridad de OpenAPI 3.0: `enum` en los campos de objeto se ignora silenciosamente; valida por tu cuenta.

### El patrón del traductor

Una declaración de herramienta canónica en tu código se ve así (la forma la eliges tú):

```python
Tool(
    name="get_weather",
    description="Use when ...",
    input_schema={"type": "object", "properties": {...}, "required": [...]},
    strict=True,
)
```

Tres funciones pequeñas lo traducen a las tres formas de proveedor. El harness en `code/main.py` hace exactamente esto y luego hace un recorrido de ida y vuelta de una llamada de herramienta simulada por la forma de respuesta de cada proveedor. No se requiere red — esta lección enseña las formas, no el HTTP.

Los equipos de producción envuelven este traductor en `AbstractToolset` (Pydantic AI), `UniversalToolNode` (LangGraph) o `BaseTool` (LlamaIndex). Phase 13 · 17 entrega un gateway que expone una API con la forma de OpenAI frente a cualquiera de los tres.

```figure
function-call-args
```

## Úsalo

`code/main.py` define una única dataclass canónica `Tool` y tres traductores que emiten el JSON de declaración de OpenAI, Anthropic y Gemini. Después parsea una respuesta de proveedor hecha a mano de cada forma hacia el mismo objeto canónico de llamada, demostrando que la semántica es idéntica por debajo. Ejecútalo y compara las tres declaraciones lado a lado.

A qué prestar atención:

- Los tres bloques de declaración difieren solo en la envoltura y los nombres de campo.
- Los tres bloques de respuesta difieren en dónde vive la llamada (`tool_calls` de nivel superior, bloque `content[]`, entrada `parts[]`).
- Una única función `canonical_call()` extrae `{id, name, args}` de las tres formas de respuesta.

## A producción

Esta lección produce `outputs/skill-provider-portability-audit.md`. Dada una integración de function calling contra un proveedor, la skill produce una auditoría de portabilidad: de qué límites del proveedor depende, qué campos necesitan renombrarse y qué se rompe al portarla a cada uno de los demás proveedores.

## Ejercicios

1. Ejecuta `code/main.py` y verifica que los tres JSON de declaración de los proveedores serializan el mismo objeto `Tool` subyacente. Modifica la herramienta canónica para añadir un parámetro enum y confirma que solo el traductor de Gemini necesita manejar la peculiaridad de OpenAPI.

2. Añade un parser `ListToolsResponse` para cada proveedor que extraiga la lista de herramientas que el modelo devuelve tras una llamada `list_tools` o de descubrimiento. OpenAI no cuenta con uno de forma nativa; toma nota de esta asimetría.

3. Implementa la conversión `tool_choice`: mapea un `ToolChoice(mode="force", tool_name="x")` canónico a las tres formas de proveedor. Luego mapea `mode="any"` y `mode="none"`. Consulta la tabla de diferencias de la lección.

4. Elige uno de los tres proveedores y lee su guía de function calling de principio a fin. Encuentra un campo en la especificación de su esquema que los otros dos no admitan. Candidatos: OpenAI `strict`, Anthropic `disable_parallel_tool_use`, Gemini `function_calling_config.allowed_function_names`.

5. Escribe un vector de prueba: una llamada a herramienta cuyos argumentos violen el esquema declarado. Pásalo por el validador de cada proveedor (el de la biblioteca estándar de Lesson 01 servirá como proxy) y registra qué errores se disparan. Documenta qué proveedor usarías en producción por su rigor.

## Términos clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|------|----------------|------------------------|
| Function calling | "Tool use" | API de proveedor para la emisión estructurada de llamadas a herramientas |
| Declaración de herramienta | "Tool spec" | Nombre + descripción + payload de entrada en JSON Schema |
| `tool_choice` | "Forzar / prohibir" | Modos auto / required / none / nombre específico |
| Modo estricto | "Schema enforcement" | Flag de OpenAI que restringe la decodificación para que se ajuste al esquema |
| Bloque `tool_use` | "La forma de llamada de Anthropic" | Bloque de contenido en línea con id, name e input |
| Parte `functionCall` | "La forma de llamada de Gemini" | Una entrada `parts[]` que contiene name, args e id |
| Argumentos como cadena | "Stringified JSON" | OpenAI devuelve los args como una cadena JSON, no como un objeto |
| Llamadas a herramientas en paralelo | "Fan-out en un turno" | Múltiples llamadas a herramientas en un solo mensaje del asistente |
| Rechazo | "El modelo se niega" | Bloque de rechazo exclusivo del modo estricto en lugar de una llamada |
| Subconjunto de OpenAPI 3.0 | "La peculiaridad del esquema de Gemini" | Gemini usa un dialecto parecido a JSON Schema con diferencias menores |

## Lecturas adicionales

- [OpenAI — Function calling guide](https://platform.openai.com/docs/guides/function-calling) — referencia canónica que incluye el modo estricto y las llamadas en paralelo
- [Anthropic — Tool use overview](https://docs.anthropic.com/en/docs/agents-and-tools/tool-use/overview) — semántica de los bloques `tool_use` y `tool_result`
- [Google — Gemini function calling](https://ai.google.dev/gemini-api/docs/function-calling) — llamadas en paralelo, ids únicos y subconjunto de OpenAPI
- [Vertex AI — Function calling reference](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/multimodal/function-calling) — la superficie empresarial de Gemini
- [OpenAI — Structured outputs](https://platform.openai.com/docs/guides/structured-outputs) — detalles de la imposición del esquema en modo estricto