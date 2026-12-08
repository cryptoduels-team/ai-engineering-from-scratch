---
id: function-finders-in-a-stripped-build
title: nm says one function, the file has five
card: evidence-reverse-engineering
kind: tradeoff
level: 2
roles: [applied-ai-engineer, agentic-ai-engineer]
rounds: [screen, system-design]
tags: [reverse-engineering, stripped-binary, function-starts, signatures, mach-o]
minutes: 8
lessons: [phases/13-tools-and-protocols/40-linking-loading-and-stripped-binaries]
manuals: []
practice: []
cheatsheet: [re-from-scratch-tools]
related: [evidence-reverse-engineering/sweep-trap-addq-at-0x13]
updated: 2026-11-03
---

Un ejecutable arm64 stripped contiene cinco funciones, y `nm` lista un solo nombre. Compara cuatro formas de recuperar los function starts, puntúa cada una contra el gemelo unstripped en `-O0` y `-O2`, y di cómo nombras las funciones después y dónde choca ese nombrado.

## Respuesta corta

Gana la tabla del propio link editor: `LC_FUNCTION_STARTS` son nueve bytes de deltas uleb128 que listan los cinco starts en ambos niveles, y `strip` no lo toca. Un scan de prólogo para el frame store pre-indexado encuentra 0 de 5, porque el compilador emite `sub sp, sp, #N` primero; un mask para ese `sub` encuentra 5 de 5 en `-O0` y 1 de 5 en `-O2`, donde cuatro funciones hoja no tienen frame alguno. Los call targets más el entry point encuentran 5 de 5, ya que un `bl` a mitad de una función es algo que un compilador no emite para C. Los nombres vienen de firmas construidas desde tus propios objetos, un patrón de 32 bytes con los bytes de relocation como wildcard y un CRC16 de la cola; en `-O2` dos funciones comparten sus primeros 36 bytes porque una inlined a la otra, y el byte de cola en 44 y las longitudes 60 contra 72 dividen la colisión.

## Respuesta completa

### Los cuatro finders

| Método | Qué lee | `-O0` | `-O2` | Por qué |
|---|---|---|---|---|
| `LC_FUNCTION_STARTS` | deltas uleb128 en `__LINKEDIT` | 5 de 5 | 5 de 5 | escrito para el unwinder y el crash reporter; sobrevive a `strip` |
| prólogo del frame-store | `stp x29, x30, [sp, #-0x10]!` | 0 de 5 | 0 de 5 | el compilador guarda el par en un offset positivo después de `sub sp` |
| mask de `sub sp` | `(word & 0xff0003ff) == 0xd10003ff` | 5 de 5 | 1 de 5 | las funciones hoja en `-O2` no asignan frame; una empieza con `cbz` |
| call targets | todo `bl` dentro de `__text`, más el entry de `LC_MAIN` | 5 de 5 | 5 de 5 | nada llama a `main`, así que el entry se agrega a mano |

Aquí no aparecieron falsos positivos porque el programa es pequeño. Patrones de un byte como el byte `push rbp` de x86-64 caen dentro de otras instrucciones, y por eso los archivos de patrones reales emparejan un patrón de inicio con un byte que debe terminar la función anterior. Prefiere las tablas que escribió el link editor, luego call targets para llenar huecos, y scan de bytes al final.

### Qué deja strip por formato

Los nombres que liga el loader sobreviven en todas partes: imports y exports en la dynamic symbol table, los directorios de import y export de una imagen PE, la tabla de imports encadenados y el trie de exports de un Mach-O. Los function starts sobreviven como datos de unwind (`.eh_frame` salvo que se construya sin unwind tables), como entradas `.pdata` para funciones no hoja en una imagen PE, y como `LC_FUNCTION_STARTS`. La static symbol table y las secciones de debug se van. Una librería totalmente stripped cuya symbol table guarda cero registros aun linkea, porque el link editor lee el trie de exports.

### Las firmas y la colisión

Una firma son los primeros 32 bytes de una función con cada byte relocatable marcado como variante, un CRC16 sobre los bytes después del patrón hasta el primer byte variante, y los nombres que la función referencia. Construidas desde los objetos unstripped y aplicadas en cada start recuperado, las firmas nombran las cinco funciones en ambos niveles. En `-O2` las dos funciones en colisión producen líneas de patrón y CRC idénticas; el reporte registra ambos candidatos y el byte que los decidió. Una colisión que nada separa sigue siendo un unknown. La premisa también se comprueba: todo byte no variante de cada función del objeto es igual al byte en el mismo offset del archivo linkeado, así que el link editor solo cambió las palabras relocatables.

## Seguimientos

- **Nivel 2:** ¿Por qué el scan del frame store no encuentra nada ni siquiera en `-O0`? Esperado: el compilador emite `sub sp` primero y guarda el frame record en un offset positivo, así que la forma pre-indexada nunca ocurre.
- **Nivel 3:** ¿Por qué `strip` no puede quitar la tabla de function starts? Esperado: el unwinder y el crash reporter la leen, el link editor la escribe en `__LINKEDIT`, y solo la symbol table es la del debugger.
- **Nivel 3:** Dos firmas coinciden en el mismo start. ¿Qué registras? Esperado: ambos candidatos, el byte de cola y las longitudes que los dividen, y un unknown cuando nada lo hace.
- **Nivel 4:** ¿Qué tabla cumple este papel en una imagen PE, y a quién omite? Esperado: `.pdata` con sus entradas `RUNTIME_FUNCTION`, que omiten las funciones hoja que no asignan stack y no llaman a nada.

## Respuestas incorrectas

- "`nm` muestra una función, así que hay una." Muestra la symbol table; la tabla de starts del link editor lista cinco.
- "Escanea el prólogo estándar." En `-O2` cuatro de cinco funciones no tienen frame; el scan reporta lo que el compilador decidió emitir.
- "Un CRC que coincide prueba el nombre." Dos funciones compartieron patrón y CRC; el byte de cola y las longitudes decidieron, y el registro lo dice.

## Enseñado en

La [lección de linking](../../../phases/13-tools-and-protocols/40-linking-loading-and-stripped-binaries/) puntúa los cuatro finders contra el gemelo unstripped y construye las firmas que colisionan en `-O2`.