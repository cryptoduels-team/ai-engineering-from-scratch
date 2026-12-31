# open_binary y el bridge headless

> open_binary bindea un objetivo a un proveedor sin importar Ghidra, y la primera llamada con Ghidra paga una importación headless, auto-análisis y un socket privado.

Tu agent abrió `ledger-arm64-O1` sobre MCP en menos de dos segundos y luego esperó varios segundos por `list_procedures`. Nada estaba mal. La llamada open no importó el archivo a Ghidra. La primera pregunta sí, y cada pregunta después de ella volvió en milisegundos.

Al terminar esta sección puedes leer el log del servidor de una sesión y nombrar el proceso que inició la primera consulta. También puedes predecir qué llamadas serán lentas.

## open_binary

```listing
title: el intercambio open_binary
source: capture/out/10-mcp-03-open-binary-O1.json
lang: json
note: La petición y el resultado. La copia de texto del resultado está cortada por el kit de captura.
---
"method": "tools/call",
"params": {
  "name": "open_binary",
  "arguments": {
    "path": "$CAPTURE/fixtures/ledger-arm64-O1",
    "provider_id": "ghidra"
  }
}
…
"structuredContent": {
  "result": {
    "path": "$CAPTURE/fixtures/ledger-arm64-O1",
    "format": "mach-o",
    "kind": "executable",
    "sha256": "01b5d08b…",
    "architecture": "arm64"
  }
}
```

El handler llama `session.open` con el path y el id del proveedor, y luego devuelve cinco campos: `path`, `format`, `kind`, `sha256` y `architecture`. Para llenarlos rea lee los bytes mágicos: `7f 45 4c 46` para ELF, `MZ` para DOS y PE, y cuatro valores de Mach-O. Hashea el archivo entero en chunks de 64 KiB.

Un archivo sin cabecera necesita un `format` explícito. Con `format: "raw-binary"` también das `architecture` y `entry_point`, y el resultado añade `entry_point`. Aquí rea rechaza un módulo WebAssembly y lo envía a `inspect_wasm_artifact`. Para todo otro objetivo, rea selecciona el proveedor que pediste, y `binary_session` registra esa elección.

La selección espera las comprobaciones de disponibilidad del proveedor. El log del servidor de la captura muestra cerca de 1.6 s en el primer `open_binary` y 0.4 s en el segundo. Los docs de diseño permiten la espera: una comprobación de disponibilidad puede esperar por los comandos que le poseen. La release 6.5.0 respondió las mismas llamadas en 36 ms y 1 ms. Ninguna versión importa el objetivo en este paso.

```listing
title: el binding que reporta binary_session
source: capture/out/10-mcp-04-binary-session.json
lang: json
note: Cortado al binding del proveedor y a la identidad del servidor. Las listas de capabilities, candidatos y disponibilidad de herramientas están cortadas.
---
"open": true,
…
"analysis_provider_binding": {
  "provider": {
    "id": "ghidra",
    "name": "Ghidra",
    "version": "12.1.4"
  },
  "selection_source": "request",
  "analysis_profile": {
    …
    "digest": "3fc72c9b…"
  }
},
…
"server_identity": {
  "package": {
    "name": "rea-agents",
    "version": "6.7.0",
    …
  },
  …
  "sdk": {
    "server": "2.3.1",
    …
  },
  "negotiated_protocol_version": "2025-06-18",
  …
```

`selection_source: "request"` dice que el agent escogió Ghidra. El digest del profile es el que lleva cada registro de Ghidra de este objetivo. Los docs dicen el límite de la llamada open en una oración:

```rule
label: lo que open_binary no hace
source: mcp §Ghidra first-query deadlines and recovery
---
`open_binary` picks the target and binds the provider. It does not prove that Ghidra has finished the import of the target.
```

## La primera llamada con Ghidra detrás

```listing
title: seis llamadas del índice de la sesión
source: capture/out/10-mcp-session.txt
lang: text
note: Las líneas 03 a 08 del índice. El tiempo entre paréntesis lo mide el cliente de captura alrededor de cada llamada, cambia en cada corrida y está cortado.
---
03  tools/call open_binary              ok     -> 10-mcp-03-open-binary-O1.json  (…)
04  tools/call binary_session           ok     -> 10-mcp-04-binary-session.json  (…)
05  tools/call list_procedures          ok     -> 10-mcp-05-list-procedures.json  (…)
06  tools/call procedure_assembly       ok     -> 10-mcp-06-procedure-assembly-grade.json  (…)
07  tools/call xrefs                    ok     -> 10-mcp-07-xrefs-grade.json  (…)
08  tools/call list_strings             ok     -> 10-mcp-08-list-strings.json  (…)
```

