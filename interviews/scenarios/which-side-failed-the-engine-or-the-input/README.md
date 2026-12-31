---
id: which-side-failed-the-engine-or-the-input
title: Which side failed, the engine or the input
card: scenarios
kind: incident
level: 2
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, screen]
tags: [errors, mcp, reverse-engineering, retries, agents]
minutes: 20
lessons: [phases/14-agent-engineering/26-failure-modes-agentic]
manuals: []
practice: []
cheatsheet: []
related: [scenarios/an-empty-list-is-not-none]
updated: 2026-11-03
system:
  version: rea 6.7.0 at 27dc42d with the Ghidra provider
  model: no model; the fixtures are the ledger binaries built at -O1 and -O2
  hardware: un Mac aarch64
source:
  - manuals/reverse-engineering-101/capture/out/00-commands.txt
  - manuals/reverse-engineering-101/capture/out/04-inspect-binary-layout.json
  - manuals/reverse-engineering-101/capture/out/10-mcp-session.txt
  - manuals/reverse-engineering-101/capture/out/10-mcp-13-analyze-function-missing.json
  - manuals/reverse-engineering-101/capture/out/10-mcp-server.log
  - manuals/reverse-engineering-101/sections/r-3-errors.md
  - manuals/reverse-engineering-101/sections/8-1-the-rea-mcp-server.md
---

## Situación

Un equipo envuelve rea en un pipeline de agent que analiza binarios durante la noche. El wrapper tiene una regla para fallos: en cualquier llamada fallida, cierra el target, para el proceso Java, abre el target de nuevo, y reintenta. El log nocturno muestra que el engine se reinició once veces, cada reinicio seguido del mismo fallo, y la importación del target se pagó de nuevo cada vez. Dos fallos aparecen en el log, y el wrapper los trató del mismo modo.

El primero vino de la línea de comandos en la Mac que corre el pipeline: una inspección de layout de un archivo de objeto salió con 1. El segundo vino de la sesión MCP: `analyze_function` devolvió un error para un nombre de procedimiento que el agent había tipeado. Tienes el record del comando, los dos envelopes de error, el índice de la sesión y el registro del servidor. Di qué fue cada fallo, y escribe la regla de retry que el wrapper debería haber tenido.

## Evidencia

- [la llamada CLI que salió con 1](evidence/layout-call-exit-1.txt)
- [el envelope entero de esa llamada](evidence/capability-unavailable.txt)
- [tres llamadas consecutivas de la sesión MCP](evidence/session-around-the-error.txt)
- [el error decodificado de la llamada MCP](evidence/invalid-request-envelope.txt)
- [el final del objeto de diagnostics](evidence/diagnostics-tail.txt)
- [el log del servidor alrededor de la llamada fallida](evidence/server-log-around-the-error.txt)

## Preguntas

1. Ambos envelopes tienen los mismos cinco campos. ¿Qué dos campos deciden qué hacer después, antes de leer el mensaje?
2. El primer fallo dice que un profile soporta solo Linux x64. ¿Qué estaba mal, el host, el archivo, o el engine, y cuál es la siguiente llamada correcta?
3. El segundo fallo es `retryable: true`. ¿Qué devolvería un reintento con los mismos argumentos, y qué tiene que cambiar?
4. ¿Cómo te dice el objeto de diagnostics que el proceso Ghidra estaba sano cuando la llamada falló?
5. Nombra los codes para los que un reinicio del engine es la respuesta correcta.

## Recorrido

