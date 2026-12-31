# Lección integradora 26: Ejecutor de sandbox con lista de denegación y jaula de rutas

> La compuerta de verificación decide si una llamada a una herramienta debe ejecutarse. El sandbox decide qué ocurre cuando lo hace. Esta lección incluye un ejecutor de subprocesos que rechaza ejecutables peligrosos, rechaza formas de argv peligrosas, encierra cada ruta de archivo dentro de una raíz de proyecto, trunca la salida de tamaño excesivo y mata los procesos desbocados al agotarse un tiempo límite de reloj. Es la segunda de dos capas que se sitúan entre el modelo y el sistema operativo.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 19 · 25 (compuertas de verificación y presupuesto de observación), Fase 14 · 33 (instrucciones como restricciones), Fase 14 · 38 (compuertas de verificación)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Construir una clase `Sandbox` que envuelva `subprocess.run` con timeout, captura y truncamiento.
- Rechazar un comando por nombre contra una lista de denegación y por estructura contra un inspector de argv.
- Rechazar cualquier argumento de ruta que se resuelva fuera de una raíz de proyecto declarada.
- Rechazar metacaracteres de shell cuando el modo shell está desactivado.
- Devolver un `SandboxResult` estructurado que la observabilidad posterior y el harness de evaluación puedan ingerir.

## El problema

Un agente de código capaz de ejecutar la shell puede instalar puertas traseras, exfiltrar claves, dejar inservible un portátil de desarrollo y acumular una factura en la nube en un solo turno. La defensa menos costosa es no darle shell. La segunda menos costosa es un sandbox que dice no a una lista precisa de patrones.

Tres clases de fallos se repiten en las trazas de agentes.

La primera son los ejecutables peligrosos. Un modelo bajo presión para arreglar un problema de rutas intentará `sudo`, `chmod -R 777`, `rm -rf`, `mkfs`, `dd`. Ninguno de estos tiene cabida en una ejecución de agente. La lista de denegación los detecta por nombre y por alias.

La segunda son los trucos de argv. A un modelo al que se le ha dicho que nada de shell canalizará un ataque a través de un intérprete: `python3 -c "import os; os.system('rm -rf /')"`, `bash -c '...'`, `node -e '...'`, `perl -e '...'`. El sandbox necesita saber que cualquier ejecución de un intérprete con una bandera tipo `-c` es simplemente una llamada a la shell con pasos extra.

La tercera es la evasión de rutas. Se le pide al modelo leer `./src/main.py` y en su lugar lee `../../etc/passwd`. El sandbox encierra cada argumento de ruta resolviéndolo mediante `os.path.realpath` y verificando el prefijo.

El sandbox no es una frontera de seguridad en el sentido del sistema operativo. Un atacante decidido con ejecución de código todavía puede escapar. El sandbox es una salvaguarda en tiempo de desarrollo: hace ruidosos los modos de fallo comunes y evita que el agente cause daños por pura ineptitud.

## El concepto

```mermaid
flowchart TD
  Call[ToolCall<br/>ya pasó la cadena de compuertas] --> Run["Sandbox.run()"]
  Run --> S1[1. Resolver el ejecutable contra la lista de denegación<br/>rm, sudo, mkfs, ...]
  S1 --> S2[2. Inspeccionar argv<br/>intérprete -c, metacaracteres de shell cuando shell=False]
  S2 --> S3[3. Resolver argumentos con forma de ruta<br/>contra project_root mediante realpath]
  S3 --> S4[4. Lanzar el subproceso<br/>captura, tiempo límite de reloj, depuración del entorno]
  S4 --> S5[5. Truncar stdout/stderr a max_output_bytes]
  S5 --> Result[SandboxResult<br/>exit_code, stdout, stderr,<br/>truncated, timed_out, denied, reason]
```

El sandbox tiene cuatro ejes de rechazo: nombre, argv, ruta, estructura. Cada eje es una función pura de la llamada, todavía sin subproceso. El subproceso solo se lanza cuando todos los ejes hayan pasado.

Los códigos de salida de `SandboxResult` son los convencionales: 0 para éxito, distinto de cero para fallo, más tres códigos centinela para denied (-100), timed_out (-101) y truncated (el código de salida es el real, con una bandera activada). Las lecciones posteriores leen este resultado estructurado en lugar de analizar stderr.

```figure
cg-path-jail
```

## Arquitectura

