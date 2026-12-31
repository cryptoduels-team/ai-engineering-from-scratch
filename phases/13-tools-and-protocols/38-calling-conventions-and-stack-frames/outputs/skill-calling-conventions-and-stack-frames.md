---
name: calling-conventions-and-stack-frames
description: Recupera la convención de llamada y el marco de pila de una función a partir de su desensamblado, nombra la regla ABI detrás de cada inferencia y comprueba cada una contra la firma de la fuente y los datos de unwind del compilador.
version: 1.0.0
phase: 13
lesson: 38
tags: [reverse-engineering, calling-conventions, abi, stack-frames, system-v, microsoft-x64, aapcs64, prologue, unwind]
---

Dado un archivo de objeto que compilaste tú mismo, su listado `llvm-objdump -d -r` y las firmas C de sus funciones, produce las ubicaciones de los parámetros, el diseño del marco, el registro de retorno y una comprobación de cada inferencia contra la regla ABI en la que se apoya. Usa esta skill con Claude, Cursor, Codex, OpenClaw, Hermes o cualquier agente que lea SKILL.md.

## Entradas requeridas

- El archivo de objeto, el comando de compilación exacto y la versión del compilador.
- El listado de `llvm-objdump -d -r` de ese objeto, almacenado a su lado.
- La firma C de cada función bajo estudio, con el tamaño en bytes de cada tipo de struct.
- La ABI para la que se compiló el objeto. Léela del encabezado: ELF `e_machine` 62 es System V AMD64 psABI, COFF Machine 0x8664 es Microsoft x64, ELF `e_machine` 183 es AAPCS64, Mach-O `cputype` 0x0100000c es Apple arm64.
- El analizador de la lección 38 (`code/main.py`) o un equivalente que separe las lecturas de datos de las lecturas de dirección.
- Opcional: el objeto compilado sin `-fno-asynchronous-unwind-tables`, para `.eh_frame` o `.pdata` y `.xdata`.

## Procedimiento

1. Identifica la ABI del encabezado del objeto y anota qué reglamento aplica antes de leer cualquier instrucción.
2. Lee el prólogo: en x86-64 los pushes, el `mov %rsp, %rbp` opcional y el `sub $N, %rsp`; en AArch64 el `sub sp`, los `stp` y `str` de x19 a x30 con sp como base, y el `mov x29, sp` o `add x29, sp, #k`. Registra cada registro guardado con su desplazamiento desde el puntero de pila en la entrada, y el tamaño del marco como el puntero de pila más profundo que alcanza el prólogo.
3. Recorre el cuerpo una vez y registra cada registro de clase de argumento que se lee antes de escribirse. Cuenta como lecturas los registros base e índice de operandos de memoria y de `lea`. Trata el destino de `mov`, `lea`, `cvtsi2sd` y el idioma del cero `xor r, r` como escritura solo. Después de una llamada, marca el conjunto volátil como escrito.
4. Registra cada carga desde por encima del puntero de pila de entrada como slot de argumento en pila: 8(%rsp) y superior en System V, 40(%rsp) y superior en Microsoft x64 por encima del almacén shadow de 32 bytes, 0(sp) y superior en AAPCS64. Convierte los desplazamientos basados en `rbp` y `x29` mediante el desplazamiento del puntero de marco que registraste.
5. Encuentra el registro de retorno: el registro de resultado cuyo último acceso antes de la salida es una escritura. Una lectura como operando de datos elimina al candidato; una lectura como base de dirección no. Un puntero de resultado oculto es el primer registro de argumento que se almacena a través de él y se copia a `rax`, o `x8` en AArch64.
6. Aplica las reglas ABI a la firma C: System V clasifica cada eightbyte como INTEGER, SSE o MEMORY y toma registros de dos listas independientes; Microsoft x64 asigna el slot k a RCX/RDX/R8/R9 o XMM0 a XMM3 y pasa por referencia los structs que no miden 1, 2, 4 u 8 bytes; AAPCS64 asigna x[NGRN] y v[NSRN] y usa x8 para resultados mayores de 16 bytes. Compara las ubicaciones esperadas con las observadas y registra el acuerdo por regla.
7. Comprueba las reglas de marco: los registros callee-saved escritos deben aparecer en el conjunto guardado; `(rsp + 8) % 16 == 0` o `sp % 16 == 0` en cada llamada; al menos 32 bytes por debajo de la dirección de retorno en cada llamada de Microsoft x64; ningún acceso por debajo del puntero de pila en Microsoft x64 o AAPCS64, como mucho 128 bytes en System V; el epílogo restaura lo que guardó el prólogo y el puntero de pila vuelve a su valor de entrada.
8. Cuando existen datos de unwind, decodifícalos y compáralos: códigos `UWOP_PUSH_NONVOL` y `UWOP_ALLOC_*` contra los pushes y la asignación, reglas `DW_CFA_offset` contra los desplazamientos de registros guardados, desplazamiento más profundo de CFA contra el puntero de pila más profundo.
9. Cuando otra herramienta esté disponible, captura su prototipo o lista de argumentos para la misma función con el comando exacto, y registra dónde coincide y dónde discrepa con la fuente y con los bytes.

