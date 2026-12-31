# Fixtures de la lección 34

`ledger.c` es el fixture compartido de Ingeniería inversa 101. La lección
conserva su propia copia para que el código se ejecute por sí solo.

## Objetos

Compilados en macOS 26.2 arm64 con Apple clang 17.0.0 (clang-1700.6.3.2). Ambas
compilaciones son reproducibles byte a byte.

| Archivo | Comando | SHA-256 |
|---|---|---|
| `ledger-x86_64-O1.o` | `clang -target x86_64-unknown-linux-gnu -O1 -fno-asynchronous-unwind-tables -c ledger.c -o ledger-x86_64-O1.o` | `9a4a8082ba5e285a732552981a6935e0c5255725664f380e37c44ebfb04d803f` |
| `ledger-x86_64-O0.o` | `clang -target x86_64-unknown-linux-gnu -O0 -fno-asynchronous-unwind-tables -c ledger.c -o ledger-x86_64-O0.o` | `b2046c121930d3d1e5ba84ba796f9e9e161df2fe76f7b9dcf8db63f690447e13` |

## Desensamblado de referencia

`ledger-x86_64-O1.objdump.txt` y `ledger-x86_64-O0.objdump.txt` son la salida
de:

```bash
/Library/Developer/CommandLineTools/usr/bin/llvm-objdump -d -r ledger-x86_64-O1.o
/Library/Developer/CommandLineTools/usr/bin/llvm-objdump -d -r ledger-x86_64-O0.o
```

Apple LLVM versión 17.0.0. Las pruebas exigen que el decodificador de
`../main.py` coincida con cada línea.

## Pseudocódigo de Ghidra mediante rea

`ghidra/percent_change.json`, `ghidra/grade.json` y `ghidra/total.json` son los
registros Evidence que rea 6.5.0 devolvió para el verbo `decompile` (operación
`procedure_pseudo_code`) con el proveedor Ghidra 12.1.4. Ejecutado el 2026-10-14
en macOS 26.2 arm64 con OpenJDK 21.0.12.1:

```bash
export GHIDRA_INSTALL_DIR=/opt/homebrew/Cellar/ghidra/12.1.4/libexec
export JAVA_HOME=/opt/homebrew/opt/openjdk@21
npx -y rea-agents@6.5.0 decompile "$PWD/ledger-x86_64-O1.o" percent_change --provider ghidra --format json
npx -y rea-agents@6.5.0 decompile "$PWD/ledger-x86_64-O1.o" grade --provider ghidra --format json
npx -y rea-agents@6.5.0 decompile "$PWD/ledger-x86_64-O1.o" total --provider ghidra --format json
```

Cada llamada tardó unos 10 segundos. El campo `subject.local_path` registra la
ruta de la copia en `manuals/reverse-engineering-101/capture/fixtures/`, que
tiene el mismo SHA-256.

`ghidra/ledger-x86_64-O1.ghidra.c` contiene las tres cadenas
`raw_result.value` textualmente.

`ghidra/ledger-x86_64-O1.ghidra-repaired.c` es el mismo texto con las ediciones
mínimas para que compile. Las ediciones son:

1. `typedef unsigned int uint;` y `typedef unsigned long ulong;` porque Ghidra
   imprime sus propios nombres de tipo.
2. `DAT_001000b4` se define como los 20 bytes en el desplazamiento 0x14 de
   `.rodata` del objeto, para que `&DAT_001000b4 + (ulong)uVar2 * 4` siga siendo
   aritmética de bytes tal como Ghidra pretendía. Ghidra colocó `.rodata` en
   0x001000a0 en su proyecto efímero, así que 0x001000b4 es `.rodata + 0x14`.
3. En `percent_change`, el tipo de retorno `undefined1 [16]` pasó a `int`, se
   eliminó el tercer parámetro `param_3` y los dos temporales `auVar` de 16
   bytes pasaron a los ocho bytes bajos del cociente truncados a `int`. Las
   funciones `grade` y `total` no cambian.

La prueba `test_lifted_functions_behave_like_the_source_on_an_input_grid`
compila este archivo junto a `ledger.c` y la salida del elevador, y compara los
tres sobre las mismas entradas.
