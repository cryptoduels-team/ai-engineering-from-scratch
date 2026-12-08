# AnalysisSnapshot y la cache de respuestas de coincidencia exacta

> Un snapshot guarda respuestas exactas bajo un query id bindeado al digest del objetivo y al digest del profile, y el dispatch de una llamada mutante apaga la cache.

La captura corrió `rea function fixtures/ledger-arm64-O1 NAME --provider ghidra` cuatro veces, una por función, y cada corrida tomó entre 7.9 y 9.0 segundos ([la captura](manuals/reverse-engineering-101/capture/out/00-commands.txt)). Cada corrida importó los mismos 33,872 bytes a un proyecto Ghidra nuevo y tiró el proyecto. Quieres que la segunda pregunta sobre el mismo archivo sea gratis. Al terminar esta sección puedes decir qué llamadas puede responder un snapshot y construir el query id a mano. También puedes predecir cuándo rea rechaza reproducir o guardar.

## Tres cosas llamadas snapshot

La palabra cubre tres cosas en rea, y solo una de ellas es una cache que puedes conservar.

**Target snapshot:** la copia privada de la entrada que el launcher de Ghidra importa con `-readOnly` y `-deleteProject`. Se borra cuando la sesión cierra, y nada del análisis sobrevive a ella. Cada sesión nueva del proveedor importa el objetivo otra vez a un proyecto temporal nuevo {{mcp Ghidra first-query deadlines and recovery}}.

**Analysis snapshot cache:** la tabla en memoria de una sesión, `AnalysisSnapshotCache`, que guarda hasta 10,000 entradas para una identidad de objetivo. Esta es la cache de la que trata esta sección.

**Snapshot file:** el archivo JSON que escribe `close_binary` y lee `open_binary`. Guarda la identidad del objetivo, el binding del proveedor, las entradas de la cache y el bundle de Evidence de la sesión. La documentación del CLI dice qué es y qué no es. Guarda observaciones en cache, no una base de datos de proveedor guardada. Solo una consulta exacta que califica puede reusar un resultado, y una consulta nueva o live aún puede iniciar el proveedor {{cli Save and reuse analysis snapshots}}.

## El query id

**Query id:** `query_` seguido del SHA-256 de un JSON canónico con cuatro cosas: objetivo, binding, operación y parámetros. El objetivo es la identidad sin path, `sha256`, `kind`, `format` y `architecture`. Un objetivo `raw-binary` también lleva su `entry_point`. El binding es el proveedor y su analysis profile. Para la captura eso es el digest que empieza `01b5d08b`, `executable`, `mach-o`, `arm64`, Ghidra `12.1.4`, y el profile de abajo.

```listing
title: el analysis profile de Ghidra que lleva cada clave de la cache
source: capture/out/05-analyze-arm64-O1.json
lang: json
note: El profile como lo lleva el registro binary_overview. Veinte de los veinticinco parámetros están cortados.
---
"upstream_analysis_profile": {
  "provider": {
    "id": "ghidra",
    "name": "Ghidra",
    "version": "12.1.4"
  },
  "parameters": {
    "target_kind": "executable",
    "target_format": "mach-o",
    "architecture": "arm64",
    …
    "function_references": "complete-body-and-entry-reference-manager-v2",
    …
    "analyzer_preset": "ghidra-default"
  },
  "digest": "3fc72c9b…"
},
```

Los parámetros son cadenas de versión, una por contrato de observación que hace el adaptador de Ghidra. El digest es el SHA-256 del JSON canónico del proveedor y los parámetros. Una entrada de la cache coincide solo cuando el proveedor y el digest del binding igualan los del profile seleccionado. Una release que mueve `function_references` de `-v2` a `-v3` cambia el digest. Cada entrada hecha bajo el digest viejo deja de coincidir entonces. Eso es lo que "exacta" significa en la tesis de esta sección.

