---
id: evidence-id-excludes-the-path
title: Same id on two machines, refused after one deleted line
card: evidence-reverse-engineering
kind: concept
level: 2
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer, ai-data-engineer]
rounds: [screen, debugging]
tags: [reverse-engineering, evidence, content-hash, canonical-json, integrity]
minutes: 8
lessons: [phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns]
manuals: [reverse-engineering-101#s-the-evidence-record, reverse-engineering-101#s-ref-errors]
practice: []
cheatsheet: [reverse-engineering]
related: [evidence-reverse-engineering/observed-derived-inferred]
updated: 2026-11-03
---

Dos máquinas analizan el mismo objeto en carpetas diferentes y obtienen el mismo id `ev_`. Un compañero copia un registro, borra una frase de limitation para acortarlo, y el archivo ya no importa. Después un bundle intacto escrito por una release más antigua falla del mismo modo. Explica los tres resultados desde la regla del id.

## Respuesta corta

El id es un hash de contenido: `ev_` más un SHA-256 sobre el JSON canónico RFC 8785 de una proyección del registro, donde la proyección conserva el `digest`, `format` y `architecture` del sujeto, descarta `name` y `local_path`, y calcula el hash de todo lo demás, `raw_result` y toda limitation incluida. Así que un archivo movido conserva su id, una limitation eliminada cambia el contenido y el validador lo rechaza con "Evidence semantic identifier does not match its record", y el bundle más antiguo falla porque la regla del id misma se movió: la release más antigua dejaba fuera del hash un `relationship_coverage` en `null` y la actual lo calcula el hash de, así que el primer registro con cobertura `null` falla con `evidence_integrity_mismatch`. La evidencia guardada no se migra; regénerala con la release que corras.

## Respuesta completa

### La receta

El JSON canónico ordena las llaves de los objetos, quita el whitespace y fija las formas de números y strings. Para registros cuyos números son enteros, un `json.dumps` de la librería estándar con llaves ordenadas y separadores compactos produce los mismos bytes, y por eso unas cuantas líneas de Python o Node recalculan todo id capturado. Los floats son rechazados antes de calcular el hash de, porque la forma canónica y el runtime del lenguaje pueden imprimirlos diferente. El digest del perfil de análisis es un SHA-256 separado sobre `{provider, parameters}`, y un perfil cuyo provider difiere del proveedor del registro es rechazado.

### Qué está adentro y qué está afuera

Una ruta en `subject` está fuera del hash. Una ruta en cualquier otro lugar está adentro: dos archivos capturados no hicieron match porque el kit de captura enmascaró un directorio dentro de `normalized_result` y `locations`, así que un registro que lleva una ruta ahí obtiene un id diferente en cada máquina. Mantén las rutas fuera de results y locations en tus propios registros. Una limitation es contenido a propósito: eliminar una hace que el registro parezca más fuerte de lo que los hechos permiten, y un lector posterior no puede reparar eso, así que el id se rompe.

### Re-ligar sin re-hashear

Un registro puede mostrarse bajo una nueva ruta con un rebind que se rechaza cuando el digest, el format o la architecture difieren. El snapshot replay hace lo mismo cuando escribe la ruta del objetivo abierto en un registro guardado: el `evidence_id` no cambia, porque la ruta nunca estuvo en él.

### El envelope de error

Todo error tiene los mismos cinco campos: `code`, `category`, `message`, `retryable`, `remediation.action`, y `details` opcional. El bundle rechazado nombra el registro fallido por índice y dice qué campo falló. `invalid_request` es retryable con argumentos corregidos; `evidence_integrity_mismatch` no lo es.

## Seguimientos

- **Nivel 2:** ¿Por qué dejar la ruta fuera del hash del todo? Esperado: la misma observación de los mismos bytes debería llevar un solo id en cualquier máquina y en cualquier carpeta; la identidad pertenece al contenido, no a dónde está el archivo.
- **Nivel 3:** Un productor escribe una ruta absoluta en `locations`. ¿Qué pasa cuando un compañero importa el bundle? Esperado: el bundle intacto aún importa, porque la ruta guardada calcula el hash de al id guardado; pero la misma observación hecha en la máquina del compañero lleva su ruta y obtiene un id diferente, y cualquier edición que enmascare la ruta rompe el id. Locations guardan direcciones y rutas relativas de artefactos, no rutas del host.
- **Nivel 3:** ¿Por qué una limitation cuenta como contenido y no como comentario? Esperado: sin ella el registro reclama más de lo que hizo el proveedor, y nadie aguas abajo puede darse cuenta.
- **Nivel 4:** ¿Cómo manejas el bundle más antiguo? Esperado: regéneralo con la release actual, ya que la regla cambió y los ids no se migran; nunca parchees un id a mano.

## Respuestas incorrectas

- "Los ids son identificadores aleatorios asignados al escribir." Son hashes de contenido, y por eso dos máquinas coinciden.
- "Recorta las limitations para ahorrar tokens de contexto." Cada una se calcula el hash de. Un registro recortado con el viejo `evidence_id` es rechazado, y el lector pierde lo que el hecho no cubre.
- "Arregla el campo del id para que el bundle importe." El validador recalcula el hash desde el contenido, y un id parcheado sigue siendo un mismatch.

## Enseñado en

La [sección del registro de evidencia](../../../manuals/reverse-engineering-101/sections/5-1-the-evidence-record.md) da la proyección y un script que recalcula ids, la [referencia de errores](../../../manuals/reverse-engineering-101/sections/r-3-errors.md) muestra el bundle rechazado, y la [lección de evidencia](../../../phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns/) recalcula en Python cada hash registrado.