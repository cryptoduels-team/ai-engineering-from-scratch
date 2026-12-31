# Salida estructurada — JSON Schema, Pydantic, Zod, decodificación restringida

> "Pedirle amablemente al modelo que devuelva JSON" falla entre el 5 y el 15 por ciento de las veces, incluso en modelos de frontera. Las salidas estructuradas cierran esa brecha con la decodificación restringida: se impide literalmente que el modelo emita un token que viole el esquema. El modo estricto de OpenAI, el tool use con esquema tipado de Anthropic, el `responseSchema` de Gemini, el `output_type` de Pydantic AI y el `.parse` de Zod son cinco manifestaciones superficiales de la misma idea. Esta lección construye el validador de esquemas y el contrato de modo estricto que los estudiantes usarán en cada pipeline de extracción de producción.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript (stdlib, subconjunto de JSON Schema 2020-12)
**Prerrequisitos:** Fase 13 · 02 (análisis profundo de function calling)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Escribir un JSON Schema 2020-12 para un objetivo de extracción usando las restricciones adecuadas (enum, min/max, required, pattern).
- Explicar por qué el modo estricto y la decodificación restringida dan garantías distintas de "validar después de generar".
- Distinguir los tres modos de fallo: error de parseo, violación de esquema y rechazo del modelo.
- Entregar un pipeline de extracción con reparación tipada y manejo tipado de rechazos.

## El problema

Un agente que lee un correo de orden de compra necesita convertir texto libre en `{customer, line_items, total_usd}`. Tres enfoques.

**Enfoque uno: pedir JSON en el prompt.** "Responde en JSON con los campos customer, line_items, total_usd." Funciona entre el 85 y el 95 por ciento de las veces en modelos de frontera. Falla de seis maneras: llave faltante, coma final, tipos incorrectos, campos alucinados, truncamiento en el límite de tokens y prosa filtrada como "Aquí está tu JSON:".

**Enfoque dos: validar después de generar.** Generar libremente, parsear, validar contra el esquema y reintentar en caso de fallo. Confiable pero caro — pagas por cada reintento, y los bugs de truncamiento cuestan un turno extra por cada ocurrencia.

**Enfoque tres: decodificación restringida.** El proveedor aplica el esquema en el momento de la decodificación. Los tokens inválidos se enmascaran fuera de la distribución de muestreo. La salida tiene garantizado el parseo y la validación. El fallo se reduce a un solo modo: el rechazo (el modelo decide que la entrada no encaja en el esquema).

Cada proveedor de frontera en 2026 incluye alguna forma del enfoque tres.

- **OpenAI.** `response_format: {type: "json_schema", strict: true}` más `refusal` en la respuesta si el modelo declina.
- **Anthropic.** Aplicación del esquema en las entradas de `tool_use`; no hay tal cosa como `stop_reason: "refusal"`, pero `end_turn` sin llamada a herramientas es la señal.
- **Gemini.** `responseSchema` a nivel de solicitud; en 2026 Gemini incluye restricciones gramaticales a nivel de token para tipos seleccionados.
- **Pydantic AI.** `output_type=InvoiceModel` emite un `RunResult` estructurado tipado como `InvoiceModel`.
- **Zod (TypeScript).** Parser en tiempo de ejecución que valida la salida del proveedor contra un esquema de Zod; se combina con `beta.chat.completions.parse` de OpenAI.

El hilo conductor: declarar el esquema una vez y aplicarlo de extremo a extremo.

## El concepto

### JSON Schema 2020-12 — la lingua franca

Todos los proveedores aceptan JSON Schema 2020-12. Las construcciones que más se usan:

- `type`: uno de `object`, `array`, `string`, `number`, `integer`, `boolean`, `null`.
- `properties`: mapa de nombre de campo a subesquema.
- `required`: lista de nombres de campo que deben aparecer.
- `enum`: conjunto cerrado de valores permitidos.
- `minimum` / `maximum` (números), `minLength` / `maxLength` / `pattern` (cadenas).
- `items`: subesquema aplicado a cada elemento del array.
- `additionalProperties`: `false` prohíbe campos extra (el valor por defecto varía según el modo).

