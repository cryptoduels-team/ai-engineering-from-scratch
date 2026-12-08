# ResidualUnknown, record_unknown y coverage

> Un unknown es un registro durable con su propio id y cadena de revisiones, y una lista vacía en cualquier resultado te dice que compruebes la coverage.

El [dossier](manuals/reverse-engineering-101/capture/out/10-mcp-09-analyze-function-percent-change-O1.json) de `_percent_change` lista `"callees": []`. Un agent lee esa línea y escribe que la función no llama a nada. El registro apoya menos que eso. Dice qué llamadas resolvió Ghidra, y rea tiene un tipo de registro para lo que sigue abierto. Al terminar esta sección puedes leer los campos de un ResidualUnknown, abrir uno con `record_unknown`, y decir qué prueba una lista vacía.

## What an empty list proves

El dossier tiene un array `callees` vacío y, 840 líneas después, una limitation sobre él. Los callees guardan solo objetivos resueltos. El registro dice que este conjunto es completo: `relationship_coverage.status` es `complete`, y `unresolved_calls` está vacío. Completo significa que Ghidra devolvió cada referencia de llamada resuelta. No significa que Ghidra encontró cada llamada que el programa puede hacer en runtime.

```listing
title: una lista vacía y la limitation que la matiza
source: capture/out/10-mcp-09-analyze-function-percent-change-O1.json
lang: json
note: La línea 1052 y la línea 1894 del archivo. Todo lo que hay entre medio está cortado.
---
"callees": [],
…
"Resolved reference metadata identifies computed, indirect, external, call, jump, and data edges; unresolved targetless flows remain unknown, and function classifications distinguish thunks and externals.",
```

La documentación del proveedor dice el mismo límite: las listas de callers y callees guardan solo funciones que Ghidra resolvió {{ghidra Admitted function-analysis semantics}}.

La regla de diseño detrás de toda herramienta de rea es todavía más corta: una coverage faltante significa unknown, no ausencia {{design Define the contract}}.

**Relationship coverage:** el campo `relationship_coverage` de un registro Evidence, que dice qué tan completos están los conjuntos de callers y callees. Su status es `complete`, `partial` o `unknown`. Un valor `partial` lista sus limitations y puede nombrar la dirección limitada. Un valor `unknown` da una razón. Cuando un proveedor no reporta coverage para `procedure_callers` o `procedure_callees`, rea escribe `unknown`. Un registro de cualquier otra operación que no reporta coverage tiene `null`.

Las advertencias del proveedor se quedan en `limitations` y no vuelven la coverage partial. El mismo contrato fija el límite de `complete`. Significa que rea devolvió el conjunto sin un límite de lectura conocido. No afirma cada arista que podría ocurrir en runtime {{design Define the contract}}.

Una parte del dossier sí declara su coverage en números. El value flow reporta si fue truncado y cuántas operaciones, entradas y aristas omitió. `inspect-evidence-bundle` repite esos números por cada dossier de un bundle.

```listing
title: los números de coverage de un dossier en el summary del bundle
source: capture/out/11-inspect-evidence-bundle-O1.json
lang: json
note: Uno de los ocho registros. Los campos antes de native_dossier están cortados.
---
"native_dossier": {
  "available": true,
  "procedure_address": "0x100000500",
  "procedure_name": "_percent_change",
  "value_flow": {
    "status": "observed",
    "truncated": false,
    "omitted_operations_lower_bound": 0,
    "known_omitted_inputs": 0,
    "known_omitted_edges": 0
  }
}
```

Un cero aquí es un conteo que rea respalda. Un array vacío en otra parte es un conteo sin tal afirmación. El contrato dice para qué sirven esos campos: `native_dossier.value_flow` reporta truncamiento, metadata no disponible y metadata desconocida por sí solo {{mcp Tool results}}.

