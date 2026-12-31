# Salidas estructuradas y decodificación restringida

> Pide JSON a un LLM. Obtienes JSON la mayoría de las veces. En producción, «la mayoría» es el problema. La decodificación restringida convierte «la mayoría» en «siempre» editando los logits antes del muestreo.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 5 · 17 (Chatbots), Fase 5 · 19 (Tokenización de subpalabras)
**Tiempo:** ~60 minutos

## El problema

Un clasificador le pide a un LLM: «Devuelve uno de {positive, negative, neutral}». El modelo devuelve «El sentimiento es positive — esta reseña es abrumadoramente favorable porque el cliente afirma explícitamente que ...». Tu parser se rompe. El F1 de tu clasificador es 0.0.

La generación libre no es un contrato. Es una sugerencia. Un sistema de producción necesita un contrato.

Existen tres capas en 2026.

1. **Prompting.** Pedir amablemente. «Devuelve solo el objeto JSON.» Funciona ~80% en modelos frontera, menos en los más pequeños.
2. **APIs nativas de salida estructurada.** OpenAI `response_format`, tool use de Anthropic, modo JSON de Gemini. Fiables en los esquemas soportados. Dependencia del proveedor.
3. **Decodificación restringida.** Modificar los logits en cada paso de generación para que el modelo *no pueda* emitir tokens inválidos. 100% válido por construcción. Funciona con cualquier modelo local.

Esta lección desarrolla la intuición sobre las tres e indica cuándo recurrir a cada una.

## El concepto

![Decodificación restringida: en cada paso se enmascaran los tokens no válidos](../assets/constrained-decoding.svg)

**Cómo funciona la decodificación restringida.** En cada paso de generación, el LLM produce un vector de logits sobre el vocabulario completo (~100k tokens). Un *procesador de logits* se sitúa entre el modelo y el sampler. Calcula qué tokens son válidos dada la posición actual en la gramática objetivo — JSON Schema, regex, gramática libre de contexto — y fija los logits de todos los tokens inválidos a infinito negativo. El softmax sobre los logits restantes concentra la masa de probabilidad solo en las continuaciones válidas.

Implementaciones en 2026:

- **Outlines.** Compila JSON Schema o regex en una máquina de estados finitos. Cada token obtiene una búsqueda $O(1)$ de tokens siguientes válidos. Basado en FSM, por lo que los esquemas recursivos requieren aplanamiento.
- **XGrammar / llguidance.** Motores de gramática libre de contexto. Manejan JSON Schema recursivo. Sobrecoste de decodificación casi nulo. OpenAI reconoció a llguidance en su implementación de salida estructurada de 2025.
- **Guided decoding de vLLM.** Incluye de forma nativa `guided_json`, `guided_regex`, `guided_choice`, `guided_grammar` mediante backends de Outlines, XGrammar o lm-format-enforcer.
- **Instructor.** Un wrapper basado en Pydantic para cualquier LLM. Reintenta ante fallos de validación. Multi-proveedor, pero no modifica los logits — se apoya en reintentos + prompts orientados a la salida estructurada.

### El resultado contraintuitivo

La decodificación restringida suele ser *más rápida* que la generación sin restricciones. Dos razones. Primera: reduce el espacio de búsqueda del siguiente token. Segunda: las implementaciones astutas omiten por completo la generación de tokens para los tokens forzados (tokens de andamiaje como `{"name": "` — cada byte está determinado).

### La trampa que te sale cara

El orden de los campos importa. Si pones `answer` antes que `reasoning`, el modelo se compromete con una respuesta antes de pensar. El JSON es válido. La respuesta es incorrecta. Ninguna validación lo detecta.

```json
// BAD
{"answer": "yes", "reasoning": "because ..."}

// GOOD
{"reasoning": "... therefore ...", "answer": "yes"}
```

El orden de los campos del esquema es lógica, no formato.

```figure
constrained-decoder
```

## Constrúyelo

### Paso 1: generación restringida por regex desde cero

Consulta `code/main.py` para una implementación FSM autónoma. La idea central en 30 líneas:

