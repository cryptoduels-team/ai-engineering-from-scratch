---
description: Una referencia de una página para el objetivo de auditabilidad del dominio "Security and Governance" de MCPA: diseña auditabilidad y observabilidad para que la actividad del protocolo pueda trazarse, atribuirse y revisarse. Alineada a MCP 2026-07-28.
---

# Resumen de campos de auditoría y telemetría

Una referencia de una página para el objetivo de auditabilidad del dominio "Security and Governance" de MCPA: diseña auditabilidad y observabilidad para que la actividad del protocolo pueda trazarse, atribuirse y revisarse. Alineada a MCP 2026-07-28.

## Estructura de campos de traceparent

`traceparent` son cuatro segmentos separados por guiones, siempre hexadecimal en minúsculas, de longitudes fijas, transportados en `_meta` como la única excepción a la regla del prefijo DNS inverso (SEP-414):

| Segmento | Longitud | Significado |
|----------|----------|-------------|
| version | 2 caracteres hex | Versión del formato, `00` en uso actual |
| trace id | 32 caracteres hex | Nombra la operación completa; constante en cada salto |
| parent id | 16 caracteres hex | Nombra un tramo; se emite un valor nuevo en cada salto |
| flags | 2 caracteres hex | Banderas de bits, como si la traza se muestrea |

Un trace id o parent id todo ceros es inválido y debe rechazarse. `tracestate` (estado del proveedor) y `baggage` (contexto definido por el usuario) son claves de `_meta` aparte que viajan junto a `traceparent`; los servidores de esta lección reenvían ambos sin cambios en cada salto.

## Derivar un tramo hijo

Conserva el trace id y emite un parent id nuevo antes de hacer cualquier llamada a otro servicio:

```python
def child_traceparent(value):
    parsed = parse_traceparent(value)
    return make_traceparent(parsed["trace_id"], new_span_id(), sampled=parsed["flags"] != "00")
```

## Los cinco campos de una entrada de auditoría

| Campo | Origen | Nunca uses |
|-------|--------|-----------|
| who | El principal autenticado al que resuelve una credencial validada | `clientInfo.name` (autodeclarado, solo visualización) |
| what | Método, nombre de herramienta, argumentos con los campos marcados redactados | El valor crudo y sin redactar del argumento |
| when | Una marca de tiempo tomada al escribir la entrada | Una declaración de hora provista por el cliente |
| canal del resultado | complete, isError o protocol_error, el que la llamada haya tenido al terminar | Colapsar todos los desenlaces en un estado genérico |
| correlación | Id de petición (este salto) más trace id (la operación completa) | Solo el id de petición a través de una frontera de servicio |

## Regla de redacción

Una herramienta se registra con un conjunto de nombres de campo de argumento marcados. Antes de crear una entrada, el valor de cada campo marcado se sustituye por un marcador fijo. Esto ocurre antes de escribir la entrada y antes de calcular su hash, así que el valor crudo nunca existe en el registro duradero, en sus copias de seguridad ni en el cálculo del hash. El handler de la herramienta sigue recibiendo el valor real; solo se redacta la copia de la traza de auditoría. Cada servidor aplica su propia política de redacción a su propio registro, de forma independiente.

## Verificación de la cadena de hashes, como procedimiento

1. Empieza con un valor de génesis como hash previo esperado.
2. Para cada entrada en orden: confirma que su `prev_hash` almacenado es igual al hash previo esperado; recalcula su digest a partir de sus propios campos almacenados y confirma que coincide con su `hash` almacenado; luego fija el hash previo esperado en el `hash` de esta entrada y continúa.
3. Una cadena limpia termina con todas las entradas comprobadas. Una cadena manipulada se detiene en la primera entrada cuyo hash almacenado ya no coincide con su contenido, o, si el atacante también parcheó el hash de esa entrada, en la siguiente, porque el `prev_hash` de esta sigue apuntando al valor original.

Esto es evidencia de manipulación, no prevención: nada impide escribir en el almacenamiento subyacente, pero una edición no puede volverse invisible sin reescribir en orden todas las entradas posteriores.

## Por qué clientInfo nunca puede ser el who

`clientInfo` y `serverInfo` los autoinforma quien los envía y nunca los verifica el protocolo. La especificación dice que las implementaciones no deben confiar en ellos para decisiones de seguridad. Un registro de auditoría que usara `clientInfo.name` como campo who dejaría que cualquier llamador eligiera su propio nombre en el registro frente al que se le hace rendir cuentas, lo que arruina el propósito del registro antes siquiera de escribirse.

## Correlacionar a través de un salto

Dos servidores en la misma operación mantienen dos cadenas de hashes separadas. No hay un registro compartido ni se exige que el id de petición de un servidor coincida con el de otro para la misma operación; cada salto emite el suyo. El único valor garantizado como idéntico en ambos lados de un salto es el trace id, así que es a lo que un revisor, o un backend de trazado, se une para reconstruir la ruta completa de una operación a través de cada servicio que tocó.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 3, 11 y 13.
