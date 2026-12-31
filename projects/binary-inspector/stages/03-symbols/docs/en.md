# Símbolos, tablas de cadenas y nombres reconstruidos

Etapa 3 de 6. Esta etapa lee los registros de símbolos ELF de la lección [32](../../../../../phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch/docs/en.md) y las tablas de símbolos COFF y Mach-O de la lección [40](../../../../../phases/13-tools-and-protocols/40-linking-loading-and-stripped-binaries/docs/en.md). Los nombres de C++ vienen de la lección [41](../../../../../phases/13-tools-and-protocols/41-recovering-data-and-types/docs/en.md).

## Qué vas a construir

Escribes tres funciones en el módulo `symbols`:

- `read_cstring(data, offset, end=None)` lee un nombre terminado en NUL y rechaza un nombre sin terminador antes de `end`.
- `demangle(name)` convierte un nombre de C++ Itanium admitido en su forma de origen, o devuelve `None`.
- `symbols(data)` devuelve todos los símbolos del archivo en una sola forma.

## Por qué importa

Los símbolos son los nombres que quien revisa lee primero: qué funciones define una compilación, cuáles necesita de otro sitio y qué eliminó strip. Los tres formatos guardan los nombres como desplazamientos dentro de una tabla de cadenas. Un desplazamiento de nombre que apunta fuera de su tabla es la corrupción más común en un archivo dañado. Un lector que no lo comprueba imprime texto de alguna otra tabla.

Los tres diseños de registro:

| Formato | Registro | Tamaño | Campos |
|---|---|---|---|
| ELF `Elf64_Sym` | `<IBBHQQ` | 24 | desplazamiento del nombre, info (enlace en los 4 bits altos, tipo en los 4 bits bajos), other, índice de sección, valor, tamaño |
| Símbolo COFF | `<8sIhHBB` | 18 | nombre corto o `0` más desplazamiento en la tabla de cadenas, valor, número de sección (con signo), tipo, clase de almacenamiento, recuento auxiliar |
| Mach-O `nlist_64` | `<IBBHQ` | 16 | desplazamiento en la tabla de cadenas, `n_type`, `n_sect`, `n_desc`, valor |

## Resuelve un caso concreto

ELF. El `.symtab` del objeto tally empieza en el desplazamiento 488. La entrada 9 es:

```text
59 00 00 00 12 00 02 00 00 00 00 00 00 00 00 00 92 00 00 00 00 00 00 00
```

El desplazamiento de nombre `0x59` dentro de `.strtab` (desplazamiento 1064) da `tally_sum`. Info `0x12` es enlace 1 (`"global"`) y tipo 2 (`"func"`). El índice de sección 2 es `.text`. Valor 0, tamaño `0x92` (146). `llvm-objdump -t` imprime `0000000000000000 g F .text 0000000000000092 tally_sum`.

COFF. El registro 28 del objeto COFF es `00 00 00 00 6c 00 00 00 a0 00 00 00 01 00 20 00 02 00`. Los primeros cuatro bytes son cero, así que el nombre está en el desplazamiento `0x6c` de la tabla de cadenas que sigue a los 36 registros: `tally_scale`. Valor `0xa0`, sección 1 (`.text`), tipo `0x20` (función), clase de almacenamiento 2 (externo, por tanto `"global"`), sin registros auxiliares. Un símbolo de sección como `.text` tiene un registro auxiliar. Sáltalo y conserva el índice crudo de cada registro, porque las reubicaciones de la etapa 4 también cuentan los registros auxiliares.

Mach-O. La entrada 9 del ejecutable es `62 00 00 00 0f 01 00 00 40 07 00 00 01 00 00 00`. `n_type` `0x0f` es `N_SECT 0x0e` más `N_EXT 0x01`: definido, global. `n_sect` 1 es `__text`, que contiene instrucciones, así que la clase es `"func"`. Valor `0x100000740`. La entrada 14 es `_puts` con `n_type` 1 (indefinido, externo) y `n_desc` `0x0100`. Los bits 8 a 15 de `n_desc` guardan el ordinal de biblioteca 1, el primer `LC_LOAD_DYLIB`.

C++. `names.cpp` compila a `_ZN5tally5resetEPNS_7CounterE`. Analízalo:

1. `_Z` inicia una codificación. `N ... E` es un nombre anidado: `5tally`, `5reset`. Registra `tally` como sustitución `S_`. La última parte del nombre de una función no se registra.
2. Siguen los parámetros. `P` es un puntero al tipo siguiente.
3. `N S_ 7Counter E` es un nombre anidado. `S_` se expande a `tally`, luego `Counter`. Registra `tally::Counter` como `S0_`.
4. El tipo de puntero `tally::Counter*` pasa a `S1_`.

Resultado: `tally::reset(tally::Counter*)`, el mismo texto que imprime `c++filt`.

```figure
pj-binary-inspector-3
```