El modo estricto de OpenAI añade tres requisitos: cada propiedad debe aparecer listada en `required`, `additionalProperties: false` en todas partes, y ningún `$ref` sin resolver. Si rompes estas reglas, la API devuelve 400 al momento de la solicitud.

### Pydantic, el binding de Python

Pydantic v2 genera JSON Schema a partir de modelos con forma de dataclass mediante `model_json_schema()`. Pydantic AI encapsula esto para que escribas:

```python
class Invoice(BaseModel):
    customer: str
    line_items: list[LineItem]
    total_usd: Decimal
```

y el framework de agentes traduce el esquema al modo estricto de OpenAI, a `input_schema` de Anthropic o a `responseSchema` de Gemini en el borde. La salida del modelo regresa como una instancia tipada de `Invoice`. Los errores de validación lanzan `ValidationError` con rutas de error tipadas.

### Zod, el binding de TypeScript

Zod (`z.object({customer: z.string(), ...})`) es el equivalente en TS. El SDK de Node de OpenAI expone `zodResponseFormat(Invoice)`, que se traduce al payload de JSON Schema de la API.

### Rechazos

El modo estricto no puede obligar al modelo a responder. Si la entrada no puede encajar en el esquema ("el correo era un poema, no una factura"), el modelo emite un campo `refusal` que contiene la razón. Tu código debe manejar esto como un resultado de primera clase, no como un fallo. El rechazo también sirve como señal de seguridad: un modelo al que se le pide extraer un número de tarjeta de crédito de un correo con contenido protegido devuelve un rechazo con la razón de seguridad adjunta.

### Decodificación restringida en el mundo abierto

Las implementaciones de pesos abiertos usan tres técnicas.

1. **Decodificación basada en gramáticas** (`outlines`, `guidance`, `lm-format-enforcer`): construir un autómata finito determinista a partir del esquema; en cada paso, enmascarar los logits de los tokens que violarían el FSM.
2. **Enmascaramiento de logits con un parser JSON**: ejecutar un parser JSON en streaming en sincronía con el modelo; en cada paso, calcular el conjunto de próximos tokens válidos.
3. **Decodificación especulativa con un verificador**: un modelo borrador barato propone tokens, y el verificador aplica el esquema.

Los proveedores comerciales eligen una de estas técnicas detrás de escena. El estado del arte de 2026 es más rápido que la generación simple para salidas estructuradas cortas y tiene aproximadamente la misma velocidad para las largas.

### Los tres modos de fallo

1. **Error de parseo.** La salida no es JSON válido. No puede ocurrir en modo estricto. Aún puede ocurrir con proveedores no estrictos.
2. **Violación de esquema.** La salida parsea pero viola el esquema. No puede ocurrir en modo estricto. Común fuera de él.
3. **Rechazo.** El modelo declina. Debe manejarse como un resultado tipado.

### Estrategia de reintentos

Cuando estás fuera del modo estricto (tool use de Anthropic, OpenAI sin modo estricto, Gemini antiguo), el patrón de recuperación es:

```
generate -> parse -> validate -> si falla, inyecta el error y reintenta, máx. 3x
```

Un reintento suele bastar. Tres reintentos capturan los fallos esporádicos de los modelos débiles. Más de tres es señal de un esquema mal diseñado: hay entradas para las que el modelo no puede satisfacerlo, y el prompt o el esquema necesita corregirse.

### Soporte en modelos pequeños

La decodificación restringida funciona en modelos pequeños. Un modelo abierto de 3B de parámetros con aplicación de gramática supera a un modelo de 70B de parámetros con prompting simple en tareas estructuradas. Esta es la razón principal por la que las salidas estructuradas importan en producción: desacopla la confiabilidad del tamaño del modelo.

```figure
constrained-decoding
```

## Úsalo

`code/main.py` trae un validador mínimo de JSON Schema 2020-12 en stdlib (types, required, enum, min/max, pattern, items, additionalProperties). Envuelve un esquema `Invoice` y ejecuta una salida falsa de LLM por el validador, mostrando las rutas de error de parseo, violación de esquema y rechazo. Sustituye la salida falsa por la respuesta real de cualquier proveedor en producción.

Qué observar:

- El validador devuelve una lista tipada de `[ValidationError]` con ruta y mensaje. Esa es la forma que quieres exponer al prompt de reintento.
- La rama de rechazo NO reintenta. Registra y devuelve un rechazo tipado. Phase 14 · 09 usa los rechazos como señal de seguridad.
- La comprobación `additionalProperties: false` se dispara con la entrada de prueba adversarial, mostrando por qué el modo estricto cierra la puerta a los campos alucinados.

## Llévalo a producción

Esta lección produce `outputs/skill-structured-output-designer.md`. Dado un objetivo de extracción sobre texto libre (facturas, tickets de soporte, currículums, etc.), la skill produce un JSON Schema 2020-12 compatible con el modo estricto y un modelo de Pydantic que lo refleja, con el manejo tipado de rechazos y reintentos dejado como stub.

## Ejercicios

1. Ejecuta `code/main.py`. Añade un cuarto caso de prueba cuyo `total_usd` sea un número negativo. Confirma que el validador lo rechaza con la ruta de restricción `minimum`.

2. Extiende el validador para soportar `oneOf` con un discriminador. El caso común: `line_item` es un producto o un servicio, etiquetado por `kind`. El modo estricto tiene reglas sutiles aquí; consulta la guía de salidas estructuradas de OpenAI.

3. Escribe el mismo esquema de Invoice como un BaseModel de Pydantic y compara la salida de `model_json_schema()` con tu esquema hecho a mano. Identifica el único campo que Pydantic define por defecto y que la versión hecha a mano omite.

4. Mide las tasas de rechazo. Construye diez entradas que no deberían poder extraerse (una letra de canción, una demostración matemática, un correo en blanco) y pásalas por un proveedor real con modo estricto. Cuenta los rechazos frente a las salidas alucinadas. Esta es tu verdad de referencia para los reintentos que tienen en cuenta los rechazos.

5. Lee la guía de salidas estructuradas de OpenAI de principio a fin. Identifica el único constructo que prohíbe explícitamente en modo estricto y que el JSON Schema básico permite. Luego diseña un esquema que use el constructo prohibido de forma no esencial y refactorízalo para que sea compatible con el modo estricto.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|------------------------|
| JSON Schema 2020-12 | "La spec del esquema" | Dialecto de esquemas del borrador de IETF que todo proveedor moderno habla |
| Modo estricto | "Esquema garantizado" | Flag de OpenAI que aplica el esquema mediante decodificación restringida |
| Decodificación restringida | "Enmascaramiento de logits" | Aplicación del esquema en tiempo de decodificación que enmascara los próximos tokens inválidos |
| Rechazo | "El modelo declina" | Resultado tipado cuando la entrada no puede encajar en el esquema |
| Error de parseo | "JSON inválido" | La salida no parseó como JSON; imposible en modo estricto |
| Violación de esquema | "Forma incorrecta" | Parseó pero violó tipos / required / enum / rango |
| `additionalProperties: false` | "No se permiten extras" | Prohíbe campos desconocidos; requerido en el modo estricto de OpenAI |
| Pydantic BaseModel | "Salida tipada" | Clase de Python que emite y valida JSON Schema |
| Esquema de Zod | "Tipo de salida en TypeScript" | Esquema en tiempo de ejecución en TS para validar la salida del proveedor |
| Aplicación de gramática | "Decodificación restringida de pesos abiertos" | Enmascaramiento de logits basado en FSM, como en outlines / guidance |

## Lecturas adicionales

- [OpenAI — Structured outputs](https://platform.openai.com/docs/guides/structured-outputs) — modo estricto, rechazos y requisitos del esquema
- [OpenAI — Introducing structured outputs](https://openai.com/index/introducing-structured-outputs-in-the-api/) — post de lanzamiento de agosto de 2024 que explica la garantía de decodificación
- [Pydantic AI — Output](https://ai.pydantic.dev/output/) — bindings de output_type tipados que se serializan a cada proveedor
- [JSON Schema — 2020-12 release notes](https://json-schema.org/draft/2020-12/release-notes) — la spec canónica
- [Microsoft — Structured outputs in Azure OpenAI](https://learn.microsoft.com/en-us/azure/foundry/openai/how-to/structured-outputs) — notas de despliegue empresarial y advertencias del modo estricto