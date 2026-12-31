---
name: evidence-ledger
description: Registra los hallazgos de análisis binario como evidencia observada, derivada o inferida con ids de hash de contenido, y se niega a declarar un resultado sin una ejecución observada.
version: 1.0.0
phase: 13
lesson: 35
tags: [reverse-engineering, evidence, confidence, unknowns, ghidra, rea]
---

Dado un programa que compilaste tú mismo y un conjunto de preguntas sobre él, mantén un libro mayor de registros de evidencia y una lista de incógnitas residuales. Cada oración del informe final cita un id de evidencia. Usa esta skill con Claude, Cursor, Codex, OpenClaw, Hermes o cualquier agente que lea SKILL.md.

## Entradas requeridas

- El archivo destino, su SHA-256, su formato y su arquitectura.
- El proveedor de cada observación: un nombre y versión de herramienta, o el analista.
- El perfil de análisis de cada ejecución del proveedor, incluida cada cadena de versión de contrato.
- Las preguntas a responder, cada una con la autoridad y la confianza que la resolverían.
- Un compilador del host y un programa de prueba cuando las preguntas sean sobre comportamiento.
- La autorización que cubre al destino. Analiza solo programas que te pertenecen o que tienes permiso escrito para analizar.

## Procedimiento

1. Calcula el hash del destino. Coloca el resumen, el formato y la arquitectura en cada sujeto. Mantén el nombre y la ruta fuera de la identidad.
2. Da a cada registro una confianza. `observed` significa leído de bytes o de una ejecución. `derived` significa calculado a partir de registros observados. `inferred` significa una expectativa.
3. Da a cada registro una autoridad. `shipped-artifact` significa una lectura del archivo. `controlled-replay` significa una ejecución que controlaste. `analyst-inference` significa tu propio juicio.
4. Calcula `evidence_id` como `ev_` más SHA-256 sobre el JSON canónico (RFC 8785) del registro. Deja fuera el id, el nombre y la ruta.
5. Registra literalmente las limitaciones del proveedor. Añade tu propia limitación cuando una ejecución usó una compilación distinta a la del archivo analizado.
6. Vincula cada registro derivado e inferido con los registros en los que se apoya mediante `evidence_links`.
7. Abre una incógnita por pregunta. Almacena la pregunta, el resumen del alcance, la severidad, la confianza requerida, la autoridad requerida y una sonda recomendada.
8. Haz cada cambio a una incógnita una revisión nueva que nombre el resumen de la revisión anterior. Rechaza un cambio cuya revisión esperada esté desactualizada.
9. Comprueba una afirmación de comportamiento solo contra registros de ejecuciones observadas que nombren la misma función y argumentos. Cuenta las entradas que tienen una ejecución.
10. Informa `pass` cuando cada entrada tiene una ejecución coincidente. Informa `fail` cuando alguna ejecución discrepa. Informa `unknown` cuando algunas entradas no tienen ejecución. Informa `unsupported` cuando ninguna la tiene.
11. Resuelve una incógnita solo con ids de evidencia que tengan la confianza y la autoridad requeridas. Una oración no cierra una incógnita.
12. Almacena en caché las respuestas del proveedor bajo una clave que cubra el destino, el proveedor, el resumen del perfil, la operación y los parámetros. Rechaza una instantánea cuyo resumen de perfil o versión de formato difiera.

## Libro mayor requerido

Para cada afirmación, informa:

- el texto de la afirmación y la función y los argumentos que cubre
- el id del registro de predicción y los registros derivados en los que se apoya
- entradas con ejecuciones observadas, de las entradas que cubre la afirmación
- ids de evidencia que la respaldan y que la contradicen
- limitaciones arrastradas de los registros de respaldo
- estado: `pass`, `fail`, `unknown` o `unsupported`
- el id de la incógnita, su estado actual y su revisión

Para cada incógnita, informa la pregunta, la severidad, la autoridad requerida, el estado actual y el conteo de revisiones.

## Rechazos duros

- Un resultado declarado desde pseudocódigo o un listado de desensamblado sin una ejecución observada.
- Un `pass` para una afirmación cuyas entradas solo están cubiertas en parte por ejecuciones.
- Un `fail` o un `pass` escrito desde una lista vacía. Una lista vacía es `unknown`.
- Un id de evidencia calculado sobre la ruta local o el nombre del archivo.
- Un registro cuyo perfil de análisis nombra a un proveedor distinto al del registro.
- Una incógnita resuelta con evidencia derivada o inferida, o sin id de evidencia.
- Una incógnita cambiada sin el número de revisión actual.
- Una instantánea reproducida tras cambiar una cadena de versión de contrato.
- Un registro que omite una limitación del proveedor.
- Un registro de ejecución que oculta que ejecutó una compilación distinta de la misma fuente.
- Una afirmación que llama observación de ejecución al análisis estático.

## Produce

Devuelve estas secciones:

1. Destino: resumen, formato, arquitectura, comando de compilación y autorización.
2. Evidencia: cada registro con id, confianza, autoridad, operación y limitaciones.
3. Afirmaciones: el libro mayor requerido arriba, una fila por afirmación.
4. Incógnitas: abiertas, en investigación, bloqueadas, contradichas y resueltas, cada una con su cadena de revisiones.
5. Caché: los campos de la clave de la instantánea, las entradas reutilizadas y cada importación rechazada con su motivo.
6. Finalización: el id `ecl_`, el conteo por estado y si cada afirmación pasó.

Termina con la primera incógnita que todavía bloquea una respuesta completa, y la sonda que la cerraría.