```python
def mask_logits(logits, valid_token_ids):
    mask = [float("-inf")] * len(logits)
    for tid in valid_token_ids:
        mask[tid] = logits[tid]
    return mask


def generate_constrained(model, tokenizer, prompt, fsm):
    ids = tokenizer.encode(prompt)
    state = fsm.initial_state
    while not fsm.is_accept(state):
        logits = model.next_token_logits(ids)
        valid = fsm.valid_tokens(state, tokenizer)
        logits = mask_logits(logits, valid)
        tok = sample(logits)
        ids.append(tok)
        state = fsm.transition(state, tok)
    return tokenizer.decode(ids)
```

El FSM lleva la cuenta de qué partes de la gramática hemos satisfecho hasta ahora. `valid_tokens(state, tokenizer)` calcula qué tokens del vocabulario pueden hacer avanzar el FSM sin salir de un camino de aceptación.

### Paso 2: Outlines para JSON Schema

```python
from pydantic import BaseModel
from typing import Literal
import outlines


class Review(BaseModel):
    sentiment: Literal["positive", "negative", "neutral"]
    confidence: float
    evidence_span: str


model = outlines.models.transformers("meta-llama/Llama-3.2-3B-Instruct")
generator = outlines.generate.json(model, Review)

result = generator("Classify: 'The wait staff was attentive and the food arrived hot.'")
print(result)
# Review(sentiment='positive', confidence=0.93, evidence_span='attentive ... hot')
```

Cero errores de validación. Nunca. El FSM hace que la salida inválida sea inalcanzable.

### Paso 3: Instructor para Pydantic agnóstico del proveedor

```python
import instructor
from anthropic import Anthropic
from pydantic import BaseModel, Field


class Invoice(BaseModel):
    vendor: str
    total_usd: float = Field(ge=0)
    line_items: list[str]


client = instructor.from_anthropic(Anthropic())
invoice = client.messages.create(
    model="claude-opus-4-7",
    max_tokens=1024,
    response_model=Invoice,
    messages=[{"role": "user", "content": "Extract from: 'Acme Corp $420. Widget, Gizmo.'"}],
)
```

Mecanismo distinto. Instructor no toca los logits. Formatea el esquema dentro del prompt, parsea la salida y reintenta ante fallos de validación (3 veces por defecto). Funciona con cualquier proveedor. Los reintentos añaden latencia y coste. La portabilidad entre proveedores es su argumento de venta.

### Paso 4: APIs nativas del proveedor

```python
from openai import OpenAI

client = OpenAI()
response = client.responses.create(
    model="gpt-5",
    input=[{"role": "user", "content": "Classify: 'The food was cold.'"}],
    text={"format": {"type": "json_schema", "name": "sentiment",
          "schema": {"type": "object", "required": ["sentiment"],
                     "properties": {"sentiment": {"type": "string",
                                                  "enum": ["positive", "negative", "neutral"]}}}}},
)
print(response.output_parsed)
```

Decodificación restringida del lado del servidor. Paridad de fiabilidad con Outlines para los esquemas soportados. Sin gestión de modelos locales. Te ata al proveedor.

## Trampas

- **Esquemas recursivos.** Outlines aplana la recursión a una profundidad fija. Las salidas con estructura de árbol (comentarios anidados, AST) necesitan XGrammar o llguidance (basados en CFG).
- **Enums enormes.** Un enum de 10 000 opciones compila lento o agota el tiempo de espera. Cambia a un retriever: predice primero los candidatos top-k y restringe a ellos.
- **Gramática demasiado estricta.** Si fuerzas la regex `date: "YYYY-MM-DD"`, el modelo no puede emitir `"unknown"` para fechas ausentes. El modelo compensa inventando una fecha. Permite `null` o un valor centinela.
- **Compromiso prematuro.** Véase la trampa del orden de los campos más arriba. Pon siempre primero el razonamiento.
- **Modo JSON del proveedor sin esquema.** El modo JSON puro solo garantiza JSON válido, no JSON válido *para tu caso de uso*. Proporciona siempre un esquema completo.

## Úsalo

La pila de 2026:

| Situación | Elección |
|-----------|------|
| Modelo de OpenAI/Anthropic/Google, esquema simple | Salida estructurada nativa del proveedor |
| Cualquier proveedor, flujo de trabajo con Pydantic, si se toleran reintentos | Instructor |
| Modelo local, se necesita 100% de validez, esquema plano | Outlines (FSM) |
| Modelo local, esquema recursivo | XGrammar o llguidance |
| Servidor de inferencia autoalojado | Guided decoding de vLLM |
| Procesamiento por lotes con reintentos aceptables | Instructor + el modelo más barato |

## Lánzalo

Guarda como `outputs/skill-structured-output-picker.md`:

```markdown
---
name: structured-output-picker
description: Elige un enfoque de salida estructurada, un diseño de esquema y un plan de validación.
version: 1.0.0
phase: 5
lesson: 20
tags: [nlp, llm, structured-output]
---

Dado un caso de uso (proveedor, presupuesto de latencia, complejidad del esquema, tolerancia a fallos), devuelves:

1. Mecanismo. Salida estructurada nativa del proveedor, reintentos de Instructor, FSM de Outlines o CFG de XGrammar. Motivo en una frase.
2. Diseño del esquema. Orden de los campos (razonamiento primero, respuesta al final), campos anulables para "desconocido", enum frente a regex, campos obligatorios.
3. Estrategia ante fallos. Reintentos máximos, modelo de respaldo, manejo correcto de `null`, rechazo de entradas fuera de distribución.
4. Plan de validación. Tasa de cumplimiento del esquema (objetivo 100%), validez semántica (juez LLM), tasa de cobertura de campos, latencia p50/p99.

Rechaza cualquier diseño que coloque `answer` o `decision` antes de los campos de razonamiento. Rechaza usar el modo JSON sin esquema. Señala los esquemas recursivos que dependen de una biblioteca solo basada en FSM.
```

## Ejercicios

1. **Fácil.** Pide a un modelo pequeño de pesos abiertos (p. ej., Llama-3.2-3B) que resuelva `Review(sentiment, confidence, evidence_span)` sin decodificación restringida. Mide la fracción que se parsea como JSON válido en 100 reseñas.
2. **Intermedio.** El mismo corpus con el modo JSON de Outlines. Compara tasa de cumplimiento, latencia y precisión semántica.
3. **Difícil.** Implementa desde cero un decodificador restringido por regex para números de teléfono (`\d{3}-\d{3}-\d{4}`). Verifica 0 salidas inválidas en 1000 muestras.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| Decodificación restringida | Forzar salida válida | Enmascarar los logits de los tokens inválidos en cada paso de generación. |
| Procesador de logits | Lo que restringe | Función: `(logits, state) -> masked_logits`. |
| FSM | Máquina de estados finitos | Representación compilada de la gramática; búsqueda $O(1)$ de tokens siguientes válidos. |
| CFG | Gramática libre de contexto | Gramática que maneja la recursión; más lenta pero más expresiva que el FSM. |
| Orden de los campos del esquema | ¿Importa? | Sí — el primer campo compromete; pon siempre el razonamiento antes de la respuesta. |
| Guided decoding | El nombre que usa vLLM | El mismo concepto, integrado en el servidor de inferencia. |
| Modo JSON | La versión temprana de OpenAI | Garantiza la sintaxis JSON; NO garantiza que coincida con el esquema. |

## Lecturas adicionales

- [Willard, Louf (2023). Efficient Guided Generation for LLMs](https://arxiv.org/abs/2307.09702) — el artículo de Outlines.
- [Artículo de XGrammar (2024)](https://arxiv.org/abs/2411.15100) — decodificación restringida rápida basada en CFG.
- [vLLM — Structured Outputs](https://docs.vllm.ai/en/latest/features/structured_outputs.html) — integración con el servidor de inferencia.
- [OpenAI — Structured Outputs guide](https://platform.openai.com/docs/guides/structured-outputs) — referencia de la API + advertencias.
- [Biblioteca Instructor](https://python.useinstructor.com/) — Pydantic + reintentos entre proveedores.
- [JSONSchemaBench (2025)](https://arxiv.org/abs/2501.10868) — benchmarking de 6 frameworks de decodificación restringida.