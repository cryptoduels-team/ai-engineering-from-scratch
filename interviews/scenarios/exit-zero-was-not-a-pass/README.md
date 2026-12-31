---
id: exit-zero-was-not-a-pass
title: An exit code of zero that was not a pass
card: scenarios
kind: incident
level: 4
roles: [ai-evaluation-reliability-engineer, agentic-ai-engineer]
rounds: [debugging, design-review, system-design]
tags: [evidence, bundles, ci, reverse-engineering, unknowns]
minutes: 30
lessons: [phases/14-agent-engineering/26-failure-modes-agentic]
manuals: []
practice: []
cheatsheet: []
related: [scenarios/an-empty-list-is-not-none, scenarios/plausible-is-not-equal]
updated: 2026-11-03
system:
  version: rea 6.7.0 at 27dc42d with the Ghidra provider
  model: no model; the fixtures are the ledger binaries built at -O1 and -O2
  hardware: un Mac aarch64
source:
  - manuals/reverse-engineering-101/capture/out/00-commands.txt
  - manuals/reverse-engineering-101/capture/out/14-compare-bundles.json
  - manuals/reverse-engineering-101/capture/out/12-evidence-export.txt
  - manuals/reverse-engineering-101/capture/out/13-evidence-import.json
  - manuals/reverse-engineering-101/capture/out/13-evidence-import-rea-6.5.0.json
  - manuals/reverse-engineering-101/capture/out/11-bundles.txt
  - manuals/reverse-engineering-101/sections/5-5-compare-and-compare-functions.md
  - manuals/reverse-engineering-101/sections/5-4-evidence-bundles-export-and-import.md
  - manuals/reverse-engineering-101/sections/r-3-errors.md
---

## Situación

Un equipo guarda Evidence bundles de un binary shipped en version control. Un job nocturno analiza el build actual con rea, exporta un bundle, corre `rea compare` contra el bundle de la noche anterior, y publica "no change" en el canal del equipo cuando el comando sale con 0. Ha publicado "no change" cada noche durante tres semanas. Luego un release salió con un nivel de optimización diferente, y el job aún publicó "no change". Un reviewer abrió los dos bundles a mano y encontró que no un solo record era compartido entre ellos.

Dos cosas más salieron mal en la misma semana. El job también guarda un digest de cada archivo de bundle para detectar ediciones, y la exportación de un compañero de los mismos records produjo un digest diferente. Y después del upgrade desde el release 6.5.0, un bundle archivado que nadie había tocado fue rechazado en la importación. Te piden que digas qué midió el job durante tres semanas y que lo rediseñes.

## Evidencia

- [los comandos de importación y comparación con sus exit codes](evidence/the-three-commands.txt)
- [la cabecera del resultado de compare](evidence/compare-status-and-summary.txt)
- [el primero de los diez cambios](evidence/one-unresolved-record.txt)
- [la limitación al final del resultado](evidence/the-closing-limitation.txt)
- [la exportación MCP y la exportación CLI de los mismos records](evidence/two-exports-one-content.txt)
- [los conteos de importación del bundle que escribió este release](evidence/import-of-the-current-bundle.txt)
- [la importación del bundle que escribió el release viejo](evidence/old-bundle-refused.txt)

## Preguntas

1. El comando de comparación salió con 0 sobre dos bundles sin ningún record en común. ¿Qué leyó el job, y qué debería haber leído?
2. Cada cambio está clasificado `unknown` con el kind `unresolved_branch`, y `records_removed` es 0. ¿Por qué rea no llama removal a un record que está solo de un lado?
3. Dos exportaciones de los mismos ocho records tienen digests y conteos de bytes diferentes. ¿Qué digest corresponde guardar en el archivo, y cómo chequeas que dos archivos contienen la misma evidencia?
4. El bundle viejo fue rechazado con `retryable: false`. ¿Qué record falló, por qué ese, y qué hace el equipo con la evidencia que guardó bajo el release viejo?
5. Escribe la regla de agregación para el job nocturno, y di qué herramienta responde la pregunta que intentaba hacer.

## Recorrido