Escribe un nombre manglado en el laboratorio. Muestra cada token, la tabla de sustituciones a medida que crece y el resultado.

## Implementa el contrato

`read_cstring(data: bytes, offset: int, end: int | None = None) -> str`: lanza `FormatError` cuando `offset` está fuera de `[0, end)` o no hay NUL antes de `end`. Decodifica UTF-8 con reemplazo.

`demangle(name) -> str | None`. Subconjunto admitido:

- `_Z` y la forma Mach-O `__Z`.
- Nombres simples y anidados (`N ... E`), funciones miembro const (`NK`), constructores `C1` `C2` `C3` y destructores `D1` `D2` `D3`, y `St` para `std::`.
- Tipos incorporados `v b c a h s t i j l m x y f d e w z` y `P`, `R`, `O`, `K` (puntero, referencia, referencia rvalue, const). Imprime `K` como sufijo: `char const*`.
- Sustituciones `S_`, `S0_`, `S1_`, etc., con dígitos en base 36.
- Una función con el único parámetro `v` imprime `()`.
- Devuelve `None` para un nombre que no está manglado, para algo que no es una cadena y para cualquier cosa fuera del subconjunto, como plantillas (`I ... E`) o una sustitución indefinida. Nunca lances.

`symbols(data: bytes) -> list[dict]`, un diccionario por símbolo:

```python
{"index": int, "name": str, "demangled": str | None, "value": int, "size": int | None,
 "kind": "func" | "object" | "section" | "file" | "notype" | ..., "binding": "local" | "global" | "weak",
 "section": str | None, "defined": bool, "table": "symtab" | "dynsym" | "coff" | "nlist"}
```

- ELF: lee cada sección `SYMTAB` y `DYNSYM`, salta la entrada 0 y toma la tabla de cadenas de `sh_link`. El índice de sección 0 es indefinido (`None`), `0xfff1` es `"*ABS*"`, `0xfff2` es `"*COMMON*"`. Un símbolo de sección sin nombre toma el nombre de su sección.
- COFF: un número de sección mayor que 0 nombra una sección, -1 es `"*ABS*"`, -2 es `"*DEBUG*"` y 0 con un valor no nulo en un símbolo externo es `"*COMMON*"`. La clase de almacenamiento 103 es `"file"`. Un símbolo estático con el nombre de la propia sección y un registro auxiliar es `"section"`. El tipo `0x20` es `"func"`. Una imagen PE no tiene tabla de símbolos, así que devuelve `[]`.
- Mach-O: salta las entradas de depuración (`n_type & 0xe0`). `N_SECT` nombra una sección, `N_ABS` es `"*ABS*"`, un externo indefinido con valor no nulo es `"*COMMON*"`. Añade `library_ordinal` (bits 8 a 15 de `n_desc`) a los símbolos indefinidos.
- `defined` es `section is not None`.

## Verifica y examina el resultado

```bash
python3 scripts/project_test.py binary-inspector --stage 3 --path learning-artifacts/binary-inspector --strict
```

Las pruebas comparan nombres, valores, tamaños, enlaces y secciones con `llvm-objdump -t` y `nm -m`, y los nombres desmanglados con `c++filt`.

## Investiga en qué condiciones falla

- Fija el desplazamiento de nombre de la entrada 1 del ELF a `0x7ffffff0`. `symbols` debe lanzar. No debe devolver un nombre vacío.
- Compara las compilaciones arm64 con y sin símbolos. Strip conserva cinco registros: cuatro importaciones indefinidas que dyld necesita enlazar y `__mh_execute_header`, que se referencia de forma dinámica. La biblioteca dinámica sin símbolos no conserva ningún registro.
- Prueba `_Z1fS_`. Todavía no hay sustitución, así que el desmanglador debe devolver `None`.
- Los nombres de MSVC como `??_C@_03IMLOALHE@low?$AA@` usan otro esquema. El desmanglador devuelve `None` para ellos.

## Posibles ampliaciones

- Añade argumentos de plantilla (`I ... E`) y parámetros de plantilla (`T_`).
- Lee la tabla `.gnu.version` del ELF y adjunta versiones al estilo `@GLIBC_2.2.5` a los nombres de `.dynsym`.
- Imprime el registro auxiliar de sección COFF: longitud, recuento de reubicaciones, suma de comprobación y selección COMDAT.

## Referencias

- [System V gABI, symbol table](https://www.sco.com/developers/gabi/latest/ch4.symtab.html)
- [Microsoft PE Format, COFF symbol table](https://learn.microsoft.com/en-us/windows/win32/debug/pe-format#coff-symbol-table)
- [Apple mach-o/nlist.h](https://github.com/apple-oss-distributions/xnu/blob/main/EXTERNAL_HEADERS/mach-o/nlist.h)
- [Itanium C++ ABI, mangling](https://itanium-cxx-abi.github.io/cxx-abi/abi.html#mangling)
