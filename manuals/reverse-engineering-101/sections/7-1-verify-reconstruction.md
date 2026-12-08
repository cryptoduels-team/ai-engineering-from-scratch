# verify_reconstruction

> verify_reconstruction califica cada claim declarado contra un registro de comparación, y su pass dice que el texto del proveedor coincidió, nunca que dos funciones son iguales.

Tienes dos builds de `ledger.c` en disco, los ejecutables `-O1` y `-O2`, y dos registros de `compare_functions` de [la sección 5.5](#s-compare-and-compare-functions). Quieres que rea te diga si `total` es la misma función en ambos. La herramienta para esa pregunta es `verify_reconstruction`, y la captura la llamó una vez, con cuatro claims, y obtuvo dos pass y dos fail. Al terminar esta sección puedes escribir una specification de claims estructurales y leer el status que rea devuelve por cada claim. También puedes decir qué prueba y qué no prueba un pass.

## La specification

**Specification:** la entrada de `verify_reconstruction`: un `name` y una lista de al menos un claim. Cada claim tiene un `claim_id`, un `title`, un `kind`, una `dimension` y un `comparison_evidence_id` ([la captura](manuals/reverse-engineering-101/capture/out/10-mcp-02-tools-list.json)). El último es el id `ev_` de un registro de comparación que ya está en la sesión. El kind nombra al productor de ese registro. Un claim `behavioral` apunta a un registro `compare_process_captures`, un claim `structural-function` a un registro `compare_functions`, y un claim `structural-artifact` a un registro `compare_artifacts`. Un claim `structural-function` nombra una de nueve dimensiones: `overall`, `identity`, `pseudocode`, `assembly`, `comments`, `calls`, `references`, `strings_names` o `cfg`.

El kit de la captura construyó cuatro claims sobre los dos registros de comparación de [la sección 5.5](#s-compare-and-compare-functions): pseudocode y assembly para `percent_change`, y pseudocode y assembly para `total`.

```listing
title: la specification que envió la captura
source: capture/out/10-mcp-22-verify-reconstruction.json
lang: json
note: Los claims segundo y tercero están cortados. La respuesta sigue a la petición en el mismo archivo.
---
{
  "request": {
    "jsonrpc": "2.0",
    "id": 22,
    "method": "tools/call",
    "params": {
      "name": "verify_reconstruction",
      "arguments": {
        "specification": {
          "name": "ledger functions rebuilt at -O2 against the -O1 build",
          "claims": [
            {
              "claim_id": "percent-change-pseudocode",
              "title": "percent_change: the Ghidra pseudocode is the same text in the -O1 and -O2 builds",
              "kind": "structural-function",
              "dimension": "pseudocode",
              "comparison_evidence_id": "ev_2161e17a…"
            },
            …
            {
              "claim_id": "total-assembly",
              "title": "total: the Ghidra assembly is the same text in the -O1 and -O2 builds",
              "kind": "structural-function",
              "dimension": "assembly",
              "comparison_evidence_id": "ev_40ba96d8…"
            }
          ]
        }
      }
    }
  },
  …
}
```

La herramienta no tiene comando CLI. Es una de las 65 herramientas MCP sin comando CLI, así que una llamada one-shot de `rea` no puede correrla. Sobre MCP el handler toma el bundle de la conexión actual con `session.exportEvidenceBundle()` y verifica la specification contra él. Un claim cuyo id de comparación no está en ese bundle falla la llamada entera con `Missing comparison Evidence`. Una comparación cuyas dos fuentes no son registros `analyze_function` falla la comprobación de la fuente.

Esa regla explica el orden de la captura. `close_binary` en el paso 15 limpió los registros retenidos del objetivo `-O1`. Los dos dossiers `-O1` volvieron al ledger en los pasos 20 y 21. `compare_functions` registra sus dos entradas inline antes de registrar la comparación. La llamada `import_evidence_bundle` en el paso 23 reportó entonces `imported: 6` y `total: 15` ([la captura](manuals/reverse-engineering-101/capture/out/10-mcp-23-import-evidence-bundle-O1.json)). El bundle `O1` tiene ocho registros, y las dos comparaciones ya habían restaurado dos de ellos.

## Lo que devolvió rea

La respuesta es un registro Evidence como cada otro resultado, con `subject: null`, proveedor `rea-reconstruction-verifier` versión `1`, predicate `rea.reconstruction-verification`, `confidence: "derived"` y `authority: "analyst-inference"`. Los `parameters` guardan el SHA-256 de la specification y los ids de los claims, así que el id del registro cambia cuando un claim cambia.

```listing
title: el registro de verificación, cabeza y summary
source: capture/out/10-mcp-22-verify-reconstruction.json
lang: json
note: El analysis_profile, los ítems por claim, las probes y los evidence links están cortados.
---
      "structuredContent": {
        "evidence_id": "ev_ccbaea4b…",
        "subject": null,
        "provider": {
          "id": "rea-reconstruction-verifier",
          "name": "REA reconstruction verifier",
          "version": "1"
        },
        …
        "normalized_result": {
          "status": "fail",
          "specification_sha256": "9e8d22fa…",
          "summary": {
            "total": 4,
            "passed": 2,
            "failed": 2,
            "unknown": 0,
            "behavioral": 0,
            "structural": 4
          },
          …
          "limitations": [
            "Pass means every declared claim passed; it does not establish global implementation equivalence."
          ]
        },
        "confidence": "derived",
        "authority": "analyst-inference",
        …
```

El `status` overall sigue una regla: `fail` cuando algún claim falló, si no `unknown` cuando algún claim queda sin resolver, si no `pass`. El `summary` cuenta los claims por status y por kind. Las `limitations` del propio registro agregan "Artifact identity is unavailable for this observation.", que `createEvidence` agrega a cualquier registro sin subject.

## El status de un claim

**Claim status:** `pass`, `fail` o `unknown`, computado de tres entradas en un orden fijo. Primero, cualquier limitation vuelve el claim `unknown`. Una limitation viene de la authority de las fuentes.

Una coverage de llamadas incompleta en un dossier fuente también es una limitation. Aplica a un claim `calls`, y a un claim `overall` sin otra dimensión cambiada. Segundo, un status observado de `changed`, `added`, `removed` o `contradiction` vuelve el claim `fail`. Tercero, un status observado de `unknown` o `truncated`, o un residual unknown abierto sobre la comparación, vuelve el claim `unknown`. En todos los otros casos el claim es `pass`.

Para un claim `structural-function` el status observado es el `status` de la dimensión nombrada en el registro de comparación.

```listing
title: el claim total-assembly
source: capture/out/10-mcp-22-verify-reconstruction.json
lang: json
note: El array evidence_links y 28 de las 30 cadenas de limitations están cortados. La línea Residual unknown es la que este claim agrega a las limitations del registro de comparación.
---
                "claim_id": "total-assembly",
                "kind": "structural-function",
                "dimension": "assembly",
                "status": "fail",
                "observed_status": "changed",
                "comparison_evidence_id": "ev_40ba96d8…",
                "left_evidence_ids": [
                  "ev_a1fe53ff…"
                ],
                "right_evidence_ids": [
                  "ev_bfe3275b…"
                ],
                …
                "unknown_ids": [
                  "unk_823f4184…"
                ],
                "limitations": [
                  "Artifact identity is unavailable for this observation.",
                  …
                  "Residual unknown: Function comparison is changed (comparison ev_40ba96d8…)",
                  …
                ]
```

Los dos claims de `percent_change` pasan, aunque el registro de comparación `ev_2161e17a` es `unknown` en overall. Cada claim lee solo su propia dimensión, y `ev_2161e17a` reporta tanto pseudocode como assembly `unchanged`. Su única dimensión unknown es `references`. El residual unknown que abrió nombra solo `overall` y `references`, así que ningún claim lo lista en `unknown_ids`. Un claim sobre `references` o sobre `overall` habría leído `unknown`.

Los dos claims de `total` fallan porque `ev_40ba96d8` reporta `changed` para pseudocode y assembly, y cinco de sus ocho dimensiones cambiaron en total. La entrada `unknown_ids` no es algo que el verifier haya inventado. `compare_functions` registra un residual unknown cada vez que su status no es `unchanged`, con la pregunta `Function comparison is changed (comparison ev_...)` y severity `medium` para un cambio. El verifier encontró ese unknown en el bundle, listó su id en ambos claims de `total`, y copió su pregunta a las limitations. El claim sigue leyendo `fail`, porque una observación changed tiene más rango que un unknown abierto en el orden de arriba.

Si un claim hubiera salido `unknown`, la llamada habría registrado un unknown más propio. Cuando el status overall es `unknown`, el handler registra la pregunta "Does the reconstruction satisfy every declared claim?" con las probes que el verifier recomienda. Un `pass` y un `fail` no registran nada nuevo, y `recommended_probes` estuvo vacío aquí.

```figure
id: fig-7-1
kind: tree
title: cuatro claims sobre dos registros de comparación
claim: Cada claim toma su status de una dimensión de un registro de comparación, y los claims de total también llevan el unknown que compare_functions registró.
caption: Lee de arriba abajo. El registro de verificación cita cuatro claims, cada claim cita un registro de comparación, y cada registro de comparación cita un dossier izquierdo y uno derecho. Claims ámbar pasaron y claims rosa punteados fallaron. Los ids están cortados a sus primeros ocho dígitos hex. De capture/out/10-mcp-22-verify-reconstruction.json.
```

## What a pass does not prove

La limitation fija de todo registro de verificación lo dice: "Pass means every declared claim passed; it does not establish global implementation equivalence.". El claim que una dimensión `structural-function` puede pasar es "mismo texto del proveedor", porque `compare_functions` compara línea por línea el pseudocódigo y el assembly que Ghidra imprimió. Las dimensiones de pseudocode y assembly llevan un caveat en cada registro de comparación: "Exact provider text is compared without address or generated-name normalization; layout-only differences do not establish a behavior change." La dimensión de assembly agrega: "Assembly is opaque provider text; relocation normalization is unavailable." ([la captura](manuals/reverse-engineering-101/capture/out/10-mcp-20-compare-functions-percent-change.json)). Nada en rea 6.7.0 ejecuta una función ni compila una. Un claim pasado dice que dos salidas de descompilador coincieron línea por línea, y un claim fallido dice que no.

Dos consecuencias siguen para el fixture `ledger`. Los claims de `total` fallaron aunque ambos builds vinieron de la misma línea fuente. `-O2` desplegó el loop en 62 instrucciones donde `-O1` tenía 13 ([las capturas](manuals/reverse-engineering-101/capture/out)). Texto diferente no significa comportamiento diferente.

La inversa también vale. Un rebuild con una constante incorrecta en una tabla de lookup tiene el mismo texto de assembly que el original. El texto nunca muestra el byte de datos que difiere, así que un claim de texto puede pasar en una función incorrecta. [La sección 7.2](#s-a-proof-harness-outside-rea) construye las dos comprobaciones que resuelven ambos casos.

El repositorio de rea tiene un verifier más amplio para su propio uso. La página de readiness de los docs de rea describe `npm run verify:readiness`, una corrida de conformidad de nueve etapas con una etapa llamada `verify-reconstruction-closure`, y dice qué es:

```rule
label: el verifier de readiness no es una herramienta
source: readiness Reconstruction readiness conformance
---
The report evaluator belongs to the verifier of the repository. It is not a public REA tool.
```

Su regla de agregación es la que vale la pena copiar a tu propio harness:

```rule
label: nada más débil que pass suma a pass
source: readiness Required stages
---
A stage result of fail, unknown, unsupported, truncated, or skipped never adds up to pass.
```

```takeaways
- Pon ambos dossiers y el registro de comparación en una conexión antes de llamar a verify_reconstruction.
- Lee observed_status y unknown_ids de cada claim antes de leer el status overall.
- Trata un claim structural pasado como "mismo texto de Ghidra", y prueba el comportamiento y los bytes tú mismo.
- Exporta el bundle antes de close_binary, porque el cierre limpia los registros retenidos.
```

Sources: capture/out/10-mcp-22-verify-reconstruction.json, 10-mcp-20-compare-functions-percent-change.json, 10-mcp-21-compare-functions-total.json, 10-mcp-11-analyze-function-total-O1.json, 10-mcp-18-analyze-function-total-O2.json, 10-mcp-23-import-evidence-bundle-O1.json, 10-mcp-02-tools-list.json, 10-mcp-session.txt; rea at rea-agents-6.7.0 (27dc42d): src/domain/reconstructionVerification.ts, src/domain/reconstructionUnknowns.ts, src/domain/functionCallCoverage.ts, src/server/registerInvestigationTools.ts, src/server/registerFunctionComparisonTool.ts, src/domain/functionComparisonDimensions.ts, src/domain/evidence.ts, src/cliCommandNames.ts; rea docs/reconstruction-readiness.md