# export_evidence_bundle, evidence-export e evidence-import

> Un Evidence bundle es siete arrays ordenados en JSON canónico, así que los mismos registros dan los mismos bytes desde el servidor MCP y desde el CLI.

La conexión MCP de tu agent se cierra esta noche, y con ella los ocho registros que colectó sobre `ledger-arm64-O1`. Mañana un colega quiere comprobarlos en otra Mac, sin Ghidra. Al terminar esta sección puedes exportar una sesión a un bundle y leer su summary sin un motor. También puedes importarlo en una sesión nueva o en una comprobación del CLI.

## export_evidence_bundle

**Evidence bundle:** un objeto JSON con siete arrays. Son `artifacts`, `providers`, `environments`, `scenarios`, `captures`, `unknowns` y `records`. Los primeros cinco se construyen de los registros mismos. Guardan los subjects distintos como digest, format y architecture, los providers distintos, y los environments distintos. Luego vienen los records de controlled-replay y los de process-capture. Los records están ordenados por `evidence_id`, y el orden no lleva significado.

La herramienta MCP toma un `path` y un flag `overwrite`. Responde con el path, el conteo de bytes y los conteos de records y unknowns.

```listing
title: export_evidence_bundle después de ocho llamadas sobre ledger-arm64-O1
source: capture/out/10-mcp-14-export-evidence-bundle-O1.json
lang: json
note: La petición y la copia de texto del resultado están cortadas.
---
"structuredContent": {
  "result": {
    "path": "$WORK/bundle-O1.json",
    "bytes": 178853,
    "records": 8,
    "unknowns": 0
  }
}
```

La escritura es canónica y atómica. `writeEvidenceBundle` valida el bundle de nuevo y streamea partes de JSON canónico. `writeTextParts` crea un archivo de staging con `wx` y modo `0600` y lo sincroniza. Luego renombra el archivo sobre el destino cuando `overwrite` es true, o le hace hard-link cuando el destino no debe existir. El contrato dice lo mismo: una exportación de bundle completa streamea JSON canónico a un archivo que aparece en un paso atómico {{mcp Tool results}}.

La captura copió el archivo que el servidor escribió a `11-bundle-O1.json`, con el directorio de la captura enmascarado y una newline agregada. Sus siete arrays llevan un artifact, un provider, ningún environment, ningún scenario, ninguna capture, ningún unknown, y ocho records.

```listing
title: los dos archivos de bundle de la captura
source: capture/out/11-bundles.txt
lang: text
note: Nada está cortado.
---
94fca3db…  178398  11-bundle-O1.json (the bytes export_evidence_bundle wrote, with the capture path masked and a newline added)
6130b135…  286433  11-bundle-O2.json (the bytes export_evidence_bundle wrote, with the capture path masked and a newline added)
```

## inspect-evidence-bundle

No necesitas el motor de rea, ni una sesión, para leer un bundle. `rea inspect-evidence-bundle` toma un argumento JSON con `path`, `detail` y `filters` opcionales, e imprime una fila por record sin los payloads. La herramienta MCP `get_evidence_bundle` comparte la proyección para los records de una sesión viva.

```listing
title: el summary del bundle O1, la primera fila y la primera fila de dossier
source: capture/out/11-inspect-evidence-bundle-O1.json
lang: json
note: El subject y el provider de cada fila, la segunda fila y las últimas cinco filas están cortados.
---
{
  "kind": "evidence-bundle-summary",
  "filters": {},
  "total_retained_records": 8,
  "matching_records": 8,
  "unknown_revisions": 0,
  "records": [
    {
      "evidence_id": "ev_2c883c7b…",
      …
      "operation": "procedure_assembly",
      …
      "limitation_count": 6,
      "native_dossier": {
        "available": false,
        "reason": "different-operation"
      }
    },
    …
    {
      "evidence_id": "ev_41e8ca1c…",
      …
      "operation": "analyze_function",
      "confidence": "observed",
      "authority": "shipped-artifact",
      "analysis_profile_digest": "3fc72c9b…",
      "retention": "complete-record",
      "limitation_count": 10,
      "native_dossier": {
        "available": true,
        "procedure_address": "0x100000518",
        "procedure_name": "_grade",
        …
```

