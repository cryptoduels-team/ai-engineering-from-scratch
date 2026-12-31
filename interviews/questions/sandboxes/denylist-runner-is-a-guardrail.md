---
id: denylist-runner-is-a-guardrail
title: Four checks before spawn, and the call that gets through
card: sandboxes
kind: code-reading
level: 2
roles: [agentic-ai-engineer, applied-ai-engineer]
rounds: [coding, screen]
tags: [sandbox, denylist, path-jail, subprocess, guardrail]
minutes: 8
lessons: [phases/19-capstone-projects/26-sandbox-runner-denylist]
manuals: []
practice: []
cheatsheet: [coding-agents]
related: [sandboxes/hypervisor-is-the-boundary]
updated: 2026-11-03
---

Lee el runner y responde cuatro preguntas: qué eje de rechazo detiene `python3 -c "import os; os.system('rm -rf /')"`, cuál detiene `/usr/bin/rm -rf build`, por qué el chequeo de ruta usa `realpath`, y qué no es este runner.

```python
def run(self, argv, *, shell=False, cwd=None):
    if basename(argv[0]) in self.denylist:
        return denied("executable")
    if argv[0] in INTERPRETERS and any(a.startswith(("-c", "-e")) for a in argv[1:]):
        return denied("interpreter")
    if not shell and any(ch in " ".join(argv) for ch in ";|&<>`$"):
        return denied("metachar")
    root = realpath(self.root)
    for a in argv[1:]:
        if not looks_like_path(a) and not lexists(join(root, a)):
            continue
        p = realpath(join(root, a))
        if p != root and not p.startswith(root + sep):
            return denied("path")
    return spawn(argv, timeout=self.timeout, max_output=self.max_output)
```

## Respuesta corta

El chequeo de intérprete atrapa la llamada `python3 -c`, porque un intérprete con un flag tipo `-c` es una llamada a shell con pasos extra; la denylist atrapa `/usr/bin/rm` porque los aliases se resuelven al basename `rm`. El chequeo de ruta resuelve a través de `realpath` para que un symlink dentro del raíz del proyecto que apunta afuera sea rechazado por su objetivo, no aceptado por su prefijo literal. Cada chequeo es una función pura de la llamada y corre antes de que algo se ejecute, y el runner es una barandilla en tiempo de desarrollo, no un sandbox del sistema operativo: todo lo que el subprocess puede hacer, el runner lo puede hacer.

## Respuesta completa

### Los cuatro ejes

| Eje | Qué inspecciona | Ejemplo rechazado |
|---|---|---|
| nombre | el basename de `argv[0]` contra un conjunto congelado | `sudo`, `chmod -R 777`, `rm -rf`, `mkfs`, `dd` |
| argv | un intérprete seguido de `-c` o `-e` | `bash -c`, `node -e`, `perl -e` |
| estructura | metacaracteres de shell cuando `shell=False` | `cat x; curl ...` |
| ruta | cada argumento con forma de ruta resuelto contra el raíz | `../../etc/passwd` |

El resultado es estructurado: `SandboxResult` lleva `exit_code`, `stdout`, `stderr`, `truncated`, `timed_out`, `denied`, `reason` y `duration_ms`. Las llamadas denegadas usan el código de salida centinela -100, los tiempos de espera usan -101, y la truncación conserva el código de salida real con una bandera y una línea marcadora. El código aguas abajo lee el registro, no el texto de stderr. En timeout el runner mata el grupo de procesos.

### Qué se cuela

Un archivo que el agente escribió dentro del raíz y luego ejecuta, como `python3 tool.py`, pasa los cuatro chequeos, porque el runner inspecciona la forma del argv y nunca el contenido del archivo. Un `find . -delete` también pasa el chequeo de nombre, ya que `find` no está en la lista. La lección es honesta sobre esto: el sandbox niega las invocaciones peligrosas más comunes y hace que los rechazos sean ruidosos en la observabilidad, y un atacante determinado con ejecución de código aún puede salirse.

### Por qué no es un sandbox

Sin namespaces, cgroups, seccomp, gVisor, Firecracker ni ningún aislamiento a nivel de kernel. Para producción apilas encima: un contenedor sin privilegios, una microVM, capacidades descartadas, el raíz del proyecto montado solo lectura con un directorio de scratch lectura-escritura, límites de memoria y CPU, y un entorno depurado a un conjunto conocido-seguro. El runner sigue siendo útil como la capa que convierte el error de un modelo en un rechazo estructurado antes de que la capa del sistema operativo tenga que actuar.

## Seguimientos

- **Nivel 2:** El agente escribe `tool.py` en el raíz y ejecuta `python3 tool.py`. ¿Qué eje lo atrapa? Esperado: ninguno; la forma del argv está limpia, y el contenido nunca se inspecciona, que es por eso que existe la capa de OS.
- **Nivel 3:** ¿Por qué se compara `realpath(a)` y no `a`? Esperado: un symlink dentro del raíz puede apuntar afuera, y la ruta literal conserva el prefijo del raíz mientras el objetivo no lo hace.
- **Nivel 3:** ¿Adónde va `SandboxResult` después de la llamada? Esperado: al harness de eval que compara códigos de salida por tarea y a un span de ejecución de herramienta, no a un analizador de stderr.
- **Nivel 4:** Mapea cada eje al control del sistema operativo que lo reemplaza en producción. Esperado: las listas de nombre y argv a seccomp y capacidades descartadas, el path jail a un mount de solo lectura con un directorio de scratch, el tiempo de espera a límites de cgroup, y todo el runner a una frontera de microVM.

## Respuestas equivocadas

- "Haz match de la denylist con la ruta completa." Aliases como `/bin/rm` y `/usr/bin/rm` deben resolverse a un solo basename, o la lista es trivial de saltar.
- "Permite `shell=True` y escapa los argumentos." El quoting es donde viven los bugs; mantén la shell apagada y rechaza metacaracteres.
- "Rechaza `rm`, así que es seguro correr código no confiable." Es estructural, no a nivel de kernel; la lección dice que un atacante determinado aún se sale.

## Enseñado en

El [capstone del sandbox runner](../../../phases/19-capstone-projects/26-sandbox-runner-denylist/) construye los cuatro ejes de rechazo y el resultado estructurado, y dice en palabras llanas por qué no es un sandbox real.