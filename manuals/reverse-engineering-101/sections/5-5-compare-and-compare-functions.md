# compare_functions y rea compare

> compare_functions compara dos dossiers en ocho dimensiones y reporta cada una como unchanged, changed o unknown, y su dimensión de assembly es un diff de texto sin normalización de reubicaciones.

Reconstruiste `ledger.c` en `-O2` y quieres saber qué funciones cambió el compilador antes de confiar en una afirmación sobre el build `-O1`. La captura le hizo esa pregunta a rea sobre `_percent_change` y sobre `_total`, con los dos builds abiertos por turnos. Al terminar esta sección puedes leer un registro de comparación y decir qué compara cada una de sus ocho dimensiones. También puedes nombrar el límite que deja una prueba a nivel de byte fuera de rea.

## Dos dossiers entran, un registro derivado sale

`compare_functions` toma dos registros Evidence completos como `left` y `right`. Cada uno se parsea con `parseEvidence`, así que un registro con un id alterado se rechaza. Cada uno debe ser un registro `analyze_function` con predicate type `rea.analysis`, o la herramienta responde "Expected analyze_function Evidence". La captura pasó los dossiers que había recibido unas llamadas antes.

```listing
title: la petición para _percent_change entre los dos builds
source: capture/out/10-mcp-20-compare-functions-percent-change.json
lang: json
note: El kit conservó cada evidence_id y reemplazó el dossier completo con un marcador que nombra el archivo que lo tiene.
---
"name": "compare_functions",
"arguments": {
  "left": {
    "evidence_id": "ev_b492c85e…",
    "record": "<cut by run.py: the complete analyze_function record, see 10-mcp-09-analyze-function-percent-change-O1.json>"
  },
  "right": {
    "evidence_id": "ev_142cc943…",
    "record": "<cut by run.py: the complete analyze_function record, see 10-mcp-17-analyze-function-percent-change-O2.json>"
  }
}
```