```mermaid
flowchart LR
  Harness[AgentHarness<br/>lecciones 20-25] -->|llamada| Sandbox[Sandbox<br/>lista de denegación<br/>jaula de rutas<br/>inspección de argv<br/>timeout<br/>truncamiento]
  Sandbox -->|ejecuta| Popen[subprocess.Popen]
  Sandbox --> Result[SandboxResult]
```

La lista de denegación es un frozenset de nombres base de ejecutables. Todos los alias (`/bin/rm`, `/usr/bin/rm`) se resuelven al mismo nombre base. El inspector de argv conoce la forma del intérprete: cualquier argv donde argv[0] sea un intérprete y cualquier argumento posterior comience con `-c` o `-e` se rechaza. Los metacaracteres de shell (`;`, `|`, `&`, `>`, `<`, backticks, `$()`) provocan rechazo cuando la llamada no solicitó explícitamente una shell.

La jaula de rutas es la pieza más sutil. El sandbox acepta una `project_root` en la construcción. Todo argumento que parezca una ruta (contiene `/` o coincide con un archivo existente) se normaliza mediante `os.path.realpath` y luego se comprueba contra el realpath de la raíz del proyecto. Si el objetivo resuelto no está bajo la raíz, rechazo. Los intentos de fuga por symlink (un symlink en la raíz del proyecto que apunta hacia afuera) se bloquean comprobando el realpath, no la ruta literal.

## Lo que construirás

La implementación es `main.py` más un directorio de tests.

1. Dataclass `SandboxResult`: exit_code, stdout, stderr, truncated, timed_out, denied, reason, duration_ms.
2. Dataclass `SandboxConfig`: project_root, max_output_bytes, timeout_seconds, denylist, interpreter_block.
3. Clase `Sandbox`: `run(argv, *, shell=False, cwd=None)` devuelve un `SandboxResult`.
4. Funciones auxiliares internas de rechazo: `_check_executable_denylist`, `_check_argv_interpreter`, `_check_shell_metachars`, `_check_path_jail`.
5. Truncamiento de salida con una bandera `truncated` clara y una línea de marcador en el flujo capturado.
6. Demo al final: una secuencia de llamadas legítimas y adversarias. Cada una se muestra con su resultado.

El sandbox usa `subprocess.run` con `shell=False` por defecto y `capture_output=True`. El tiempo límite de reloj usa el argumento `timeout`; en caso de `TimeoutExpired`, el sandbox mata el grupo de procesos y sintetiza un SandboxResult.

## Por qué esto no es un sandbox real

El sandbox de la lección no usa namespaces, cgroups, seccomp, gVisor, Firecracker ni ningún aislamiento a nivel de kernel. Todo lo que el subproceso puede hacer, el sandbox puede hacerlo. La protección es estructural: al agente se le niegan las invocaciones peligrosas más comunes, y el rechazo, bien visible, se registra en la observabilidad en lugar de ejecutarse en silencio.

Para agentes de producción se apilan capas encima: ejecutar dentro de un contenedor Docker sin privilegios, ejecutar dentro de una microVM, descartar capabilities, montar la raíz del proyecto como de solo lectura y un directorio scratch como de lectura-escritura, fijar ulimit de memoria y CPU, y depurar el entorno hasta una lista de permitidos conocida como segura. La lección 29 hace una parte de esto. El aislamiento a nivel de sistema operativo queda fuera del alcance de esta lección.

## Cómo ejecutarlo

```bash
cd phases/19-capstone-projects/26-sandbox-runner-denylist
python3 code/main.py
npx tsx code/main.ts
python3 -m pytest code/tests/ -v
```

La demo crea un directorio temporal, deposita en él un archivo limpio y luego ejecuta una batería de llamadas. Las llamadas legales tienen éxito. Las llamadas denegadas devuelven un SandboxResult con `denied=True` y una razón. Los timeouts devuelven `timed_out=True`. El truncamiento activa `truncated=True`. La demo imprime una tabla JSON de resultados y termina con código cero.

## Cómo encaja esto con el resto del Track A

La lección 25 produjo la cadena de compuertas. La lección 26 es el ejecutor que corre después de un ALLOW de la compuerta. El harness de evaluación de la lección 27 compara los resultados del sandbox con el código de salida esperado por tarea. La lección 28 emite un span `gen_ai.tool.execution` alrededor de cada invocación `Sandbox.run`. La demo de extremo a extremo de la lección 29 conecta un agente de código real a través de ambas capas.