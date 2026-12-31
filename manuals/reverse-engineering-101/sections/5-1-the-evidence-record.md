# El registro Evidence

> Toda observación exitosa de rea es un registro estricto de dieciséis campos, y su id hashea el contenido semántico con el path del archivo fuera.

Un agent te dice que `_percent_change` devuelve 0 cuando `before` es 0. Quieres saber qué observó rea, qué motor lo dijo, y si la misma afirmación desde otra máquina llevaría el mismo id. La captura guarda la respuesta en [un registro Evidence](manuals/reverse-engineering-101/capture/out/10-mcp-09-analyze-function-percent-change-O1.json). Al terminar esta sección puedes leer los dieciséis campos de un registro Evidence y decir cuáles tres llevan la decisión. También puedes recalcular un id `ev_` desde un registro capturado.

## Un registro por cada observación exitosa

**Evidence record:** el único tipo de registro que rea devuelve por una observación exitosa. El schema es un objeto estricto con dieciséis campos. Se rechaza un registro con un campo extra, y también uno que omite un campo. Una operación sin conjuntos de caller o callee aún escribe `relationship_coverage`, con el valor `null`. El servidor MCP devuelve el registro canónico completo dos veces, como `structuredContent` y como una copia de texto {{mcp Tool results}}.

```listing
title: los dieciséis campos del registro del dossier de _percent_change
source: capture/out/10-mcp-09-analyze-function-percent-change-O1.json
lang: json
note: Los parámetros del profile, el resultado crudo, el resultado normalizado, nueve de las diez limitations y los diagnósticos de coverage están cortados. El kit reemplazó la copia de texto del registro con un marcador.
---
"evidence_id": "ev_b492c85eb9570bd5f8e866f94523122c8600ea0106603d90e9ea5445cf757b2a",
"subject": {
  "name": "ledger-arm64-O1",
  "digest": {
    "sha256": "01b5d08b08fb94678be5919d0e753d44b505a53107c95b94634f0e5d41c9e375"
  },
  "format": "mach-o",
  "architecture": "arm64",
  "local_path": "$CAPTURE/fixtures/ledger-arm64-O1"
},
"provider": {
  "id": "ghidra",
  "name": "Ghidra",
  "version": "12.1.4"
},
"analysis_profile": {
  …
  "digest": "3fc72c9b4b78498fb992b938f8f3389dc670244a293c1d40abf5e1d10162ed3b"
},
"predicate_type": "rea.analysis",
"operation": "analyze_function",
"parameters": {
  "procedure": "_percent_change"
},
"raw_result": {
  …
},
"normalized_result": {
  …
},
"confidence": "observed",
"authority": "shipped-artifact",
"environment": null,
"limitations": [
  "The session serves operations only after Ghidra reports default auto-analysis complete; incomplete analysis does not expose partial results.",
  …
],
"relationship_coverage": {
  "status": "complete",
  …
},
"locations": [],
"evidence_links": []
```

| Campo | En este registro | Qué guarda |
|---|---|---|
| `evidence_id` | `ev_b492c85eb957` y 52 dígitos hex más | `ev_` y un SHA-256 |
| `subject` | `ledger-arm64-O1`, sha256 `01b5d08b08fb`, `mach-o`, `arm64`, un path | el archivo analizado, o `null` |
| `provider` | `ghidra`, Ghidra, `12.1.4` | el motor que produjo el hecho |
| `analysis_profile` | digest `3fc72c9b4b7` | las configuraciones fijadas del motor, o `null` |
| `predicate_type` | `rea.analysis` | la clase de afirmación |
| `operation` | `analyze_function` | la herramienta que produjo el registro |
| `parameters` | `{"procedure": "_percent_change"}` | la entrada del llamante, como se dio |
| `raw_result` | el reporte de Ghidra | la forma del proveedor, o `null` |
| `normalized_result` | el dossier, 16 claves | el resultado canónico que lee el agent |
| `confidence` | `observed` | `observed`, `derived` o `inferred` |
| `authority` | `shipped-artifact` | uno de cinco tipos de fuente |
| `environment` | `null` | plataforma y aislamiento de una corrida, o `null` |
| `limitations` | 10 cadenas | lo que el hecho no cubre |
| `relationship_coverage` | `complete` | si los conjuntos de caller y callee están completos, parciales o desconocidos, o `null` para otras operaciones |
| `locations` | `[]` | direcciones, rangos, paths u offsets de archivo |
| `evidence_links` | `[]` | los ids `ev_` de los que este registro deriva |

El `format` del subject es uno de 28 nombres de contenedor, desde `mach-o` y `elf` hasta `javascript` y `directory`. La arquitectura es una de diez familias: `x86`, `x86_64`, `arm`, `arm64`, `mips`, `6502`, `riscv`, `powerpc`, `m68k` y `hexagon`. Solo el formato `raw-binary` puede tener la arquitectura `6502` o `m68k`. Una ubicación tiene una de cinco formas: `address`, `address-range`, `artifact-path`, `file-offset` o `file-offset-range`.