La versión 6.7.0 es tal release. Para este objetivo Mach-O la lista de parámetros conservó sus 25 nombres, y dos valores se movieron. `instruction_references` pasó de `exact-address-incoming-v1` a `exact-address-incoming-without-synthetic-entry-v2`. `function_boundary_observations` pasó de `ghidra-function-boundary-limitations-v3` a `-v4`. El digest pasó de `966e6016…` a `3fc72c9b…`, así que ninguna entrada de snapshot 6.5.0 coincide con una sesión 6.7.0. Una sesión de Ghidra hizo las ocho filas del summary del bundle, así que todas llevan el digest `3fc72c9b…` ([export e import](#s-evidence-bundles-export-and-import)).

## Qué llamadas responde la cache

`isSnapshotCacheable` decide, antes de que corra cualquier proveedor, si una llamada puede responderse desde la cache. Una llamada califica cuando se cumplen todas estas.

- La operación no es una de las con estado, `health`, `current_address`, `current_procedure`, `current_document`, `goto_address` o `list_documents`.
- Una operación que tiene alcance a un documento nombra su `document`.
- Una operación que usa el cursor por defecto, como `xrefs`, nombra su `address`.
- La capability declara `mutatesArtifact: false`, un `cachePolicy` distinto de `live`, y ningún cambio de permiso.
- Su `cachePolicy` es `snapshot`, o no escribe al file system.

El adaptador de Ghidra marca toda operación salvo las mutantes y `list_documents` con `cachePolicy: "snapshot"`. `prepareSessionExecution` computa el id y lo busca. `BinarySession` devuelve un hit sin tocar el proveedor. La respuesta reproducida lleva una limitation extra: "Loaded from a local REA analysis snapshot; this call did not re-run the provider.".

El registro reproducido nombra el path del objetivo que está abierto ahora. La función `rebindEvidenceToTargetPath` escribe ese path en el registro guardado. El `evidence_id` no cambia, porque el path está fuera del hash. En Windows, Ghidra debe admitir el archivo fuente antes de reproducir, así que un hit de la cache aún puede iniciar el proveedor.

En un miss corre el proveedor, y el resultado se bindea al profile y al objetivo. Luego se crea y se registra un registro Evidence, y se guarda una entrada de la cache bajo el id.

La captura no muestra ninguna reproducción, porque ninguna pareja de sus 25 llamadas MCP tuvo la misma operación y los mismos parámetros. La primera llamada con Ghidra detrás de `open_binary` fue `list_procedures`, y tomó entre 6 y 7 segundos con la importación headless. Cada llamada de análisis posterior sobre ese objetivo tomó menos de 100 ms ([la captura](manuals/reverse-engineering-101/capture/out/10-mcp-session.txt)). Esas llamadas posteriores fueron rápidas porque el bridge ya estaba corriendo, no por la cache. Un repetido de `analyze_function` con `"procedure": "_percent_change"` habría sido la primera reproducción.

```figure
id: fig-5-4
kind: decision
title: una llamada analyze_function a través de la snapshot cache
claim: Una llamada cacheable se vuelve un query id sobre objetivo, binding, operación y parámetros, y una llamada mutante apaga la cache antes de llegar a Ghidra.
caption: Lee de arriba abajo. La respuesta discontinua es una reproducción, y la llamada sólida es una corrida del proveedor. La flecha amber discontinua es el cambio de estado que hace una llamada mutante antes de su dispatch. Los valores son de la captura de la función y de la captura de la sesión.
```

## Guardar y cargar

`close_binary` toma `snapshot_path` y `overwrite`. `closeWithSnapshot` drena las llamadas en progreso, exporta el snapshot, escribe el archivo, y cierra el proveedor. Su recibo añade `primitive_entries`, `workflow_entries` y `evidence_records`. `open_binary` también toma `snapshot_path`, lee el archivo antes de abrir el objetivo, e importa las entradas a la sesión nueva. La captura cerró ambos objetivos sin un path, así que sus dos resultados de `close_binary` son `null` (`10-mcp-15-close-binary-O1.json`, `10-mcp-25-close-binary-O2.json`). En el CLI el flag es `--snapshot`.

Un hit exacto de la cache normalmente se lee antes de que rea inicie un proceso de proveedor {{cli Save and reuse analysis snapshots}}. En Windows el proveedor de Ghidra puede iniciar primero, porque debe admitir el archivo fuente.

Cargar un archivo es una comprobación completa. Las entradas deben estar en orden canónico de id, y cada query id se recalcula y debe coincidir. Ningún id aparece dos veces. Cada entrada debe tener un registro Evidence en el bundle con el mismo profile y el mismo resultado. Un registro del bundle para otro objetivo hace fallar todo el archivo.

Escribir es atómico: el archivo se prepara con modo `0600`, se sincroniza, y se renombra o se linkea duro a su lugar. Importar a una sesión cuyo objetivo o profile difiere falla con "Analysis snapshot profile_mismatch: target, provider, or analysis profile does not match the active binary".

## Invalidation antes de una llamada mutante

Algunas operaciones de Ghidra escriben a la base de datos de la sesión, como `annotate_native_function`, que renombra una función o agrega un comentario. Cada una lista `mutates_artifact` en sus `effects`, y cada una lleva una limitation que nombra la consecuencia.

```listing
title: una operación mutante como la describe binary_session
source: capture/out/10-mcp-04-binary-session.json
lang: json
note: Dos de las tres limitations están cortadas.
---
{
  "operations": [
    "annotate_native_function"
  ],
  "effects": [
    "mutates_artifact",
    "launches_process",
    "may_write_filesystem"
  ],
  "limitations": [
    …
    "Metadata edits invalidate immutable analysis snapshots and are discarded on close. CLI returns the updated dossier before session cleanup; this is not a saved Ghidra project."
  ],
  "available": true,
  "reason": null,
  "availability_code": null
}
```

Antes de que rea envíe tal llamada al proveedor, `BinarySession` llama `invalidateSnapshot`. La cache se vacía y se fija un flag. Desde entonces cada búsqueda no devuelve nada, ningún resultado nuevo se guarda, y una exportación falla con "Analysis snapshots are unavailable because analysis metadata may have changed". El error añade la salida: exporta el Evidence con `export_evidence_bundle`, cierra el objetivo sin un snapshot, y reábrelo. Una importación después de una mutación se rechaza del mismo modo.

En 6.7.0 el orden es: invalidar, y luego llamar al proveedor. Una respuesta fallida no puede probar que la escritura no llegó a Ghidra. Así que una llamada mutante que falla también apaga la cache. La release 6.4.0 usaba el otro orden e invalidaba solo después de una llamada exitosa.

La documentación del CLI dice la regla. Una escritura de metadata limpia la snapshot cache de la sesión activa, incluso cuando su respuesta falla. El proveedor ya puede haber aplicado la escritura {{cli Save and reuse analysis snapshots}}.

```takeaways
- Repite una consulta con los mismos parámetros para obtener la respuesta en cache, y lee la limitation añadida.
- Guarda un snapshot con `close_binary` y `snapshot_path` antes de anotar nada.
- Espera un rechazo `profile_mismatch` después de una upgrade de rea, y corre el análisis otra vez.
- Trata un snapshot como respuestas a preguntas pasadas, nunca como un proyecto de Ghidra guardado.
```

Sources: capture/README.md; capture/out/00-commands.txt, capture/out/05-analyze-arm64-O1.json, capture/out/10-mcp-04-binary-session.json, capture/out/10-mcp-09-analyze-function-percent-change-O1.json, capture/out/10-mcp-15-close-binary-O1.json, capture/out/10-mcp-25-close-binary-O2.json, capture/out/10-mcp-session.txt, capture/fixtures/bundle-rea-6.5.0-O1.json; rea 6.7.0 at 27dc42d: src/domain/analysisSnapshot.ts, src/domain/analysisProfile.ts, src/domain/evidence.ts, src/application/binary/AnalysisSnapshotCache.ts, src/application/binary/BinarySession.ts, src/application/binary/BinarySessionExecution.ts, src/application/binary/BinarySessionRecords.ts, src/application/JsonFiles.ts, src/server/registerCloseLifecycleTool.ts, src/server/registerSessionTools.ts, src/ghidra/GhidraLauncher.ts, src/ghidra/GhidraAnalysisProfile.ts, src/ghidra/GhidraProviderCapabilities.ts; rea docs/cli.md, rea docs/mcp-contracts.md