Las filas están en orden de `evidence_id`, así que la primera fila es el registro `procedure_assembly` y el dossier de `_grade` es la tercera. Una fila que no es un dossier reporta `native_dossier` como no disponible, con la razón `different-operation`. Las ocho filas nombran cuatro dossiers `analyze_function`, `_percent_change`, `_grade`, `_total` y `_grade_label`, y un registro cada uno de `list_procedures`, `procedure_assembly`, `xrefs` y `list_strings`. Cada fila lleva el mismo profile digest, `3fc72c9b…`, porque una sola sesión de Ghidra los produjo todos. El bundle O2 tiene dos filas, los dossiers `_total` y `_percent_change` del build -O2 (`11-inspect-evidence-bundle-O2.json`).

El contrato nombra los filtros que acepta un summary. Los `filters` opcionales emparejan un `evidence_id`, `operation`, `target_sha256`, `analysis_profile_digest` o `procedure_address` exacto {{mcp Tool results}}.

## evidence-export e evidence-import en el CLI

`rea evidence-export SOURCE OUTPUT` lee un bundle, lo valida y lo vuelve a escribir en forma canónica. La respuesta es el path, el conteo de bytes y el conteo de records. La captura exportó `11-bundle-O1.json` a un archivo de trabajo y comparó los digests.

```listing
title: la exportación MCP y la exportación del CLI de los mismos registros
source: capture/out/12-evidence-export.txt
lang: text
note: Nada está cortado.
---
94fca3db…  178398  export_evidence_bundle over MCP, out/11-bundle-O1.json
47160c2d…  178397  evidence-export over the CLI, $WORK/canonical-O1.json
same bytes as the MCP export: no
same JSON content as the MCP export: yes
```

El byte de diferencia es la newline que el kit agregó a su copia. Quítala, y la copia tiene 178,397 bytes y el digest `47160c2d`, el digest del archivo del CLI. El servidor MCP y el CLI escriben los mismos bytes canónicos para los mismos registros, que es lo que prometía la tesis de esta sección.

`rea evidence-import PATH` valida un bundle y reporta sus conteos. En el CLI no hay sesión, así que `imported` y `total` son ambos el número de records en el archivo: `{"imported": 8, "unknowns_added": 0, "total": 8}` en `13-evidence-import.json`. La documentación del CLI traza la línea: llamadas separadas del CLI leen los records guardados completos {{cli Import, export and compare Evidence}}.

## import_evidence_bundle en una sesión viva

En MCP el mismo verbo mergea en el ledger de la conexión. El handler lee y valida el archivo, llama a `importEvidenceBundle` y responde con los records agregados, las revisiones de unknown agregadas y el total nuevo. El ledger agrega cada record que no tiene y conserva el record que ya tiene. Rechaza un record cuyo id ya tiene con contenido diferente: "Conflicting evidence record".

```listing
title: el bundle O1 importado en la sesión que analizó O2
source: capture/out/10-mcp-23-import-evidence-bundle-O1.json
lang: json
note: La petición y la copia de texto del resultado están cortadas.
---
"result": {
  "imported": 6,
  "unknowns_added": 0,
  "total": 15
}
```

Seis de ocho, y un total de quince. La sesión había cerrado O1 antes, y `close_binary` vacía el ledger, incluso cuando ningún binary está abierto {{mcp Retained application Evidence inputs}}. Abrir otro objetivo o reiniciar el objetivo actual conserva los records.

Así que los records de O1 se habían ido cuando abrió O2. Luego `compare_functions` corrió dos veces, con los dossiers O1 de `_percent_change` y `_total` pasados inline. La herramienta registra ambos lados antes de su propio resultado. Esos dos records de O1 estaban de vuelta en el ledger, así que la importación agregó los otros seis.

Los quince son los seis records nuevos y nueve que ya estaban ahí:

- Los dos dossiers de O2, de las llamadas 17 y 18.
- Los dos dossiers de O1 que las comparaciones registraron como sus fuentes.
- Los dos records de comparación, de las llamadas 20 y 21.
- El record de `verify_reconstruction`, de la llamada 22.
- Los dos records de mutación de los unknowns que abrieron las dos comparaciones ([residual unknowns](#s-residual-unknowns-and-coverage)).

[La figura](#fig-5-5) sigue el bundle desde la sesión hasta sus cuatro lectores.

```figure
id: fig-5-5
kind: flow
title: un bundle desde la sesión MCP hasta cuatro lectores
claim: Un archivo canónico sale de la sesión, y el summary del CLI, la exportación del CLI, la importación del CLI y una segunda sesión MCP lo leen todos sin Ghidra.
caption: Lee de izquierda a derecha. El teal sólido es una escritura durable, el ink sólido una llamada. De capture/out/10-mcp-14-export-evidence-bundle-O1.json, 11-bundles.txt, 11-inspect-evidence-bundle-O1.json, 12-evidence-export.txt, 13-evidence-import.json y 10-mcp-23-import-evidence-bundle-O1.json.
```

## A bundle from an earlier release

La release que lee un bundle comprueba cada id con su propia regla de hash. El kit conservó el bundle O1 que rea 6.5.0 escribió para este manual, y se lo dio a `rea evidence-import` en 6.7.0. La importación paró con exit code 1.

```listing
title: rea 6.7.0 rechaza el bundle O1 de rea 6.5.0
source: capture/out/13-evidence-import-rea-6.5.0.json
lang: json
note: La remediation y los details están cortados.
---
{
  "error": "Analysis failed",
  "code": "evidence_integrity_mismatch",
  "category": "integrity_mismatch",
  "message": "Evidence bundle does not match the bundle schema at records.3.evidence_id: Evidence semantic identifier does not match its record. Supply an unmodified bundle written by export_evidence_bundle or rea evidence-export.",
  "retryable": false,
  …
}
```

Los bytes del bundle son los bytes que 6.5.0 escribió. La release 6.5.0 dejó fuera un `relationship_coverage` `null` de la proyección semántica, y 6.7.0 lo hashea como `null` ([el registro Evidence](#s-the-evidence-record)). Los records 0 a 2 del bundle viejo son dossiers `analyze_function` con coverage, y sus ids siguen verificando. El record 3 es el registro `list_procedures`, el primero con coverage `null`, así que es el primer id que falla.

El error no es retryable, y rea no migra Evidence guardado. Conserva la versión de rea con cada bundle que archives, para que puedas volver a leer el bundle con esa versión. Para usar evidencia vieja con una release nueva, corre el análisis de nuevo con esa release y exporta un bundle nuevo.

```takeaways
- Exporta un bundle antes de `close_binary`, porque cerrar vacía el ledger.
- Lee un bundle con `rea inspect-evidence-bundle` antes de importarlo a cualquier lado.
- Compara digests de bundle, nunca nombres de archivo, cuando dos personas intercambian evidencia.
- Espera un `imported` por debajo del conteo de records cuando la sesión ya tiene algunos de los records.
- Archive la versión de rea con cada bundle, y regenera la evidencia después de una actualización.
```

Sources: capture/README.md; capture/out/10-mcp-14-export-evidence-bundle-O1.json, capture/out/10-mcp-23-import-evidence-bundle-O1.json, capture/out/11-bundle-O1.json, capture/out/11-bundles.txt, capture/out/11-inspect-evidence-bundle-O1.json, capture/out/11-inspect-evidence-bundle-O2.json, capture/out/12-evidence-export.json, capture/out/12-evidence-export.txt, capture/out/13-evidence-import.json, capture/out/13-evidence-import-rea-6.5.0.json, capture/fixtures/bundle-rea-6.5.0-O1.json; rea 6.7.0 at 27dc42d: src/domain/evidenceBundle.ts, src/server/registerSessionRecordTools.ts, src/application/EvidenceBundleFiles.ts, src/application/EvidenceBundleCommands.ts, src/application/JsonFiles.ts, src/cliEvidenceCommands.ts, src/cli/analysisViewCommands.ts, src/application/investigation/EvidenceLedger.ts, src/server/registerFunctionComparisonTool.ts, src/server/sessionEvidence.ts; rea docs/mcp-contracts.md, rea docs/cli.md