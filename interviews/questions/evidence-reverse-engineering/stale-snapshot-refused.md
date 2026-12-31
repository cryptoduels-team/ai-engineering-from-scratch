---
id: stale-snapshot-refused
title: profile_mismatch after an upgrade and a rename
card: evidence-reverse-engineering
kind: debug
level: 2
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer, ai-data-engineer]
rounds: [debugging, system-design]
tags: [reverse-engineering, cache, snapshot, analysis-profile, invalidation]
minutes: 8
lessons: [phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns]
manuals: [reverse-engineering-101#s-snapshots-and-the-answer-cache]
practice: []
cheatsheet: [reverse-engineering]
related: [evidence-reverse-engineering/evidence-id-excludes-the-path]
updated: 2026-11-03
---

Tras una actualización de herramienta, una llamada a `open_binary` con el snapshot guardado responde `profile_mismatch`, aunque el SHA-256 del objetivo y el proveedor están sin cambio. Esa misma mañana un compañero renombró una función, y más tarde `close_binary` con una ruta de snapshot falló con "Analysis snapshots are unavailable because analysis metadata may have changed". Explica ambos rechazos, y di qué es y qué no es un snapshot.

## Respuesta corta

La llave de caché es el string `query_` más un SHA-256 sobre la identidad del objetivo, el binding, la operación y los parámetros, y el binding incluye el digest del perfil de análisis sobre 25 strings de versión de parámetros; la actualización movió dos de esos valores, así que el digest cambió y ninguna entrada guardada puede coincidir, lo cual la importación reporta como `profile_mismatch`. Un rename es una llamada mutante, y la sesión vacía la caché y fija un flag antes de que la llamada se despache, incluso cuando la respuesta falla, porque una respuesta fallida no puede probar que la escritura nunca llegó al provider, así que el export se rechaza y la salida es exportar el bundle de evidencia, cerrar sin snapshot, y re-abrir. Un snapshot es un archivo de respuestas exactas del pasado más su bundle de evidencia, no una base de datos del proveedor guardada.

## Respuesta completa

### Tres cosas llamadas snapshot

El snapshot del objetivo es la copia privada que el launcher importa en solo-lectura y borra al cerrar; nada del análisis sobrevive a él, y cada sesión nueva importa el objetivo de nuevo. La caché de snapshots de análisis en memoria sostiene hasta 10,000 entradas para una identidad de objetivo. El archivo snapshot es lo que `close_binary` escribe y `open_binary` lee: la identidad del objetivo, el binding del proveedor, las entradas de caché y el bundle de evidencia de la sesión. Solo una consulta exacta que califique puede reusar un resultado, y una consulta nueva o en vivo aun inicia el proveedor.

### Qué califica y cómo se ve un hit

Una llamada califica cuando su operación no es stateful, nombra su documento o dirección donde se sobreentiende uno, no declara mutación de artefacto, y trae una política de caché de `snapshot`. Un hit regresa sin tocar el proveedor y agrega una limitation: "Loaded from a local REA analysis snapshot; this call did not re-run the provider." El registro reenviado se re-liga a la ruta del objetivo abierto y conserva su `evidence_id`, porque la ruta está fuera del hash. Las mediciones de la lección hacen el punto: una primera query tomó 8.6 s con una importación fresca, una consulta diferente contra el mismo snapshot tomó 8.5 s porque fue un miss, y una repetición tomó 2.1 s y devolvió el registro idéntico con el id idéntico.

### La carga es una comprobación completa

Las entradas deben estar en orden canónico de id, cada consulta id se recalcula y debe coincidir, ningún id aparece dos veces, y toda entrada debe tener un registro de evidencia en el bundle con el mismo perfil y resultado. Un registro de bundle para otro objetivo falla todo el archivo. La escritura es atómica y solo del dueño.

### Por qué importa el orden de la invalidación

La release actual invalida y luego llama al provider; una release anterior invalidaba solo después de una llamada exitosa. La documentación enuncia la regla: una escritura de metadata limpia la caché de la sesión activa incluso cuando su respuesta falla, ya que el proveedor ya puede haber aplicado la escritura.

## Seguimientos

- **Nivel 2:** Cacheaste `analyze_function` para una función y luego preguntaste por otra. ¿Por qué un miss? Esperado: los parámetros son parte de la llave, así que solo la pregunta exactamente igual se reenvía.
- **Nivel 3:** ¿Por qué no invalidar después de que la llamada mutante tenga éxito? Esperado: una respuesta fallida no puede probar rollback, así que una caché conservada tras un fallo podría reenviar una respuesta sobre una base de datos que cambió.
- **Nivel 3:** ¿Cómo distingue un lector un registro reenviado de uno fresco? Esperado: la frase de limitation agregada que dice que el proveedor no se re-ejecutó.
- **Nivel 4:** ¿Cuál es la acción correcta tras el rechazo por la actualización? Esperado: corre el análisis de nuevo bajo el nuevo perfil y conserva el bundle viejo como evidencia sobre un contrato viejo; nunca edites el digest para forzar una coincidencia.

## Respuestas incorrectas

- "Un snapshot es un proyecto guardado; reábrelo." Contiene respuestas a preguntas pasadas, y el proyecto se borra al cerrar.
- "Parchea el digest del perfil para que las entradas viejas coincidan." El digest nombra el contrato bajo el cual se produjeron las respuestas; una coincidencia forzada reenvía respuestas de un contrato cambiado.
- "Un rename es metadata, así que las respuestas cacheadas siguen válidas." Un rename es una llamada mutante; la caché se vacía antes del despacho y el export se rechaza.

## Enseñado en

La [sección de snapshots](../../../manuals/reverse-engineering-101/sections/5-3-snapshots-and-the-answer-cache.md) da la llave, las reglas de calificación y el orden de invalidación, y la [lección de evidencia](../../../phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns/) construye la misma cache y rechaza una versión de perfil incrementada.