El handler MCP puede correr un chequeo previo antes de que arranque el motor. Construye el registro después de que el motor responde. Llama `createEvidence` con el objetivo activo, el proveedor y la operación. La misma llamada pasa los parámetros, el resultado, el profile, el resultado crudo, las limitations, las ubicaciones y los links.

Algunas herramientas dan un set de parámetros reducido al registro. El handler registra primero cualquier registro fuente, luego este registro, y luego lo devuelve. Dentro de una sesión de Ghidra, la sesión binaria hace la misma llamada.

Tres valores por defecto llenan lo que un productor deja fuera. Cuando el productor no nombra confidence ni authority, el registro recibe `observed` y `shipped-artifact`. El nombre del subject es el último segmento del path. Cuando no hay ningún objetivo, el registro recibe la limitation "Artifact identity is unavailable for this observation.".

## Confidence y authority

**Confidence:** una de tres palabras, `observed`, `derived` o `inferred`. Es una categoría, nunca un número. **Authority:** el tipo de fuente detrás del hecho, uno de `shipped-artifact`, `controlled-replay`, `historical-reference`, `external-service` o `analyst-inference`. Los dos campos los fija el productor, y las capturas muestran cuatro productores.

| Productor | `confidence` | `authority` | Registro |
|---|---|---|---|
| `analyze_function`, proveedor `ghidra` | `observed` | `shipped-artifact` | `10-mcp-09-analyze-function-percent-change-O1.json` |
| `binary_overview`, proveedor `rea-workflow` | `derived` | `shipped-artifact` | `05-analyze-arm64-O1.json` |
| `compare_functions`, proveedor `rea-function-comparison` | `derived` | `analyst-inference` | `10-mcp-20-compare-functions-percent-change.json` |
| `inspect_analysis_view`, proveedor `rea-analysis-view` | `derived` | `shipped-artifact` | `15-js-app-view-summary.json` |
| `record_unknown`, proveedor `rea-unknown-registry` | `derived` | `analyst-inference` | ninguno en la captura |

Lee `observed` con cuidado. En el dossier significa que rea registró lo que devolvió Ghidra, con los bytes en disco como autoridad. No significa que el pseudocódigo sea la fuente del programa. La documentación del proveedor lo dice. El assembly es el texto Listing completo de Ghidra, y el pseudocódigo es lo que produjo el descompilador de Ghidra {{ghidra Admitted function-analysis semantics}}.

El registro `binary_overview` es `derived`, porque un workflow de rea lo computó desde llamadas al proveedor. Su primera limitation lo dice: "Derived by an REA composed workflow." Las otras ocho son las limitations de Ghidra que hereda. Cada una empieza con el proveedor, su versión y la operación, por ejemplo "Ghidra (ghidra 12.1.4) read_binary_inventory_summary:" (`05-analyze-arm64-O1.json`). [La lección 35](phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns) construye un ledger en Python puro con las mismas tres palabras y las mismas cinco autoridades.

## Limitations, locations y links

`limitations` es un array de cadenas planas, y un productor agrega las suyas a las que hereda. El registro de comparación muestra ambos tipos. Su primera entrada es la automática para un registro sin subject. Las siguientes 26 son las limitations del dossier de ambos lados, cada una lleva el prefijo `Left:` o `Right:`.

```listing
title: los campos de confianza del registro compare_functions
source: capture/out/10-mcp-20-compare-functions-percent-change.json
lang: json
note: De las 27 limitations, se muestran las dos primeras.
---
"confidence": "derived",
"authority": "analyst-inference",
"environment": null,
"limitations": [
  "Artifact identity is unavailable for this observation.",
  "Left: Cancelling an active Ghidra request terminates its ephemeral database and discards session annotations. The selected target remains open; the next provider query imports the original artifact again.",
  …
],
"locations": [],
"evidence_links": [
  "ev_b492c85eb9570bd5f8e866f94523122c8600ea0106603d90e9ea5445cf757b2a",
  "ev_142cc943d8259d42ce5d62ad5eb0417fcde4de4ee9a20afbfe1fdbc51ed3d259"
]
```

`evidence_links` nombra los registros desde los cuales se computó un registro derivado. La comparación linkea los dos dossiers que comparó, y una vista linkea su registro padre. `locations` dice dónde en el artifact se vio el hecho. El registro JavaScript en `15-js-app.json` lleva una ubicación `artifact-path`, `artifact-root`. El dossier de Ghidra no lleva ninguna, porque sus direcciones viven dentro de `normalized_result`.

`analysis_profile` es parte de la identidad incluso cuando está vacío. El campo está siempre presente, como objeto de profile o como `null`, y ambos valores cuentan hacia la identidad del registro {{mcp Tool results}}.