Dos listas vacías más en la captura llevan la misma lección. `rea compare` en `14-compare-bundles.json` lista diez registros que están en un bundle solo. Clasifica cada uno como `unknown` con el conclusion kind `unresolved_branch`, porque un bundle no tiene un marcador que diga que es completo ([compare](#s-compare-and-compare-functions)). La vista de summary de JavaScript en `15-js-app-view-summary.json` reporta `"semantic_unknowns": 118` para una aplicación de seis archivos. Marca la coverage semántica `unknown` ([el graph de la aplicación](#s-analyze-javascript-application)). [La figura](#fig-5-3) pone las tres listas lado a lado.

```figure
id: fig-5-3
kind: comparison
title: tres listas vacías y qué prueba cada una
claim: Un array callees vacío con coverage completa, un conteo de unknown en cero, y un registro de un solo lado de un bundle prueban cada uno que nada fue observado, nunca que nada existe.
caption: Lee cada columna de arriba abajo, desde el valor capturado hasta las palabras del propio registro hasta lo que puedes decir. De capture/out/10-mcp-09-analyze-function-percent-change-O1.json, 10-mcp-14-export-evidence-bundle-O1.json y 14-compare-bundles.json.
```

## El registro ResidualUnknown

**Residual unknown:** una pregunta que la evidencia aún no resuelve. Se guarda como un registro con un id `unk_`, una cadena de revisiones, un status, y la evidencia que la cerraría. Un residual unknown tiene estos campos.

| Campo | Valores |
| --- | --- |
| `unknown_id` | `unk_` y un SHA-256 de `domain`, `question`, `scope_digest` y `comparison_conclusion_scope` cuando estén presentes |
| `revision` | un entero desde 1 |
| `previous_revision_digest` | el digest de la revisión anterior, o `null` para la revisión 1 |
| `revision_digest` | SHA-256 del registro sin este campo |
| `scope_digest` | el SHA-256 del artifact del subject, o `null` |
| `question` | texto no vacío, con espacios colapsados |
| `status` | `open`, `investigating`, `blocked`, `contradicted` o `resolved` |
| `severity` | `low`, `medium`, `high` o `critical` |
| `domain` | texto libre, `function-comparison` para las comparaciones propias de rea |
| `comparison_conclusion_scope` | opcional: el id `ev_` de la comparación y las dimensiones de las que trata el unknown, solo en el dominio `function-comparison` |
| `supporting_evidence_ids`, `contradicting_evidence_ids` | ids `ev_`, sin ningún id en ambas listas |
| `required_authority`, `required_confidence`, `required_environment` | qué evidencia resolvería la pregunta |
| `recommended_probes` | pares de `operation` y `rationale` |
| `relationships` | `depends-on`, `related-to` o `contradicts` a otro id `unk_` |
| `resolution` | `null`, o `verified` con al menos un id `ev_`, o `withdrawn`, o `out-of-scope` |
| `mutation_evidence_ids` | los ids `ev_` de los registros que cambiaron este unknown, al menos uno |

El schema rechaza un registro que rompa una de las once reglas. Cuatro de ellas mantienen la identidad y la cadena de revisiones sanas. El id del unknown debe coincidir con el hash de sus propios campos. El revision digest debe coincidir. Solo la revisión 1 no tiene predecesora. Solo un unknown resuelto lleva una resolution.

Las otras siete comprueban la evidencia y los links. Un unknown contradicted necesita evidencia que contradiga. Un unknown no puede relacionarse consigo mismo, y ninguna relación puede aparecer dos veces. Ningún id de evidencia puede aparecer dos veces en una lista, y ningún id puede apoyar y contradecir el unknown a la vez. Un comparison scope debe nombrar una comparación que apoye o contradiga el unknown. Se permite solo en el dominio `function-comparison`.

El id hace que la pregunta sea la identidad. `createResidualUnknown` colapsa los espacios en la pregunta, luego hashea el JSON canónico de `domain`, `question`, `scope_digest` y el comparison scope cuando el unknown lo tiene. La misma pregunta en el mismo dominio sobre el mismo objetivo siempre tiene el mismo id `unk_`. Un segundo `record_unknown` con esa pregunta responde por tanto `already-exists`. El primer status es `contradicted` cuando la entrada nombra evidencia que contradice, y `open` en otro caso.

Un cambio es una revisión nueva, nunca una edición. `update_unknown` toma `expected_revision` y el estado nuevo completo. El ledger responde `not-found` para un id de unknown y `revision-conflict` cuando la revisión esperada está vieja. La revisión nueva tiene `revision` más uno y el viejo `revision_digest` como su `previous_revision_digest`.

`list_unknowns` filtra por `status`, `severity` y `domain`, y devuelve las cabezas actuales en orden de id. Por defecto las devuelve todas. Dale `offset` y `limit` para obtener una página. El resultado da `total` y `next_offset`, que es `null` en la última página.

Cada mutación es en sí misma un registro Evidence. Su proveedor es `rea-unknown-registry` versión `1` y su predicate type es `rea.residual-unknown-mutation`. Su confidence es `derived` y su authority es `analyst-inference`. Lleva una limitation: "Registry mutation evidence records analyst intent, not proof of the answer." Los `mutation_evidence_ids` del unknown nombran esos registros, así que los dos ledgers comparten una historia ligada por hash.

```figure
id: fig-5-2
kind: structure
title: un ResidualUnknown y su cadena de revisiones
claim: Un unknown conserva su id entre revisiones, cada revisión nombra el digest de la anterior, y cada cambio escribe su propio registro Evidence.
caption: Lee de izquierda a derecha. La revisión 1 es el unknown que registerFunctionComparisonTool.ts registra para la comparación de _total en la captura de comparación. La columna derecha muestra los campos que una llamada a update_unknown cambia.
```

## Unknowns que rea abre solo

Los agents abren unknowns con `record_unknown`, y rea abre algunos solo. `compare_functions` registra uno cada vez que su status no es `unchanged`. El dominio es `function-comparison`. Una comparación `changed` recibe severity `medium`. Su evidencia de apoyo es el dossier izquierdo y el registro de comparación, y su evidencia que contradice es el dossier derecho, así que su primer status es `contradicted`.

Una comparación `unknown` recibe severity `high`, y los tres registros la apoyan. Cada unknown nombra la comparación en `comparison_conclusion_scope`. Una comparación `changed` nombra ahí sus dimensiones cambiadas. Una comparación `unknown` nombra sus dimensiones unknown y agrega la dimensión `overall`. Ambos piden authority `shipped-artifact` y confidence `observed`, y ambos recomiendan una probe: `analyze_function`, con la rationale "Capture complete dossiers for both functions under the same target context."

La captura tocó esta regla dos veces. La comparación de `_total` en `10-mcp-21-compare-functions-total.json` fue `changed`, así que abrió un unknown `medium` con status `contradicted`. La comparación de `_percent_change` en `10-mcp-20-compare-functions-percent-change.json` fue `unknown` en su dimensión de referencias. Abrió un unknown `high` con status `open`, acotado a `overall` y `references`.

Ningún archivo muestra ninguno de los dos registros, porque ambas exportaciones de bundle corrieron antes que cualquier comparación. Cada conteo en la captura lee por tanto `"unknowns": 0` o `"unknown_revisions": 0`. El summary de `rea compare` lleva contadores separados para la historia de unknowns, `unknowns_added`, `unknowns_advanced` y `unknowns_diverged` (`14-compare-bundles.json`), y todos están en cero por la misma razón.

Las herramientas de workflow hacen lo mismo cuando no pueden terminar. El catálogo de errores visibles para el usuario en el tag lista la pregunta que cada una registra, por ejemplo "Does the reconstruction satisfy every declared claim?" para la verificación de reconstrucción. [La lección 35](phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns) construye el mismo ledger en Python, con la pregunta como identidad y la authority requerida como condición de cierre.

```takeaways
- Lee `relationship_coverage` y `limitations` antes de llamar "ninguno" a una lista vacía.
- Registra una pregunta abierta con `record_unknown`, y nombra la authority que la cerraría.
- Pasa `expected_revision` a `update_unknown`, y relee el unknown después de un `revision-conflict`.
- Cierra un unknown solo con `evidence_ids` de registros observados, nunca con una frase.
```

Sources: capture/out/10-mcp-09-analyze-function-percent-change-O1.json, capture/out/11-inspect-evidence-bundle-O1.json, capture/out/10-mcp-14-export-evidence-bundle-O1.json, capture/out/10-mcp-20-compare-functions-percent-change.json, capture/out/10-mcp-21-compare-functions-total.json, capture/out/14-compare-bundles.json, capture/out/15-js-app-view-summary.json; phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns; rea 6.7.0 at 27dc42d: src/domain/residualUnknown.ts, src/domain/relationshipCoverage.ts, src/domain/evidence.ts, src/application/binary/BinarySession.ts, src/application/investigation/EvidenceLedger.ts, src/application/investigation/UnknownEvidence.ts, src/server/registerSessionRecordTools.ts, src/server/registerFunctionComparisonTool.ts, src/server/recordDerivedEvidence.ts, docs/user-visible-errors.csv; rea docs/ghidra-provider.md, rea docs/tool-design.md, rea docs/mcp-contracts.md