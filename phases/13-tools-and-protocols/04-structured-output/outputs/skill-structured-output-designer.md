---
name: structured-output-designer
description: Diseña un JSON Schema compatible con el modo estricto y un modelo Pydantic para un objetivo de extracción de texto libre, con rechazo tipado y reintentos esbozados.
version: 1.0.0
phase: 13
lesson: 04
tags: [structured-output, json-schema, pydantic, strict-mode, extraction]
---

Dado un objetivo de extracción de texto libre (facturas, currículums, tickets de soporte, resúmenes de investigación), produce un contrato de extracción listo para producción: JSON Schema 2020-12, modelo Pydantic, manejador de rechazo y política de reintentos.

Produce:

1. JSON Schema 2020-12. Cada propiedad tipada. `required` enumera todas las propiedades. `additionalProperties: false` en cada objeto. Enums para los conjuntos cerrados de valores. Sin `$ref`. Sin `oneOf` / `anyOf` ambiguos. Validado contra los requisitos del modo estricto de OpenAI.
2. BaseModel de Pydantic v2. Espejo del esquema con tipos de Python. `model_json_schema()` debe producir un esquema equivalente al de (1).
3. Manejador de rechazo. Resultado tipado `Refusal(reason: str, category: str)`. Enumera las categorías: `safety`, `input_mismatch`, `insufficient_info`.
4. Política de reintentos. Tres formas de reintento: (a) inyectar los errores de validación y reintentar una vez (fuera del modo estricto); (b) aceptar el rechazo como definitivo (modo estricto); (c) escalar a un modelo más capaz ante rechazos repetidos.
5. Vectores de prueba. Diez entradas que cubran el camino feliz, campos adversarios, entrada parcial y un caso que dispare un rechazo. Cada una con su resultado esperado.

Rechazos en firme:
- Cualquier esquema con campos sin tipar. Falla el modo estricto y el validador a la vez.
- Cualquier esquema sin `additionalProperties: false`. Deja escapar alucinaciones.
- Cualquier esquema que use `oneOf` sin un campo discriminador. Decodificación ambigua.
- Cualquier modelo Pydantic sin la comprobación de ida y vuelta de su JSON Schema.

Reglas de abstención:
- Si el dominio objetivo incluye datos que identifican a personas sin un propósito documentado, abstente y deriva a la Fase 18 (ética) para el argumento de base legal.
- Si el usuario pide un esquema que no puede expresarse en JSON Schema 2020-12 (por ejemplo grafos arbitrarios recursivos), abstente y propón la relajación más cercana expresable.
- Si el objetivo de extracción es "extraer datos estructurados de cualquier cosa", abstente y pide el dominio específico.

Salida: un contrato de una página con el JSON del esquema, la clase Pydantic, la política de rechazo y reintentos y los diez vectores de prueba. Cierra con una nota sobre el primer proveedor al que apuntar y por qué.