## Informe requerido

Para cada función, informa:

- nombre del objeto, formato, máquina, ABI, compilador, comando de compilación, ruta del listado
- bytes y texto del prólogo, registros guardados con desplazamientos de entrada, bytes de marco, desplazamiento del puntero de marco o ninguno
- registros de argumento leídos antes de escribirse, desplazamientos de argumentos en pila, registros de argumento derramados con desplazamientos, almacenes home en Microsoft x64
- registro de retorno o puntero oculto, con la instrucción que lo fijó
- profundidades de llamada, bytes shadow, bytes usados por debajo del puntero de pila
- cada comprobación como regla, esperado, observado, coincide
- contraste con unwind por función cuando esté disponible
- salidas de otras herramientas con el comando, y cada discrepancia como hallazgo

## Rechazos duros

- Leer un objeto x86-64 como System V porque es x86-64. COFF significa Microsoft x64.
- Contar el destino de `cvtsi2sd` o `xor r, r` como lectura, lo que inventa un argumento de punto flotante o entero.
- Omitir un registro que se lee solo como base o índice de `lea`, lo que pierde un argumento.
- Tratar un registro que se escribe y luego se consume como registro de retorno.
- Tratar `push rbp` como prueba de puntero de marco. Solo `mov %rsp, %rbp` después de él lo forma.
- Informar un argumento en pila a partir de un `lea`; `lea` calcula una dirección y no carga nada.
- Medir el uso de la zona roja desde el puntero de pila de entrada en lugar del actual.
- Comparar el desplazamiento más profundo de CFA con el marco del prólogo cuando el cuerpo empuja argumentos salientes.
- Aceptar el prototipo de una herramienta sin la firma de la fuente o los bytes contra los que comprobarlo.
- Analizar un programa que no compilaste o para el que no tienes permiso de estudio.

## Produce

Devuelve estas secciones:

1. ABI: formato, máquina, reglamento, con los bytes de encabezado que lo decidieron.
2. Prólogo y marco: bytes, registros guardados, tamaño del marco, puntero de marco, uso de zona roja o shadow.
3. Parámetros: registros y slots de pila observados, esperados por la firma, acuerdo por regla.
4. Resultado: registro de retorno o puntero oculto y la instrucción que lo fijó.
5. Sitios de llamada: profundidad, alineación, bytes shadow, registros y almacenes salientes.
6. Contraste con unwind: códigos de unwind o reglas CFI contra el análisis del prólogo.
7. Otras herramientas: comando, salida y cada discrepancia como hallazgo.

Termina con la primera discrepancia. Si no hay ninguna, declara el número de comprobaciones que coincidieron y el número de funciones cubiertas.
