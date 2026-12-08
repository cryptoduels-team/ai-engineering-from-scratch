# Glosario

> Cada término de abajo tiene un solo significado en todo el manual, y nombra la sección que lo define.

Cada término se define una vez, en la sección que nombra la última columna, con las fuentes que esa sección cita. Los significados de abajo vienen del fuente de rea en el tag, su documentación, las especificaciones y las capturas.

| Término | Significado en este manual | Definido en |
|---|---|---|
| Analysis profile | Las configuraciones fijadas del proveedor, hasheadas sobre JSON canónico RFC 8785, así una versión de contrato cambiada cambia el digest | [1.2](#s-rea-function-end-to-end) |
| Analysis snapshot cache | La tabla en memoria de una sesión que guarda hasta 10,000 respuestas cacheadas para una identidad de objetivo | [5.3](#s-snapshots-and-the-answer-cache) |
| Application graph | El modelo neutral del proveedor de una aplicación JavaScript como nodos y aristas dirigidas, construido solo desde sintaxis, con un bloque de evidencia en cada arista | [6.1](#s-analyze-javascript-application) |
| Artifact graph | El inventario que rea construye de un archivo y los archivos dentro de él: un nodo por contenido distinto por SHA-256, una ocurrencia por lugar, y una arista del contenedor al miembro | [3.1](#s-inspect-artifact) |
| Authority | El tipo de fuente detrás de un hecho: `shipped-artifact`, `controlled-replay`, `historical-reference`, `external-service`, o `analyst-inference` | [5.1](#s-the-evidence-record) |
| Basic block | Una corrida de instrucciones con una entrada arriba y una salida abajo | [4.3](#s-procedure-assembly) |
| Basic blocks | La lista `basic_blocks` de un dossier, con direcciones de fin exclusivas | [1.2](#s-rea-function-end-to-end) |
| Bridge | `ReaGhidraBridge.java`, el post-script de Ghidra que sirve una línea JSON por petición en un Unix socket | [1.1](#s-rea-providers-and-evidence) |
| Capability | Un grupo de operaciones que comparten un flag `available`, una razón y un código cuando no está disponible, los efectos que de los siete son ciertos, y limitaciones | [2.3](#s-rea-capabilities) |
| Circumvention | Bajo 17 U.S.C. 1201(a)(3)(A), evitar, saltar, quitar, desactivar o debilitar una medida tecnológica sin la autoridad del dueño del copyright | [2.1](#s-the-readme-use-rule-and-the-law) |
| Claim status | `pass`, `fail`, o `unknown` para un claim de `verify_reconstruction`, desde limitaciones de autoridad, el status observado, y unknowns abiertos, en ese orden | [7.1](#s-verify-reconstruction) |
| Composed operation | Una operación de rea construida de otras operaciones, con proveedor `rea-workflow` y `confidence: "derived"` | [3.4](#s-analyze-overview) |
| Confidence | Una de tres palabras, `observed`, `derived`, o `inferred`, nunca un número | [5.1](#s-the-evidence-record) |
| Decompiler artifact | Una línea de pseudocódigo que el descompilador necesitó y que ninguna línea fuente produjo | [4.6](#s-analyze-function-and-pseudocode) |
| Dossier | El registro compuesto de una función que devuelve `analyze_function`, construido de cinco fuentes de Ghidra | [4.6](#s-analyze-function-and-pseudocode) |
| Evidence | El único tipo de registro que devuelve toda llamada de análisis exitosa, un objeto estricto con 16 campos | [1.1](#s-rea-providers-and-evidence) |
| Evidence bundle | Un objeto JSON con siete arrays: `artifacts`, `providers`, `environments`, `scenarios`, `captures`, `unknowns`, y `records` | [5.4](#s-evidence-bundles-export-and-import) |
| Evidence ledger | La tabla que un agent lleva durante una investigación: una fila por claim con su clase, su id de Evidence, y su límite | [8.2](#s-an-agent-investigation) |
| Evidence record | El tipo de registro en sí, como [la Parte 5](#p-5) lo lee campo por campo | [5.1](#s-the-evidence-record) |
| File offset | La posición de un byte en el archivo, contada desde cero | [3.3](#s-address-to-file-offset) |
| Function body | El conjunto de direcciones que Ghidra asigna a una función, reportado como rangos con fines inclusivos | [4.2](#s-list-procedures-and-function-bodies) |
| Function match | Cómo `compare_functions` decidió que dos dossiers describen la misma función, `matched` por `symbol` en las capturas | [5.5](#s-compare-and-compare-functions) |
| Function starts | La tabla de deltas LEB128 en una imagen Mach-O que nombra cada entrada de función | [4.4](#s-xrefs-and-the-jump-table) |
| Ghidra provider | El adaptador de rea que maneja un Ghidra instalado vía `analyzeHeadless`, fijado a 12.1.4 y JDK 21 | [2.2](#s-rea-doctor-and-the-ghidra-provider) |
| Headless import | Una corrida de Ghidra sin ventana que importa un archivo a un proyecto y corre los analizadores por defecto | [4.1](#s-open-binary-and-the-headless-bridge) |
| Input grid | La lista de celdas de entrada que un proof harness alimenta al original y al rebuild, una clase de celdas por hazard | [7.2](#s-a-proof-harness-outside-rea) |
| Jump table | Una tabla de direcciones de código que un salto indirecto indexa | [4.4](#s-xrefs-and-the-jump-table) |
| Load command | Un registro después de la cabecera Mach-O, con un tipo `cmd` y un `cmdsize` | [3.2](#s-inspect-binary-layout-and-the-load-image) |
| Procedure | La identidad de una función en un dossier: dirección, rangos del cuerpo, firma, y clasificación | [1.2](#s-rea-function-end-to-end) |
| Provider | Un motor de análisis detrás de una interfaz. La sesión binaria tiene cuatro candidatos en 6.7.0: `hopper`, `ghidra`, `ida`, y `kuna` | [1.1](#s-rea-providers-and-evidence) |
| Query id | `query_` y el SHA-256 de la identidad del objetivo, el binding, la operación, y los parámetros de una respuesta cacheada | [5.3](#s-snapshots-and-the-answer-cache) |
| References | Las aristas entrantes y salientes de un dossier, cada una con un tipo de referencia de Ghidra | [1.2](#s-rea-function-end-to-end) |
| Relocation masking | Poner en cero cada campo de reubicación en ambas funciones antes de comparar bytes, luego comparar los registros y leer los bytes a los que apuntan | [7.2](#s-a-proof-harness-outside-rea) |
| Residual unknown | Una pregunta que la evidencia aún no resuelve, guardada como registro con un id `unk_`, una cadena de revisiones, un status, y la evidencia que la cerraría | [5.2](#s-residual-unknowns-and-coverage) |
| Semantic projection | La vista de un registro que el id hashea, con `subject.name` y `subject.local_path` fuera | [5.1](#s-the-evidence-record) |
| Snapshot file | El archivo JSON que `close_binary` escribe y `open_binary` lee, con la identidad del objetivo, el binding, las entradas de cache, y el Evidence bundle | [5.3](#s-snapshots-and-the-answer-cache) |
| Specification | La entrada de `verify_reconstruction`: un nombre y al menos un claim con una clase, una dimensión, y un id de comparación | [7.1](#s-verify-reconstruction) |
| Startup deadline | El tiempo que rea permite a Ghidra importar, analizar, conectar y reportar healthy, 330,000 ms por defecto | [8.1](#s-the-rea-mcp-server) |
| `Surface` | La manera en que un llamante alcanza la sesión: el CLI one-shot o el servidor MCP | [1.1](#s-rea-providers-and-evidence) |
| Target snapshot | La copia privada de la entrada que el lanzador de Ghidra importa con `-readOnly` y `-deleteProject` y borra cuando la sesión cierra | [5.3](#s-snapshots-and-the-answer-cache) |
| Target text | Cada string, nombre de símbolo, comentario y línea de pseudocódigo que un resultado copia del archivo analizado, para citar y nunca para actuar sobre él | [8.2](#s-an-agent-investigation) |
| Thunk | Una función pequeña cuyo único trabajo es saltar a otra función | [4.2](#s-list-procedures-and-function-bodies) |
| Tool catalog | Las 207 herramientas que el servidor MCP anuncia en `tools/list`, disponibles o no | [8.1](#s-the-rea-mcp-server) |
| Value table | Una tabla de datos que una carga indexa, así una instrucción devuelve uno de varios valores | [4.4](#s-xrefs-and-the-jump-table) |
| Virtual address | La posición de un byte en memoria después de que el loader mapea el segmento que lo contiene | [3.3](#s-address-to-file-offset) |

Sources: the definition paragraphs of every file under sections/; rea at 27dc42d: src/domain/evidence.ts, src/domain/evidenceBundle.ts, src/domain/residualUnknown.ts, src/domain/reconstructionVerification.ts, src/config/providerStartupTimeout.ts, src/contracts/toolOutputSchemaPrimitives.ts; capture/out/02-capabilities.json; rea docs/mcp-contracts.md