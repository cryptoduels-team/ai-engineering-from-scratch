# Mini descompilador

Un descompilador para un subconjunto definido de x86-64. Lee un objeto reubicable ELF que tú compilaste, convierte cada función en C estructurado y después prueba la salida: recompila el C, compara los bytes enmascarados por reubicación, ejecuta la versión original y la descompilada en paralelo sobre una rejilla de entradas y escribe un informe de evidencia que enumera cada caso desconocido.

El núcleo usa solo la biblioteca estándar de Python. clang es opcional: habilita las ramas de recompilación y diferenciales de la etapa 8. El calificador revisa el espacio de trabajo que elijas; nunca completa el comportamiento que falta a partir de la solución de referencia.

Analiza solo programas que compilaste desde el código fuente. Los fixtures son funciones C pequeñas escritas para este proyecto.

## Construye y ejecuta tu versión

Desde la raíz del repositorio, inicializa una sola vez. Un espacio de trabajo nuevo falla a propósito en la etapa 1.

```bash
python3 scripts/project_test.py mini-decompiler --init learning-artifacts/mini-decompiler
python3 scripts/project_test.py mini-decompiler --stage 1 --path learning-artifacts/mini-decompiler --strict
```

Implementa cada etapa y después ejecuta el calificador acumulativo y la línea de comandos provista:

```bash
python3 scripts/project_test.py mini-decompiler --all --path learning-artifacts/mini-decompiler --strict
cd learning-artifacts/mini-decompiler
python3 -m minidec decompile samples/samples-x86_64-O1.o
python3 -m minidec verify samples/samples-x86_64-O1.o --source samples/samples.c --opt O1 --out verify-O1
```

La línea de comandos, la impresora de IR, la impresora de C y el generador del controlador de pruebas son andamiaje provisto. El espacio de trabajo inicial de cada etapa añade el módulo de esa etapa con firmas y contratos precisos, y nunca sobrescribe un archivo de una etapa anterior.

## Úsalo con tu propio objeto

Compila un archivo C con los flags del fixture, después descompílalo y verifícalo:

```bash
clang -target x86_64-unknown-linux-gnu -O1 -fno-asynchronous-unwind-tables -c mine.c -o mine.o
python3 -m minidec disasm mine.o
python3 -m minidec cfg mine.o my_function
python3 -m minidec decompile mine.o --json --out mine-decompiled.c
python3 -m minidec verify mine.o --source mine.c --opt O1 --out verify-mine
```

`verify` escribe `decompiled.c`, `recompiled.o`, `report.json` y el arnés diferencial en la carpeta de salida. Termina con 0 cuando el estado es `pass` o `behaviour-only` y con 1 cuando es `fail` o `unknown`, así que una tarea de CI puede usarlo como puerta. Las funciones fuera del subconjunto lanzan un error que nombra la dirección y los bytes.

## Inspecciona la referencia por separado

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py mini-decompiler --all --solution --strict
cd projects/mini-decompiler/solution
python3 -m minidec decompile ../fixtures/samples-x86_64-O1.o
python3 -m minidec verify ../fixtures/samples-x86_64-O1.o --source ../fixtures/samples.c --opt O1 --out verify-O1
```

## Observa el resultado

Con `-O1` las cinco funciones del fixture pasan la rejilla de comportamiento: 183 celdas en total. Cuatro de ellas además recompilan a los mismos bytes enmascarados. `fold` recompila 2 bytes más, así que el agregado es `behaviour-only`, y el informe dice qué rama no coincidió y por qué. Los dos modismos de división en `tenths_and_fifths` se pliegan a `param_1 / 10 + param_1 / 5`, y la tabla de valores de `band` vuelve como `lookup_0[6] = {5, 8, 12, 20, 20, 35}`.

## El subconjunto y sus límites

La entrada es un objeto reubicable ELF64 little-endian x86-64 (`ET_REL`) compilado por clang para `x86_64-unknown-linux-gnu`. El decodificador cubre las instrucciones enteras enumeradas en la etapa 2. Las firmas siguen la psABI de System V para hasta seis argumentos INTEGER. No hay coma flotante, ni argumentos en la pila, ni retorno de struct, ni llamada a través de una tabla de punteros.

Una aprobación de comportamiento cubre la rejilla declarada en el host donde se ejecutó; no es una prueba de equivalencia para toda entrada. La rama de comportamiento compila el código fuente original para el host. Una aprobación de bytes es una afirmación sobre una versión de compilador con un conjunto de flags.

## Fixtures

- El fixture de demostración: un archivo C con cinco funciones, sus objetos con `-O0` y `-O1` y los listados del desensamblador capturados. El espacio de trabajo inicial los copia a `samples`.
- El fixture reservado: otras cuatro funciones con sus objetos y listados. Ningún ejemplo resuelto los usa y cada etapa los prueba.
- Dos objetos candidatos casi coincidentes para la rama de bytes: uno con un valor de tabla cambiado y otro con un acumulador más ancho.

## Etapas

1. [Lee un objeto reubicable ELF](stages/01-elf-loader/docs/en.md)
2. [Decodifica el subconjunto x86-64](stages/02-decoder/docs/en.md)
3. [Recupera el flujo de control](stages/03-control-flow/docs/en.md)
4. [Eleva a IR y construye SSA](stages/04-lift-and-ssa/docs/en.md)
5. [Simplifica y pliega modismos](stages/05-optimize/docs/en.md)
6. [Recupera la firma y los tipos](stages/06-signature/docs/en.md)
7. [Estructura el grafo y emite C](stages/07-structure-and-emit/docs/en.md)
8. [Prueba la salida](stages/08-verify/docs/en.md)

## Lecciones relacionadas

- [Desensamblado y flujo de control](../../phases/13-tools-and-protocols/33-disassembly-and-control-flow/docs/en.md)
- [Elevación a pseudocódigo](../../phases/13-tools-and-protocols/34-lifting-to-pseudocode/docs/en.md)
- [Recompilar y probar la igualdad](../../phases/13-tools-and-protocols/36-rebuild-and-prove-equal/docs/en.md)
- [Convenciones de llamada y marcos de pila](../../phases/13-tools-and-protocols/38-calling-conventions-and-stack-frames/docs/en.md)
- [Modismos de compilador y optimización](../../phases/13-tools-and-protocols/39-compiler-idioms-and-optimization/docs/en.md)

## Referencias principales

- [ELF-64 Object File Format, versión 1.5](https://uclibc.org/docs/elf-64-gen.pdf)
- [System V Application Binary Interface, AMD64 Architecture Processor Supplement](https://gitlab.com/x86-psABIs/x86-64-ABI)
- [Intel 64 and IA-32 Architectures Software Developer's Manual, Volume 2](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html)
- Cooper, Harvey y Kennedy, [A Simple, Fast Dominance Algorithm](https://www.cs.tufts.edu/comp/150FP/archive/keith-cooper/dom14.pdf)
- Cytron, Ferrante, Rosen, Wegman y Zadeck, Efficiently Computing Static Single Assignment Form and the Control Dependence Graph, ACM TOPLAS 13(4), 1991
- Granlund y Montgomery, Division by Invariant Integers using Multiplication, PLDI 1994
- Cifuentes, Reverse Compilation Techniques, tesis doctoral, Queensland University of Technology, 1994
