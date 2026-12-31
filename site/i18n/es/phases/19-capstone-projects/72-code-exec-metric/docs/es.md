# Code Exec Metric

> El código generado es correcto cuando pasa los tests. El harness de evaluación tiene que extraer el código, ejecutarlo sin hacer caer el host y contabilizar honestamente las tasas de aprobación. Esta lección construye esa superficie.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fundamentos de Fase 19 Track B, lecciones 70 y 71
**Tiempo:** ~90 min

## Objetivos de aprendizaje

- Extraer un bloque de código de una generación de formato libre de modo que coincida con la regla de postproceso de la lección 70.
- Ejecutar el código candidato en un subproceso aislado con un tiempo límite de reloj, un tope de salida y una lista de denegación de imports.
- Puntuar una tarea como la fracción de las cadenas de aserción suministradas que pasan contra el candidato.
- Calcular pass-at-k para tareas que muestrean varias generaciones de un mismo modelo.
- Tratar los fallos del sandbox, los errores de sintaxis y los timeouts como modos de fallo de primera clase, con códigos de salida distintos que el runner pueda registrar.

```figure
sandbox-runner
```

## Por qué un subproceso aislado

Un `exec` en línea es un riesgo para la seguridad y la estabilidad. Un `while True: pass` generado bloquea la evaluación para siempre. Un `import shutil; shutil.rmtree('/')` generado es exactamente tan catastrófico como suena. La solución es lanzar un intérprete de Python nuevo por cada candidato, pasar el código por stdin, escribir los resultados de las aserciones en stdout y matar el proceso si excede el presupuesto. El proceso de evaluación del host sigue ejecutándose.

Las evaluaciones reales como HumanEval, MBPP, BigCodeBench y LiveCodeBench usan todas un sandbox de subproceso. Algunas añaden Docker por encima. Nos detenemos en el subproceso por una razón: es portable, usa solo la stdlib y captura los modos de fallo que importan para una evaluación educativa. Los despliegues en producción añaden seccomp, aislamiento de red y un sistema de archivos de solo lectura. La siguiente lección sobre hardening vive fuera de este track.

## La forma de una tarea code-exec

Una tarea `code_exec` contiene cadenas de aserción en `targets`. El runner extrae de la generación un bloque de código cercado (fenced), construye un harness de tests alrededor y ejecuta el resultado.

```mermaid
flowchart TD
    A[texto de generación] -->|extract_code_block| B[cadena de código]
    C[lista task.targets de aserciones] --> D[construir script ejecutor]
    B --> D
    D --> E[lanzar subproceso python<br/>tiempo de espera, denylist, tope de salida]
    E -->|stdout JSON| F[resultados por aserción]
    E -->|tiempo de espera| G[resultado: timeout]
    E -->|salida distinta de cero| H[resultado: error]
    F --> I[puntuación = aprobadas / total]
    G --> I
    H --> I
```

La puntuación es una fracción en `[0, 1]`. Una tarea con tres aserciones en la que dos pasan puntúa 0.667. El runner devuelve la misma forma sin importar qué falle: los fallos del subproceso se mapean a un código de error normalizado, no a un traceback de Python que se propague hasta el harness.

## La lista de denegación

La lista de denegación se basa en los imports. Antes de ejecutar el código candidato, el script del runner reescribe los imports de módulos peligrosos por un stub que lanza `ImportError("denied")`. La lista es deliberadamente conservadora: `os.system`, `subprocess`, `socket`, `requests`, `urllib`, `urllib.request`, `urllib.error`, `urllib.parse`, `ctypes`, `shutil`, `http.client`, `asyncio.subprocess`.

No pretendemos que esto sea infalible. Un código adversarial decidido puede escapar de cualquier sandbox que se ejecute dentro del proceso en Python. La lista de denegación es un respaldo. El tiempo límite de reloj y el tope de salida son los controles críticos.

```python
DENIED = {
    "os.system": True,
    "subprocess": True,
    "socket": True,
    "shutil": True,
    "requests": True,
    "urllib": True,
    "ctypes": True,
}
```

Envolvemos el candidato anteponiendo `import sys` y una guarda que hace monkey-patch de `os.system` para que lance una excepción. La plantilla completa está en `main.py`.

## Tiempo límite de reloj