1. **Lee los exit codes contra los resultados.** El registro del comando muestra `rea compare` con exit 0. La importación del bundle actual también sale con 0. Solo la importación del bundle viejo sale con 1. Un exit cero de `rea compare` significa que la comparación corrió, no que encontró dos sets iguales. El job trató el status del proceso como el veredicto y nunca parseó la salida.
2. **Lee el status y el summary.** El resultado dice `status: "unknown"`. Cada contador `records_` es 0, y `unresolved` es 10. Así que los dos bundles no comparten ningún record, nada fue clasificado como unchanged, y nada fue clasificado como changed tampoco. El mensaje "no change" del job describía una comparación que no comparó nada.
3. **Lee un cambio.** El primer cambio tiene un id del lado derecho y un lado izquierdo vacío. Su clasificación es `unknown` y su kind de conclusión es `unresolved_branch`. La limitación sobre el cambio dice que un bundle no tiene marcador de completitud de inventario, así que la membresía de un solo lado puede reflejar un capture incompleto. rea no puede distinguir un record que fue removido de un record que nunca fue capturado en ese lado, porque el formato del bundle no dice si un capture fue completo.
4. **Lee la limitación de cierre.** La misma sentencia cierra todo el resultado: la membresía de un solo lado permanece unknown. Los dos bundles fueron hechos desde dos builds. Ningún `evidence_id` puede coincidir a través de ellos, porque el id es un hash del contenido semántico del record y el contenido describe un archivo diferente. `rea compare` responde "qué cambió en este set de evidencia" para dos bundles de un build. Para dos builds la pregunta va a `compare_functions`, una función a la vez.
5. **Lee las dos exportaciones.** La exportación MCP y la exportación CLI contienen el mismo contenido JSON y bytes diferentes: 178398 contra 178397 bytes. El byte único es el newline que el capture kit añadió a su copia. El digest canónico es el de `rea evidence-export`, y el resultado de compare nombra ese digest como su digest del bundle izquierdo. Un job que compara digests de archivo debe canonicalizar ambos archivos primero, o comparar el contenido JSON.
6. **Lee las dos importaciones.** La importación del bundle actual reporta 8 importados de 8. La importación del bundle viejo se detiene con `evidence_integrity_mismatch` en `records.3.evidence_id` y `retryable: false`. Los bytes son los bytes que escribió el release viejo. La regla de hash cambió: el release actual incluye un `relationship_coverage` `null` en la identidad de un record, y el release viejo lo dejaba fuera. Los records 0 a 2 son dossiers con un objeto de coverage, así que sus ids aún verifican. El record 3 es el primer record sin coverage, así que es el primer id que falla.

## Resolución

Durante tres semanas el job midió si `rea compare` podía arrancar. Nunca leyó el status. El rediseño lee el JSON y aplica una regla: un resultado con status `unknown`, o con `unresolved` arriba de 0, no es un pass, y el mensaje nombra el conteo. Un `pass` requiere status `unchanged` con cada record clasificado. El job compara bundles de un build solo. Cuando el build cambia, abre ambos builds y llama `compare_functions` para cada función de interés, y lee las ocho dimensiones de cada record, como el manual muestra para `_percent_change` y `_total`.

El archivo guarda el digest canónico de `rea evidence-export` junto a cada bundle, y la versión de rea que lo escribió. El equipo no migra evidencia guardada. Para los bundles viejos mantiene el release viejo disponible para leerlos, y regenera la evidencia que aún necesita con el release actual. La primera ejecución nocturna después del cambio publicó un resultado con `unresolved: 10` y una marca roja, que es lo que los dos builds merecían.

## Desvíos

- "Exit 0 significa que la comparación pasó." El exit code dice que el comando completó. El veredicto está en `status`, y aquí era `unknown`.
- "Diez records unresolved del derecho y ninguno del izquierdo significa que diez records fueron añadidos." Un bundle no lleva marcador de completitud, así que rea no puede decir si el lado izquierdo fue capturado completamente. Dice unknown, y tú también debes.
- "Arregla el bundle viejo recomputando los ids e importándolo." El rechazo no es retryable, y rea no migra evidencia. Un id que computes tú mismo ya no es evidencia que la herramienta escribió.
- "Compara los digests de archivo para detectar un cambio." Dos exportaciones válidas de los mismos records diferían en un newline final. Compara digests canónicos o contenido JSON.

## Generaliza

Una herramienta que puede decir "no sé" necesita un lector que pueda oírla. Cualquier pipeline que convierte un resultado en pass o fail debe leer el campo que lleva el veredicto y tratar todo valor distinto de pass como no-pass, incluido unknown, unresolved y skipped. Registra la versión de la herramienta junto a cada artifact que escribió, porque las reglas de identidad de un formato pueden cambiar entre releases, y compara formas canónicas, nunca archivos crudos.

## Enseñado en

La [página de compare de Reverse Engineering 101](../../../manuals/reverse-engineering-101/sections/5-5-compare-and-compare-functions.md#rea-compare-sobre-dos-bundles) lee este resultado, la [página de bundles](../../../manuals/reverse-engineering-101/sections/5-4-evidence-bundles-export-and-import.md#a-bundle-from-an-earlier-release) explica las dos exportaciones y la importación rechazada, la [referencia de errores](../../../manuals/reverse-engineering-101/sections/r-3-errors.md#códigos-que-no-son-errores) lista los resultados que rechazan una conclusión y salen con 0, y la [lección de failure modes](../../../phases/14-agent-engineering/26-failure-modes-agentic/) muestra por qué un pipeline que solo etiqueta crashes pierde la mayoría de los fallos.