La respuesta es un nuevo registro Evidence del proveedor `rea-function-comparison` versión `1`. Su predicate type es `rea.function-comparison`, su confidence `derived` y su authority `analyst-inference`. Ambos ids de entrada aparecen como parámetros y como `evidence_links`. El registro no tiene subject, así que lleva la limitation automática sobre la identidad del artifact ([el registro Evidence](#s-the-evidence-record)). Antes de que se registre, ambas entradas se registran en el ledger de la sesión, y por eso [la importación](#s-evidence-bundles-export-and-import) después encontró dos records de O1 ya presentes.

```listing
title: la cabeza de la comparación de _percent_change
source: capture/out/10-mcp-20-compare-functions-percent-change.json
lang: json
note: Las dimensiones, los cambios y las limitations están cortados.
---
"normalized_result": {
  "status": "unknown",
  "function_match": {
    "status": "matched",
    "method": "symbol",
    "left_name": "_percent_change",
    "right_name": "_percent_change"
  },
  "left_subject_sha256": "01b5d08b…",
  "right_subject_sha256": "8bbbaa58…",
  "summary": {
    "unchanged": 7,
    "changed": 0,
    "unknown": 1
  },
```

**Function match:** cómo rea decidió que los dos dossiers describen la misma función. `matched` por `symbol` significa que los dos nombres de procedimiento son iguales. Un match `mismatched` o `ambiguous` se reporta con method `explicit`, y un match ambiguo vuelve la comparación entera `unknown`.

## Las ocho dimensiones

`compareDimensions` corre ocho comparaciones en un orden fijo: `identity`, `pseudocode`, `assembly`, `comments`, `calls`, `references`, `strings_names` y `cfg`. Cada dimensión tiene un status de `unchanged`, `changed` o `unknown`, y un digest izquierdo y derecho. También tiene un conteo izquierdo y derecho, un `text_delta` para las dos dimensiones de texto, y un `conclusion_kind`. El status overall es `unknown` si alguna dimensión es unknown, si no `changed` si alguna dimensión cambió, si no `unchanged`.

Una dimensión también es `unknown`, con conteos nulos, cuando cualquiera de los dos dossiers declara una faceta necesaria no disponible en `facet_availability`. Una faceta vacía sin declaración tiene el mismo efecto. La dimensión de llamadas también lee `relationship_coverage`.

| Dimensión | Qué se compara | `_percent_change` | `_total` |
|---|---|---|---|
| `identity` | la identidad normalizada del procedimiento | unchanged | unchanged |
| `pseudocode` | el texto del descompilador, como líneas | unchanged, 272 y 272 code points | changed, de 300 a 2904 code points |
| `assembly` | el texto del listing, como líneas | unchanged, 161 y 161 | changed, de 336 a 1866 |
| `comments` | texto de comentarios en offsets normalizados | unchanged, 0 y 0 | unchanged, 0 y 0 |
| `calls` | los callees resueltos | unchanged, 1 y 1 | unchanged, 1 y 1 |
| `references` | endpoints y clases de referencia | unknown, 3 y 3 | changed, de 4 a 13 |
| `strings_names` | strings y nombres referenciados | unchanged, 1 y 1 | changed, de 2 a 11 |
| `cfg` | los bloques básicos y las aristas, normalizados por dirección | unchanged, 3 y 3 | changed, de 5 a 16 |

## Una dimensión unknown

La comparación de `_percent_change` tiene siete dimensiones `unchanged` y una `unknown`, así que el registro entero es `unknown`. La dimensión unknown es `references`. Ambos lados tienen tres referencias y los mismos endpoints con nombre. Una referencia entrante de cada dossier es una referencia `DATA` sin procedimiento fuente, así que ese endpoint no tiene nombre.

```listing
title: la dimensión de referencias de la comparación de _percent_change
source: capture/out/10-mcp-20-compare-functions-percent-change.json
lang: json
note: Nada dentro de la dimensión está cortado.
---
{
  "dimension": "references",
  "left_count": 3,
  "right_count": 3,
  "evidence_links": [
    "ev_b492c85e…",
    "ev_142cc943…"
  ],
  "limitations": [
    "Unnamed reference endpoints have no stable identity across different artifacts, so equal named endpoints do not establish equal references."
  ],
  "status": "unknown",
  "left_digest": null,
  "right_digest": null,
  "text_delta": null,
  "conclusion_kind": "unresolved_branch"
},
```

La regla aplica solo cuando los dos dossiers vienen de archivos diferentes. Dentro de un archivo una dirección es una identidad estable. Los builds `-O1` y `-O2` son archivos diferentes. Así que rea no puede decir que el endpoint sin nombre a la izquierda es el de la derecha. Las clases de arista que difieren sí cuentan como un cambio, y por eso la dimensión de referencias de `_total` lee `changed`.

Lee el summary antes del status overall. Una dimensión unknown vuelve el registro entero `unknown`, y abre un residual unknown de severity `high` ([residual unknowns](#s-residual-unknowns-and-coverage)). Las otras siete dimensiones conservan su propio status. Una afirmación sobre el pseudocódigo o el assembly de `_percent_change` sí pasa ([verificación](#s-verify-reconstruction)). Una afirmación sobre `references` o `overall` no.

La dimensión `calls` de ambas comparaciones lleva dos limitations, una por cada lado. Cada una dice que solo se devuelven referencias de llamadas resueltas por Ghidra. Matizan el status `unchanged` y no lo cambian.

## Las dimensiones de texto

Las dos dimensiones de texto son diffs de líneas con un presupuesto: 100 ms y 10,000 edits. Un diff que se queda sin presupuesto vuelve la dimensión `unknown` con la limitation "Bounded line diff exceeded its time or edit-distance limit.". Los conteos son code points del texto. El `text_delta` reporta líneas agregadas, líneas eliminadas y hunks. Las dos dimensiones de texto llevan la limitation "Exact provider text is compared without address or generated-name normalization; layout-only differences do not establish a behavior change."

Para `_total`, el pseudocódigo creció en 109 líneas y perdió 11 en 11 hunks (`10-mcp-21-compare-functions-total.json`). El assembly creció en 61 líneas y perdió 12 en 2 hunks. El build `-O2` de `_total` tiene 16 bloques básicos donde el build `-O1` tiene 5, y 13 referencias donde tenía 4. Esos son los hechos que rea afirma, y el registro se detiene ahí. Por qué el compilador hizo ese cambio es tu pregunta para responder con los dos listings de assembly.

```figure
id: fig-5-6
kind: comparison
title: compare_functions sobre dos funciones entre los builds -O1 y -O2
claim: El compilador dejó _percent_change igual en siete dimensiones con references unknown, cambió _total en cinco, y rea reporta conteos sin decir por qué.
caption: Lee cada tabla de arriba abajo. Las filas ámbar son dimensiones changed, y la fila punteada es unknown. De capture/out/10-mcp-20-compare-functions-percent-change.json y 10-mcp-21-compare-functions-total.json.
```

## El límite del assembly

Cada dimensión de assembly lleva dos limitations, sea su status `unchanged` o `changed`.

```listing
title: la dimensión de assembly de la comparación de _total
source: capture/out/10-mcp-21-compare-functions-total.json
lang: json
note: Nada dentro de la dimensión está cortado.
---
{
  "dimension": "assembly",
  "left_count": 336,
  "right_count": 1866,
  "evidence_links": [
    "ev_a1fe53ff…",
    "ev_bfe3275b…"
  ],
  "limitations": [
    "Exact provider text is compared without address or generated-name normalization; layout-only differences do not establish a behavior change.",
    "Assembly is opaque provider text; relocation normalization is unavailable."
  ],
  "status": "changed",
  "left_digest": "40e2d441…",
  "right_digest": "e1140153…",
  "text_delta": {
    "added_lines": 61,
    "removed_lines": 12,
    "hunks": 2
  },
  "conclusion_kind": "derived_relationship"
},
```

rea adjunta estas cadenas antes de que corra cualquier diff. El assembly del dossier es el texto del listing de Ghidra, con las direcciones y los operandos resueltos dentro del texto. La herramienta compara ese texto línea por línea. No decodifica las instrucciones, no sabe qué bytes de operando va a parchear un linker, y no puede enmascararlos. Dos copias del mismo código en direcciones diferentes dan diff como `changed`, y un objeto relocatable comparado con su imagen linkeada también. Lo mismo vale entre motores: cuando los dos dossiers vienen de providers diferentes, las dos dimensiones de texto se vuelven `unknown` con "Exact text comparison requires one provider identity.".

Una dimensión de assembly `unchanged` significa entonces texto igual de un mismo motor, y una `changed` significa texto diferente. Ninguna es una afirmación sobre bytes. La prueba a nivel de byte pone en cero los campos de reubicación y compara la tabla referenciada también. [La lección 36](phases/13-tools-and-protocols/36-rebuild-and-prove-equal) construye esa prueba, y la Parte 7 la corre contra el mismo fixture. La dimensión de referencias tiene un límite propio, porque compara los endpoints y no las clases: "Reference endpoints differ independently of provider reference-kind metadata.".

## rea compare on two bundles

`rea compare LEFT RIGHT`, también escrito `rea compare-bundles`, compara dos archivos de bundle sin una sesión. Funciona por `evidence_id`: un registro en ambos bundles se compara, y un registro en un bundle solo es una rama sin resolver. El status overall es `unknown` en cuanto un cambio queda sin resolver.

```listing
title: rea compare sobre los bundles O1 y O2
source: capture/out/14-compare-bundles.json
lang: json
note: Nueve de los diez cambios están cortados, y también las limitations del cierre.
---
{
  "status": "unknown",
  "left_bundle_sha256": "47160c2d…",
  "right_bundle_sha256": "e0a9fe04…",
  "summary": {
    "records_unchanged": 0,
    "records_added": 0,
    "records_removed": 0,
    "records_changed": 0,
    "unknowns_unchanged": 0,
    "unknowns_added": 0,
    "unknowns_removed": 0,
    "unknowns_advanced": 0,
    "unknowns_diverged": 0,
    "unresolved": 10
  },
  "changes": [
    {
      "entity": "evidence",
      "key": "ev_142cc943…",
      "classification": "unknown",
      "conclusion_kind": "unresolved_branch",
      "left_evidence_ids": [],
      "right_evidence_ids": [
        "ev_142cc943…"
      ],
      "left_digest": null,
      "right_digest": "142cc943…",
      "limitations": [
        "EvidenceBundle has no inventory completeness marker; one-sided membership may reflect incomplete capture."
      ]
    },
```

Diez sin resolver, ninguno unchanged, ninguno removido. Los dos bundles vienen de dos archivos diferentes, `ledger-arm64-O1` y `ledger-arm64-O2`. Ningún `evidence_id` está en ambos, y cada uno de los diez registros es de un solo lado. La herramienta no llama `removed` a un registro de un solo lado, porque un bundle no tiene marcador de completitud.

Los digests que reporta son digests de los bytes canónicos. `47160c2d` es el digest del bundle O1 sin la newline final del kit ([export e import](#s-evidence-bundles-export-and-import)). `rea compare` responde la pregunta "qué cambió en este conjunto de evidencia" para dos bundles de un build. Para dos builds, la herramienta es `compare_functions`, una función a la vez.

```takeaways
- Pasa registros `analyze_function` completos a `compare_functions`, nunca summaries ni vistas.
- Lee `summary.unknown` primero, luego las dimensiones unknown y changed, y luego `limitations`.
- Trata una dimensión de assembly unchanged como texto igual de un mismo motor, nunca como bytes iguales.
- Corre `rea compare` sobre bundles de un build, o espera que cada registro quede sin resolver.
```

Sources: capture/out/10-mcp-20-compare-functions-percent-change.json, capture/out/10-mcp-21-compare-functions-total.json, capture/out/14-compare-bundles.json, capture/out/12-evidence-export.txt; phases/13-tools-and-protocols/36-rebuild-and-prove-equal; rea 6.7.0 at 27dc42d: src/domain/functionComparisonSchemas.ts, src/domain/functionComparisonDimensions.ts, src/domain/functionComparisonNormalization.ts, src/domain/functionComparisonResults.ts, src/domain/bundleComparison.ts, src/server/registerFunctionComparisonTool.ts, src/cliEvidenceCommands.ts, src/application/EvidenceBundleCommands.ts; rea docs/mcp-contracts.md