```listing
title: las mismas llamadas en el log del servidor
source: capture/out/10-mcp-server.log
lang: jsonl
note: Las primeras cinco líneas del stderr de rea mcp. durationMs se mide dentro del servidor. Los valores de tiempo y durationMs cambian en cada corrida y están cortados.
---
{"level":30,"time":…,"application":"rea","mode":"mcp","layer":"server","tool":"open_binary","durationMs":…,"status":"ok","msg":"MCP tool execution completed"}
{"level":30,"time":…,"application":"rea","mode":"mcp","layer":"server","tool":"list_procedures","durationMs":…,"status":"ok","msg":"MCP tool execution completed"}
{"level":30,"time":…,"application":"rea","mode":"mcp","layer":"server","tool":"procedure_assembly","durationMs":…,"status":"ok","msg":"MCP tool execution completed"}
{"level":30,"time":…,"application":"rea","mode":"mcp","layer":"server","tool":"xrefs","durationMs":…,"status":"ok","msg":"MCP tool execution completed"}
{"level":30,"time":…,"application":"rea","mode":"mcp","layer":"server","tool":"list_strings","durationMs":…,"status":"ok","msg":"MCP tool execution completed"}
```

El kit de captura registra el patrón en su README. La primera llamada con Ghidra detrás después de `open_binary` toma 5 a 7 s. Cada llamada posterior sobre el mismo objetivo toma menos de 100 ms. La diferencia es el arranque de Ghidra. `GhidraClient.callTool` espera `start()` antes de encolar cualquier petición, así que la primera llamada paga la secuencia entera en `#startWithin`:

1. Crea una raíz de runtime privada nombrada `rea-ghidra-` con un sufijo aleatorio bajo la raíz de la sesión.
2. Asigna el endpoint, un Unix socket en macOS y Linux.
3. Copia el objetivo al root como `target-01b5d08b08fb.bin`, hasheando mientras copia, y rechaza una discrepancia de digest.
4. Emite un token aleatorio de 32 bytes y un run id.
5. Escribe `session.json` con `transport`, `endpoint_path`, `token`, `run_id`, `target_sha256`, `provider_version` y `profile_digest`.
6. Inicia Java y espera que el bridge acepte una conexión.

**Headless import:** una corrida de Ghidra sin ventana que importa un archivo a un proyecto y corre los analizadores por defecto. En macOS y Linux, rea no corre el shell script `analyzeHeadless`. Le pide a `LaunchSupport.jar` de Ghidra el entorno y los argumentos de la JVM, y luego corre `java` él mismo. El heap es `-Xmx2G` salvo que estén fijados `GHIDRA_HEADLESS_MAXMEM` o `GHIDRA_MAXMEM`. El comando añade `-Djava.awt.headless=true` y nombra la clase `ghidra.Ghidra` con `ghidra.app.util.headless.AnalyzeHeadless`.

Los docs dan la razón del arranque directo. En plataformas Apple los wrappers de shell esconden su entorno de las comprobaciones de propiedad. Con los wrappers en su lugar, rea no podía cancelar el grupo de procesos con seguridad durante el arranque {{install §Ghidra}}.

Los argumentos headless vienen en un orden fijo:

- el root del proyecto y el nombre del proyecto `rea-project`
- `-import` con el objetivo copiado
- `-readOnly` y `-deleteProject`
- `-log` y `-scriptlog` hacia la raíz de runtime, y `-scriptPath` en el directorio del bridge
- `-postScript ReaGhidraNoReturnFix.java`
- `-postScript ReaGhidraBridge.java` con el path de `session.json`, al final

Algunos objetivos y configuraciones necesitan más argumentos. Un raw binary, un archivo DOS o un override de lenguaje añade un loader y un processor. Las seeds y los analizadores desactivados añaden pre-scripts. Los fixtures de este manual no necesitan ninguno de ellos.

```figure
id: fig-4-1
kind: sequence
title: un open y tres preguntas sobre MCP
claim: La llamada open devuelve tras las comprobaciones de disponibilidad sin importar, la primera espera segundos por la importación headless, y la siguiente menos de 100 ms.
caption: El tiempo corre hacia abajo. Las flechas sólidas son llamadas, las flechas discontinuas son respuestas. Los carriles violet son el cliente de Ghidra de rea y el bridge Java dentro de analyzeHeadless. Los tiempos son los rangos que registran las notas del kit. De capture/out/10-mcp-server.log y 10-mcp-session.txt.
```