Cada subproceso recibe por defecto un presupuesto de tres segundos de reloj. El runner usa `subprocess.run(..., timeout=t)`. Si el tiempo límite se dispara, el runner captura `TimeoutExpired`, mata el proceso y registra un motivo de salida `timeout` para la tarea. La puntuación de esa tarea es cero. El runner sigue adelante.

El tiempo límite es el argumento `timeout_s` de `run_candidate`; el runner de la lección 75 lo establece una vez por ejecución mediante `code_exec_timeout_s`. Los tests unitarios de larga duración pueden solicitar más, pero `run_candidate` limita el valor a entre 0.1 y treinta segundos para mantener la suite acotada.

## Tope de salida

El subproceso puede inundar stdout y agotar la memoria del host. El runner transmite stdout a un buffer y mata al proceso hijo en cuanto el total acumulado supera los 256 KB. El resultado se registra como `exit_code = error` con la cadena de detalle `"output overflow"`. Esto aparece en la práctica cuando una generación escribe por accidente un bucle infinito que imprime.

## Pass-at-k

Pass-at-k es el estimador insesgado usado por HumanEval y similares. Dadas `n` muestras independientes por tarea, con `c` de ellas aprobadas, la probabilidad de que una muestra de tamaño `k` extraída de las `n` contenga al menos una solución aprobada es:

```
pass_at_k(n, c, k) = 1 - C(n - c, k) / C(n, k)
```

Cuando `n - c < k`, el numerador `C(n - c, k)` es cero por la convención habitual (no se pueden elegir `k` fallos de menos de `k`), por lo que el valor es `1`. La implementación maneja el caso límite de forma directa. Exponemos `pass_at_k(n, c, k)` para que la capa de leaderboard la use en la lección 74.

```mermaid
flowchart LR
    A[tarea con n=10 muestras] --> B[ejecutar cada muestra]
    B --> C[c muestras aprobadas]
    C --> D[pass_at_1 = c/n]
    C --> E[pass_at_5 = 1 - C n-c, 5 / C n, 5]
    C --> F[pass_at_10 = 1 si c>0 else 0]
```

## Códigos de salida

El runner devuelve uno de cinco resultados por tarea:

- `pass` cuando todas las aserciones pasaron.
- `assertion_fail` cuando el código se ejecutó pero al menos una aserción falló.
- `syntax_error` cuando el código no se importó o tenía un SyntaxError.
- `timeout` cuando se agotó el tiempo de reloj.
- `error` para cualquier otro fallo, incluidas las coincidencias con la lista de denegación y el desbordamiento de salida (el desbordamiento se manifiesta con el detalle `"output overflow"`).

La puntuación sigue siendo una fracción. El código de salida es un metadato. Las lecciones posteriores pueden decidir si un timeout se cuenta como cero o como dato faltante.

## Lo que esta lección no hace

No te da un sandbox real. No ejecuta código no confiable de la web abierta. No maneja tareas con estado, como I/O de archivos o llamadas de red. Esas tareas necesitan un contenedor o una microVM. El propósito de esta lección es el contrato: un subproceso aislado, una lista de denegación, un tiempo límite, un tope de salida, un vocabulario limpio de códigos de salida y las matemáticas de pass-at-k.

## Cómo leer el código

`main.py` define `extract_code`, `run_candidate`, `score_code_exec` y `pass_at_k`. El script del runner de subproceso se construye como una cadena y se pasa como `-c` a un intérprete de Python nuevo. Los tests en `code/tests/test_exec.py` ejercitan los cuatro códigos de salida más pass-at-k sobre ejemplos resueltos tomados del estilo de HumanEval.

Lee `main.py` de arriba a abajo. La plantilla del runner es la pieza crítica. Estudia detenidamente el bucle de aserciones hasta que puedas predecir el envoltorio JSON que escribe de vuelta al proceso padre.

## Para ir más allá

Una vez que la forma del subproceso funciona, la siguiente preocupación es la portabilidad. Las distintas versiones de Python manejan SIGKILL de manera diferente en Windows. La solución más limpia es poner el runner en una imagen de Docker. Lo que viene después es reemplazar las cadenas de aserción por archivos de tests unitarios reales, de modo que la evaluación coincida con lo que hace el CI de producción. En ese punto, deja de llamar tests a las cadenas de aserción; son tests de juguete y tienen modos de fallo de juguete.