# Registro de herramientas con validación de esquemas

> Una herramienta que el agente no puede validar es una herramienta que el agente no puede llamar. Construye el registro y el verificador de esquemas antes de construir las herramientas.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Lecciones 01-07 de la Fase 13, lección 01 de la Fase 14
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje
- Mantener un registro tipado de nombre de herramienta → esquema → handler que el dispatcher pueda consultar una vez y en el que confiar después.
- Implementar un subconjunto de JSON Schema 2020-12 que cubra las keywords que el noventa por ciento de las llamadas a herramientas usan realmente.
- Devolver rutas de error precisas con forma de JSON Pointer para que el modelo pueda autocorregirse en un solo viaje de ida y vuelta.
- Rechazar el re-registro sin override explícito, ya que las sobreescrituras silenciosas son la forma en que los catálogos de herramientas en producción se degradan.
- Mantener el validador puro (sin I/O, sin tiempo, sin globales) para poder volver a ejecutarlo sobre un log de replay.

```figure
cf-registry-validate
```

## Por qué el registro va antes que la herramienta

Un agente de código en 2026 tiene más herramientas registradas de las que el modelo puede cubrir en una sola ventana de contexto. Un harness no trivial registrará doscientas herramientas y expondrá de diez a cuarenta en cada turno. El registro es la fuente de verdad para "qué herramientas existen", "qué forma tienen sus argumentos" y "qué handler llamo". Una vez fijadas esas tres respuestas, el resto del harness puede dejar de adivinar.

El error que estamos evitando es entregar handlers sin esquemas, o entregar esquemas sin validación. Ambas cosas son habituales. Ambas convierten la siguiente capa (el dispatcher en la lección veintitrés) en un juego de adivinanzas cuyo único modo de fallo es un stack trace proveniente del handler.

## Cómo es un record de herramienta

```text
ToolRecord
  name        : str          (único, segmentos alfanuméricos en minúsculas y guion bajo separados por puntos, p. ej., snake_case.segment.case)
  description : str          (una línea, se muestra al modelo)
  schema      : dict         (subconjunto de JSON Schema 2020-12)
  handler     : Callable     (async o sync, devuelve Any)
  idempotent  : bool         (el dispatcher lo usa para decisiones de reintento)
  timeout_ms  : int          (anula el valor por defecto del dispatcher por herramienta)
```

El esquema es el único campo que el validador toca. El handler es opaco para él. Los separamos a propósito. El esquema es datos. El handler es código. Mezclarlos te tienta a poner lógica de validación dentro del handler, que es justo el bug que queremos evitar.

## El subconjunto de JSON Schema 2020-12

La especificación completa de 2020-12 es un documento extenso. Necesitamos ocho keywords.

```text
type           string / number / integer / boolean / object / array / null
properties     mapa de nombre de propiedad -> schema
required       lista de nombres de propiedad
enum           lista de valores primitivos permitidos
minLength      entero, se aplica a strings
maxLength      entero, se aplica a strings
pattern        regex compatible con ECMA-262, se aplica a strings
items          schema aplicado a cada elemento del array
```

Eso basta para cubrir lo que una API de herramientas necesita realmente. Las keywords que no añadimos (oneOf, anyOf, allOf, $ref, condicionales) son válidas en esquemas de producción pero convierten el validador en un walker de árbol con ciclos. Estamos construyendo un registro, no un motor de JSON Schema.

## Rutas de error con JSON Pointer

Cuando la validación falla, el validador devuelve una lista de errores. Cada error lleva una ruta JSON Pointer dentro del input. Un puntero es una secuencia de nombres de propiedad e índices de array prefijada por una barra.

```text
{"a": {"b": [1, 2, "x"]}}
                    ^
                    /a/b/2
```

El modelo lee las rutas de error mejor de lo que lee frases. Si un esquema exige `args.user.email` y el modelo pasó un entero, el error debería ser `/user/email` con `expected_type: string`. El modelo lo corrige en la siguiente llamada sin una ronda de lenguaje natural.

## Registro y override

`register(name, schema, handler, **opts)` rechaza el re-registro por defecto. Quien llama debe pasar `override=True` para reemplazar. Esto es higiene operativa. Que dos partes de la base de código registren en silencio el mismo nombre de herramienta es el tipo de bug que toma una semana encontrar en producción.

El registro expone tres métodos de lectura. `get(name)` devuelve el record o lanza una excepción. `validate(name, args)` devuelve `Ok` o una lista de errores. `names()` devuelve los nombres de las herramientas en orden de registro.

## Qué es el validador y qué no es

Es un único pase sobre el árbol de esquemas, recursivo. Es puro. No llama a handlers. No coerciona tipos (un string `"42"` no pasa un esquema number). No trunca en silencio.

No es un límite de seguridad. Un handler malicioso puede seguir portándose mal después de que la validación pase. El dispatcher de la lección veintitrés añade capas de timeout y sandbox. El registro añade la forma.

## Forma

```mermaid
flowchart TD
    code[your code]
    reg[ToolRegistry<br/>name<br/>schema<br/>handler<br/>timeout]
    out[Correcto o lista de errores]
    code -->|register name, <br/>schema, handler| reg
    reg -->|validate args| out
```

## Cómo leer el código

`code/main.py` define `ToolRegistry`, `ToolRecord`, `ValidationError` y las ocho funciones del validador. El validador despacha según `schema["type"]` (o trata un esquema con `enum` como una comprobación de enum sin tipo). Cada validador de tipo devuelve o una lista vacía o una lista de `ValidationError`. El walker de nivel superior concatena los errores y antepone segmentos de ruta a medida que desciende.

`code/tests/test_registry.py` cubre el registro, el override, la validación con éxito, la validación con fallo y rutas, y cada keyword del subconjunto.

## Para ir más allá

Las dos extensiones que querrás una vez asimilada esta lección son la resolución de `$ref` contra un bloque local de definitions, y `additionalProperties: false` para forma estricta. Ambas son pequeñas. Ambas se añaden con frecuencia a medida que el catálogo de herramientas supera las cincuenta herramientas. Las dejamos fuera de la lección para mantener el archivo legible en una sola lectura.

La siguiente lección (veintidós) construye el transporte JSON-RPC stdio que expone este registro a un cliente de modelo. La lección posterior (veintitrés) envuelve ambos tras un dispatcher con timeouts y reintentos.