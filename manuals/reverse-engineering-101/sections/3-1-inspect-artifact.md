# inspect-artifact

> inspect-artifact lee el archivo como un contenedor, lo hashea, nombra su formato y devuelve un registro Evidence que te dice qué herramienta correr después.

Compilaste `ledger-arm64-O1` desde `ledger.c` y `ledger-main.c` con clang. Un agent está por analizarlo, y quieres que la primera llamada sea barata, offline y honesta sobre lo que no hizo. `inspect-artifact` es esa llamada. No necesita Ghidra, devuelve en cerca de un segundo, y su registro termina con el nombre de la siguiente herramienta.

Al terminar esta sección puedes correr `inspect-artifact` sobre un archivo que compilaste y leer su manifest y su única occurrence. También puedes decir por qué el registro nombra `open_binary` como la siguiente sonda.

## Un comando, un registro

```listing
title: el comando y su exit
source: capture/out/00-commands.txt
lang: text
note: Dos líneas del índice de comandos. El tiempo entre paréntesis cambia en cada corrida y está cortado.
---
$ rea inspect-artifact fixtures/ledger-arm64-O1 --format json
[exit 0] (…) -> 03-inspect-artifact.json
```

El registro viene del proveedor `rea-artifact-graph`, nombrado "REA safe artifact graph provider", versión 1. Ningún motor de análisis corre. La herramienta abre el archivo, lo hashea, nombra el formato desde la cabecera, y construye un inventario del archivo como contenedor.

**Artifact graph:** el inventario que rea construye de un archivo y los archivos dentro de él. Un nodo es un contenido distinto, identificado por su SHA-256. Una occurrence es un lugar donde ese contenido aparece, con un logical path. Una arista une un contenedor con un miembro.

```listing
title: la cabeza del registro
source: capture/out/03-inspect-artifact.json
lang: json
note: El array substeps y todo lo que sigue están cortados. El kit de captura enmascara local_path.
---
{
  "evidence_id": "ev_0e878985…",
  "subject": {
    "name": "ledger-arm64-O1",
    "digest": {
      "sha256": "01b5d08b…"
    },
    "local_path": "$CAPTURE/fixtures/ledger-arm64-O1",
    "format": "mach-o",
    "architecture": null
  },
  "provider": {
    "id": "rea-artifact-graph",
    "name": "REA safe artifact graph provider",
    "version": "1"
  },
  …
  "operation": "inspect_artifact",
  "parameters": {
    "integrity_policy": "fail"
  },
  …
}
```

El SHA-256 es el que `00-fixtures.txt` lista para el archivo, y cada registro posterior sobre este archivo lleva el mismo digest. El `format` es `mach-o`, leído de los bytes mágicos. La `architecture` es `null`. Este proveedor no lee `cputype`, y [la siguiente sección](#s-inspect-binary-layout-and-the-load-image) muestra la herramienta que sí. El único parámetro es `integrity_policy`, fijado a `fail`.

## El manifest y la occurrence

El registro tiene un substep, `inventory_artifact`, con `status: "completed"` y su propio registro Evidence anidado dentro. Su manifest cuenta el grafo.

```listing
title: el manifest, el nodo y la occurrence
source: capture/out/03-inspect-artifact.json
lang: json
note: Cortado del substep inventory hasta los conteos del manifest, el único nodo y la única occurrence.
---
"manifest": {
  "manifest_id": "agm_8e2e5c4c…",
  …
  "graph_sha256": "b6c8ab6f…",
  "node_count": 1,
  "occurrence_count": 1,
  "edge_count": 0
},
"nodes": [
  {
    "artifact_id": "art_8906b5a7…",
    "format": "mach-o",
    "sha256": "01b5d08b…",
    "size": 33872,
    …
    "content_state": "materialized",
    "limitations": []
  }
],
"occurrences": [
  {
    "occurrence_id": "occ_35a9bb48…",
    …
    "logical_path": ".",
    "entry_kind": "file",
    "artifact_kind": "executable",
    "artifact_format": "mach-o",
    "declared_size": 33872,
    …
    "executable": true,
    "encrypted": false,
    "hash_status": "verified",
    …
  }
],
```

Un nodo, una occurrence, sin aristas. El ejecutable es su propio contenedor y no tiene miembros. La limitation "Artifact has no child container entries." lo dice en palabras. El nodo reporta `size: 33872`, el conteo de bytes en `00-fixtures.txt`, y `content_state: "materialized"`. La occurrence tiene `logical_path: "."`, la raíz, y `artifact_kind: "executable"`. Para un `.asar` o un `.zip`, aquí es donde aparecería cada archivo miembro con su propio nodo y path.

## Ramas y la siguiente sonda

```listing
title: lo que la inspección no hizo
source: capture/out/03-inspect-artifact.json
lang: json
note: Los arrays de hipótesis y contradicciones están vacíos y se cortan con el bloque de coverage.
---
"unexplored_branches": [
  {
    "branch_id": "aib_ff20889e…",
    "reason": "format-specific-analysis-required",
    "detail": "open_binary was not run by provider-neutral artifact inspection.",
    "next_probe": {
      "operation": "open_binary",
      "rationale": "Bind one deep native provider before function-level analysis.",
      "authority": "native-analysis-provider"
    },
    …
  }
],
…
"confidence": "observed",
"authority": "shipped-artifact",
"environment": null,
"limitations": [
  "Artifact has no child container entries.",
  "Inspection derives bounded static hypotheses and next probes; it does not execute the artifact or claim format-specific semantics."
],
```

rea construye una unexplored branch por cada siguiente sonda que lista, con la razón `format-specific-analysis-required`. La segunda limitation es una constante en el mismo archivo. El registro es `observed` con authority `shipped-artifact`: rea leyó los bytes del archivo que le diste y no derivó nada de otro registro. El bloque `coverage` reporta `complete-within-substeps` con un substep, una observación, una rama, una sonda, y nada omitido.

```figure
id: fig-3-1
kind: tree
title: el registro inspect-artifact para ledger-arm64-O1
claim: Una lectura barata da un subject hasheado, un inventario de un nodo y una rama explícita que nombra open_binary como la siguiente sonda.
caption: Lee desde arriba. La caja teal es el registro, las cajas green son lo que vio, y la caja amber es lo que dejó para una herramienta posterior. De capture/out/03-inspect-artifact.json.
```

## Lo que el registro no es

El registro no es un parse de formato. No guarda load commands, secciones, símbolos ni punto de entrada. Para eso, [la siguiente sección](#s-inspect-binary-layout-and-the-load-image) corre `inspect-macho`. Para una función, [la Parte 4](#s-open-binary-and-the-headless-bridge) bindea Ghidra con `open_binary`, la herramienta que nombra la rama. El registro entero tiene 198 líneas, y la mayoría repite el digest del subject. Esa repetición es el punto: cada registro anidado puede pararse solo y aún nombrar los mismos bytes.

```takeaways
- Corre `inspect-artifact` primero: no necesita motor y devuelve en cerca de un segundo.
- Lee `node_count`, `occurrence_count` y `edge_count` antes de tratar un contenedor como plano.
- Trata `unexplored_branches` como la lista de herramientas que el registro no corrió.
- Lleva el `sha256` del subject a cada registro posterior sobre el mismo archivo.
```

Sources: capture/out/00-commands.txt, capture/out/00-fixtures.txt, capture/out/03-inspect-artifact.json; rea 6.7.0 at 27dc42d: src/application/InvestigationProviders.ts, src/domain/artifactInspection.ts, src/artifacts/inventory/reader.ts