1. **Lee el code, la categoría y retryable primero.** Cada error de rea carga `code`, `category`, `message`, `retryable` y `remediation`. El code es el discriminador, uno de veinte. La categoría es una de diez y nombra el tipo de problema. La opción dice si la misma llamada puede tener éxito después. El mensaje es para una persona. Un wrapper ramifica en los dos primeros campos y la opción, nunca en el texto del mensaje.
2. **Lee el fallo de CLI.** El record del comando muestra `inspect-binary-layout` en el archivo de objeto, exit 1 después de 0.6 s. El envelope tiene code `capability_unavailable`, categoría `unsupported_provider`, y `retryable: false`. Los details nombran el proveedor `pwntools-elf` y la operación. Ese provider corre en una plataforma, Linux x64, y el pipeline corre en una Mac. El engine nunca corrió. La siguiente llamada correcta es otro provider u otro host, y el manual usa `inspect-macho` como la herramienta de layout en esta máquina. Ningún reinicio puede cambiar un proveedor que no corre aquí.
3. **Lee el fallo de MCP.** El índice de la sesión muestra que la llamada antes y la llamada después completaron en el mismo target abierto, y la llamada fallida tomó 4 ms. El error decodificado tiene code `invalid_request`, categoría `invalid_input`, y `retryable: true`. El único issue en los details dice que el nombre de procedimiento es desconocido. La opción significa que una llamada corregida puede tener éxito en la misma conexión. Un reintento con el mismo nombre devuelve el mismo error, así que el argumento tiene que cambiar, y `list_procedures` da los nombres que existen.
4. **Lee los diagnostics.** `failure_output` sostiene el stdout y el stderr que Ghidra escribió durante el request fallido: ambos vacíos, con `complete: true`. El remote code es `not_found`. Una salida vacía y completa con un remote code dice que el engine respondió la pregunta y la respuesta fue no. El registro del servidor concuerda: dos líneas a nivel 40, una para la capa de bridge y una para la capa de servidor, con una duración de 2.73 ms, y la siguiente línea es `close_binary` con status `ok`. El engine estaba sano antes, durante y después.
5. **Coloca el reinicio.** Un reinicio responde a otra familia de codes: `provider_unavailable`, `provider_timeout`, y un `execution_failure` cuyos diagnostics muestran salida incompleta. El manual nombra `provider_timeout` como el code de una primera llamada respaldada por Ghidra que pasa la deadline de arranque de 330,000 ms, y `target_unavailable` como el code de cada herramienta de provider antes de `open_binary`. Ninguno apareció en estos dos fallos.

## Resolución

Ningún fallo fue del engine. El primero fue un proveedor que no corre en el host, no retryable, arreglado por una herramienta diferente. El segundo fue un argumento errado, retryable después de que el argumento cambia, y el proceso Ghidra se quedó arriba y sirvió la siguiente llamada en la misma sesión. Los once reinicios no compraron nada y costaron una importación cada uno.

El wrapper ahora lee `category` y `retryable` antes que nada. `unsupported_provider` y `unsupported_target` rutean a un proveedor u host diferente y se paran. `invalid_input` corrige el argumento desde un listing y reintenta una vez. `unavailable`, `timeout` y un `execution_failure` con salida incompleta reinician el engine, con un bound sobre el conteo. Todo lo demás se reporta a una persona con el mensaje y la remediation. Después del cambio, la siguiente noche corrió sin ningún reinicio, y los dos fallos se convirtieron en una línea cada uno en el reporte.

## Desvíos

- "Exit 1 significa que el engine crashed; reinícialo." El envelope dice `unsupported_provider`, no retryable. El proveedor nunca arrancó, y un reinicio no arranca nada nuevo.
- "retryable es true, así que reintenta la misma llamada." La opción dice que la llamada puede tener éxito después, luego de que el input cambia. El mismo nombre desconocido recibe la misma respuesta.
- "Matchea el texto del mensaje para decidir la rama." Los mensajes están escritos para personas y pueden cambiar entre releases. El code, la categoría y la opción son el contrato.
- "Cualquier línea a nivel 40 en el log del servidor significa que el bridge está unhealthy." Ambas líneas registran un request fallido que completó en 2.73 ms, y la siguiente línea registra una llamada exitosa en la misma conexión.

## Generaliza

Un envelope de error es una respuesta tipada, y una política de retry que ignora su tipo convierte cada fallo en el más caro de todos. Lee el discriminador y la opción retryable, mantén una tabla de categoría a acción, y mira los diagnostics por prueba de que el engine estaba vivo antes de reiniciarlo. El fix más barato para la mayoría de los fallos es un input cambiado, y el más caro es un cold start, así que la política debe saber separarlos.

## Enseñado en

[La referencia de errores de Reverse Engineering 101](../../../manuals/reverse-engineering-101/sections/r-3-errors.md#la-forma-que-tiene-cada-error-de-rea) lista los cinco campos y los veinte codes, [la página del dossier](../../../manuals/reverse-engineering-101/sections/4-6-analyze-function-and-pseudocode.md#un-nombre-que-no-existe) lee el error de nombre desconocido y sus líneas de log, [la página del MCP server](../../../manuals/reverse-engineering-101/sections/8-1-the-rea-mcp-server.md#el-deadline-de-arranque-contra-el-default-del-cliente) da la deadline de arranque y la recuperación que un timeout merece, y [la lección de failure modes](../../../phases/14-agent-engineering/26-failure-modes-agentic/) nombra los errores en cascada como el modo donde una respuesta errónea dispara más llamadas.