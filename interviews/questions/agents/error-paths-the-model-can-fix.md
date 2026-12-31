---
id: error-paths-the-model-can-fix
title: Read the registry, what the model gets back on a bad call
card: agents
kind: code-reading
level: 2
roles: [agentic-ai-engineer, ai-developer-relations-engineer]
rounds: [coding, screen]
tags: [tool-registry, json-schema, validation, json-pointer, self-correction]
minutes: 10
lessons: [phases/19-capstone-projects/21-tool-registry-schema-validation]
manuals: []
practice: [tool-call-parser]
cheatsheet: [tool-calling]
related: [agents/five-parts-of-an-agent-loop]
updated: 2026-11-03
---

Una herramienta está registrada con este schema, y el modelo envía los cuatro conjuntos de argumentos de abajo. Para cada uno, di qué devuelve el registro y por qué la forma de la respuesta importa al modelo.

```python
registry.register(
    name="db.get_user",
    schema={
        "type": "object",
        "required": ["id"],
        "properties": {
            "id": {"type": "integer"},
            "fields": {"type": "array", "items": {"type": "string", "enum": ["id", "name", "email"]}},
        },
    },
    handler=get_user,
)
cases = [
    {"id": 42, "fields": ["id", "name"]},
    {"id": "forty-two"},
    {"fields": ["id"]},
    {"id": 1, "fields": ["id", "phone"]},
]
```

## Respuesta corta

El primer caso pasa la validación y devuelve un resultado Ok. El segundo devuelve un error en `/id` con la keyword `type`, porque un string no es un integer y el validador nunca hace coerción. El tercero devuelve un error en `/id` con la keyword `required`, porque la propiedad falta. El cuarto devuelve un error en `/fields/1` con la keyword `enum`, porque `phone` no es un valor permitido, y el path apunta al elemento exacto para que el modelo pueda arreglar ese valor en la siguiente llamada.

## Respuesta completa

### El recorrido

El validador despacha según `type`. Para un objeto revisa `required` primero, y luego recorre cada propiedad que tiene un esquema. Para un array recorre cada elemento con el esquema `items` y agrega el índice al path. Un type mismatch detiene el recorrido en ese nodo y reporta un solo error, así que un tipo equivocado no produce una cascada de errores anidados debajo de él.

| Caso | Resultado | Path | Keyword |
|---|---|---|---|
| `{"id": 42, "fields": ["id", "name"]}` | `Ok` | | |
| `{"id": "forty-two"}` | un error | `/id` | `type` |
| `{"fields": ["id"]}` | un error | `/id` | `required` |
| `{"id": 1, "fields": ["id", "phone"]}` | un error | `/fields/1` | `enum` |

### Por qué el path es el producto

El modelo lee mejor un pointer que una oración. Un error que dice que el campo email esperaba un string, con el path `/user/email`, se arregla en un solo round trip. Un mensaje en prosa que dice que los argumentos eran inválidos cuesta un turno de adivinar. Los paths siguen la forma de JSON pointer: nombres de propiedades e índices de array separados por slash, con `~` y `/` escapados dentro de un segmento.

### Lo que el validador se niega a hacer

- No hace coerción. El string `"42"` falla un esquema integer o number. Un modelo que aprende que se aceptan strings los manda a todas partes.
- No llama al handler. El esquema son datos y el controlador es código, y mezclarlos pone la validación dentro de los controladores, donde se desvía.
- No es una frontera de seguridad. Un controlador puede comportarse mal después de que la validación pase. El dispatcher agrega timeouts y sandboxing. El registro agrega forma.

### Higiene de registro

`register` rechaza un nombre que ya está en la tabla a menos que quien hace la llamada pase `override=True`. Dos partes de un codebase registrando el mismo nombre es un bug que tarda una semana en encontrarse en producción, así que el valor predeterminado es lanzar un error.

## Preguntas de seguimiento

- **Nivel 2:** El modelo envía `{"id": true}`. ¿Qué pasa? Esperado: un error de tipo en `/id`, porque el validador trata un boolean como que no es un integer aunque el lenguaje lo aceptaría.
- **Nivel 2:** ¿Por qué el recorrido se corta en ese nodo al detectar un tipo equivocado? Esperado: los hijos no tienen sentido cuando el padre es del tipo equivocado, y un error claro vale más que una lista de errores causados por el mismo equivocación.
- **Nivel 3:** El esquema usa `oneOf`. ¿Qué hace `register`? Esperado: lanza un error, porque el registro soporta ocho keywords y rechaza cualquier cosa fuera del subset al momento del registro.
- **Nivel 3:** El catálogo pasa cincuenta herramientas y los esquemas empiezan a repetirse. ¿Qué dos extensiones agregas primero? Esperado: `$ref` contra un bloque local de definitions, y `additionalProperties: false` para una forma estricta.

## Respuestas equivocadas

- "Devuelve un solo mensaje que diga argumentos inválidos y deja que el modelo reintente." Un reintento sin un path es una adivinanza, y un path arregla la llamada en un solo round trip.
- "Haz coerción del string a número, porque la intención es clara." La coerción le enseña al modelo que el esquema es un consejo, y la siguiente llamada manda un string donde no existe coerción.
- "La validación hace que la herramienta sea segura de llamar." La validación revisa la forma, y el controlador aún puede comportarse mal, así que los tiempos de espera y el sandboxing pertenecen al dispatcher.

## Enseñado en

La [lección del tool registry](../../../phases/19-capstone-projects/21-tool-registry-schema-validation/) construye el registry, el validador de ocho keywords y los paths de pointer.