## El bridge del lado de Java

`ReaGhidraBridge.java` es un script de Ghidra que corre después de la importación y los analizadores. Su `run()` lee `session.json` y lo borra, y luego exige un programa importado. Comprueba que la versión de Ghidra iguala `provider_version` y compara el SHA-256 propio del programa con `target_sha256` en tiempo constante. Luego termina la transacción del script, inicializa el descompilador y sirve. En un Unix socket bindea el path, fija el modo a `rw-------` y acepta un cliente.

Cada petición es una línea JSON, `{ id, token, method, params }`. Cada respuesta es `{ id, ok: true, result }` o `{ id, ok: false, error: { code, message } }`, y rea la parsea con un schema estricto. `list_procedures` fue la petición 2 en ese socket, después del `ping` del handshake, y tomó pocos milisegundos del lado de Java. Los segundos antes de él fueron la importación y los analizadores.

```figure
id: fig-4-2
kind: tree
title: la raíz de runtime privada de una sesión
claim: Una sesión posee un directorio con el proyecto, la copia hasheada del objetivo, el descriptor, el socket y los logs, y close_binary lo borra.
caption: Lee de arriba abajo. Cada entrada nombra el archivo o directorio y qué lo escribe. De src/ghidra/GhidraLauncher.ts y src/ghidra/GhidraClient.ts en rea 6.7.0, y capture/out/05-analyze-arm64-O1.json para el nombre del documento.
```

## Deadlines y el cierre

rea permite 330,000 ms para el arranque, fijado por `REA_GHIDRA_STARTUP_TIMEOUT_MS`. En el Mac de la captura el arranque tomó 5 a 7 s, y el límite que hay que vigilar es el del cliente. El SDK de cliente fijado 2.3.1 espera 60,000 ms por defecto, así que puede cancelar antes del deadline de arranque de REA {{mcp §Ghidra first-query deadlines and recovery}}.

Los docs registran cerca de 64 s en un fixture de Linux y cerca de 163 s en Windows. Fija el deadline del cliente desde tu primera ejecución en tu propia máquina.

`close_binary` toma una fracción de segundo en el log. El cliente envía `shutdown` al bridge con un límite de 10 s, el bridge desecha el descompilador, y `-deleteProject` quita el proyecto. El siguiente `open_binary` sobre `ledger-arm64-O2` tomó cerca de 0.4 s. Su primer `analyze_function` tomó segundos otra vez, porque cada sesión nueva del proveedor importa el objetivo otra vez a un proyecto temporal nuevo {{mcp §Ghidra first-query deadlines and recovery}}.

```takeaways
- Espera que la primera llamada con Ghidra detrás de `open_binary` tome segundos y el resto milisegundos.
- Fija el deadline del cliente MCP desde un cold start medido en tu propia máquina.
- Haz cada pregunta que tengas antes de `close_binary`, porque el proyecto se borra.
- Lee `durationMs` en el log del servidor para separar el tiempo de rea del tiempo de Ghidra.
```

Sources: capture/out/10-mcp-03-open-binary-O1.json, capture/out/10-mcp-04-binary-session.json, capture/out/10-mcp-session.txt, capture/out/10-mcp-server.log, capture/out/05-analyze-arm64-O1.json, capture/README.md; rea 6.7.0 at 27dc42d: src/server/registerSessionTools.ts, src/contracts/sessionLifecycleInputs.ts, src/domain/binaryTarget.ts, src/application/BinaryTargetResolver.ts, src/ghidra/GhidraClient.ts, src/ghidra/GhidraTransport.ts, src/ghidra/GhidraTargetSnapshot.ts, src/ghidra/GhidraLauncher.ts, src/ghidra/GhidraJavaLaunch.ts, src/ghidra/GhidraClientWire.ts, src/ghidra/protocol.ts, src/config/providerStartupTimeout.ts, src/application/binary/AnalysisProviderRegistry.ts, bridge/ghidra/ReaGhidraBridge.java; rea docs/mcp-contracts.md, rea docs/installation.md, rea docs/tool-design.md; the 6.5.0 recording of capture/out/10-mcp-server.log in commit 99d70723c of this repository