Se rechaza con "Analysis profile provider does not match Evidence provider" un profile cuyo proveedor difiere del `provider` del registro. El digest del profile es un SHA-256 sobre el JSON canónico de su proveedor y parámetros. [La cache de snapshots](#s-snapshots-and-the-answer-cache) usa el mismo digest como parte de su clave.

## El id es un hash del contenido semántico

**Semantic projection:** la vista del registro que hashea el id. Conserva `subject.digest`, `subject.format` y `subject.architecture`, y deja fuera `subject.name` y `subject.local_path`. Todo otro campo entra como está, `relationship_coverage` también cuando su valor es `null`. La release 6.5.0 dejó fuera un campo de coverage `null` del hash. La release 6.7.0 por tanto rechaza el id de tal registro en un bundle 6.5.0 ([export e import](#s-evidence-bundles-export-and-import)).

El id es `ev_` seguido del SHA-256 de esa proyección en JSON canónico. Las claves de los objetos se ordenan como exige RFC 8785. `parseEvidence` recalcula el hash en cada registro que lee y rechaza una discrepancia con "Evidence semantic identifier does not match its record".

Puedes hacer la misma comprobación con unas cuantas líneas de Node. El script de abajo ordena claves, serializa sin espacios, deja fuera los dos campos de display, y hashea. Dale un archivo de bundle y un índice de registro para comprobar un registro de un bundle.

```javascript
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const canonical = (value) => {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
};

const file = JSON.parse(readFileSync(process.argv[2], "utf8"));
const pick = (value, index) => {
  if (value.response) return value.response.result.structuredContent;
  if (value.records) return value.records[index];
  return value;
};
const record = pick(file, Number(process.argv[3] ?? 0));
const { evidence_id, subject, ...rest } = record;
const projection = {
  subject: subject === null ? null : { digest: subject.digest, format: subject.format, architecture: subject.architecture },
  ...rest,
};
const digest = createHash("sha256").update(canonical(projection)).digest("hex");
console.log(evidence_id, evidence_id === `ev_${digest}` ? "match" : "mismatch");
```

Corrido en `05-analyze-arm64-O1.json`, imprime `ev_91bddcdbd53ddd56996c6009458495bbd91fdc8c885238b33432e67691cf1f06 match`, el id en la línea 2 de ese archivo. Corrido en `10-mcp-09-analyze-function-percent-change-O1.json`, coincide con `ev_b492c85eb9570bd5f8e866f94523122c8600ea0106603d90e9ea5445cf757b2a`. También coincide con el registro de comparación en `10-mcp-20` y, con el índice 0, con el primer registro dentro de `11-bundle-O1.json`. El path `$CAPTURE` enmascarado en `subject.local_path` no cambia nada, porque ese campo está fuera del hash.

Dos archivos de la captura no coinciden, y ambos enseñan la misma regla. `15-js-app.json` falla porque el kit cortó `graph` y `semantic_graph` de `normalized_result` con `--filter-output`. `15-js-app-view-summary.json` falla porque el kit enmascaró el directorio de captura como `$CAPTURE` dentro de `normalized_result.summary.input_path` y dentro de `locations`. Un path en `subject` está fuera del hash. Un path en cualquier otro lugar está dentro, y un registro que lleva uno recibe un id diferente en cada máquina.

```figure
id: fig-5-1
kind: structure
title: los dieciséis campos de un registro Evidence
claim: El id hashea los campos del registro excepto subject.name y subject.local_path, así que observar los mismos bytes da el mismo id en cualquier parte.
caption: Lee de arriba abajo. Las filas sólidas entran al hash y las filas discontinuas son campos de display. Los valores son de la captura de la función, con digests mostrados por sus primeros dígitos hex.
```

La máquina [Inside a Decompiler](https://aiengineeringfromscratch.com/inside-a-decompiler?symbols=off) archiva cada etapa de una descompilación en un ledger de evidencia. El ledger usa las mismas tres palabras de confianza y agrega una bandeja para los desconocidos. Este link abre la corrida con la tabla de símbolos apagada, para que puedas ver qué hechos se mueven de observed a unknown.

```takeaways
- Lee `confidence`, `authority` y `limitations` antes que `normalized_result`, y copia los tres a tus notas.
- Trata `observed` como "rea registró la salida del motor", nunca como "la fuente fue recuperada".
- Recalcula el id `ev_` de cada registro que recibas de otra máquina.
- Mantén los paths fuera de `normalized_result` y `locations` en tus propios registros, o el id cambia por máquina.
```

Sources: capture/out/10-mcp-09-analyze-function-percent-change-O1.json, capture/out/10-mcp-20-compare-functions-percent-change.json, capture/out/05-analyze-arm64-O1.json, capture/out/15-js-app.json, capture/out/15-js-app-view-summary.json, capture/out/11-bundle-O1.json; phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns; rea 6.7.0 at 27dc42d: src/domain/evidence.ts, src/domain/relationshipCoverage.ts, src/domain/canonicalDigest.ts, src/domain/analysisProfile.ts, src/domain/binaryTargetTypes.ts, src/server/registerEvidenceTools.ts, src/application/binary/BinarySession.ts, src/application/investigation/UnknownEvidence.ts; rea docs/mcp-contracts.md, rea docs/ghidra-provider.md; the Inside a Decompiler machine: scripts/decompiler-machine/model.mjs