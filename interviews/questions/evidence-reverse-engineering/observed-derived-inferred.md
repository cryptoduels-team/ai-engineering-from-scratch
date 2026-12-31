---
id: observed-derived-inferred
title: Three words for one sentence about grade(55)
card: evidence-reverse-engineering
kind: concept
level: 1
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [screen, ml-breadth]
tags: [reverse-engineering, evidence, confidence, authority, decompiler]
minutes: 6
lessons: [phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns]
manuals: [reverse-engineering-101#s-the-evidence-record]
practice: []
cheatsheet: [reverse-engineering]
related: []
updated: 2026-11-03
---

Un agent le pide `grade` a un decompilador, lee el branch default del pseudocódigo, y reporta "grade(55) regresa 0, observado". La línea del pseudocódigo es `uVar1 = -(param_1 >> 0x1f) ^ (uint)((ulong)((long)param_1 * 0x66666667) >> 0x3f);` y los bytes en ese punto son `xor eax, eax`. ¿Cuál de las tres palabras de confianza corresponde a cada claim escondido en esa frase?

## Respuesta corta

La confianza es una de tres palabras y nunca un número: `observed` es un hecho leído de bytes o de una ejecución, `derived` es un hecho computado desde registros observados, e `inferred` es una expectativa que ninguna observación declara aún. El registro es observed sobre lo que el decompilador imprimió, con autoridad `shipped-artifact`, porque el archivo en disco fue la fuente. Que el valor predeterminado es 0 es derived, desde el `xor` del listing y desde la expresión, la cual siempre es 0 y nunca dice 0. Que `grade(55)` regresa 0 cuando la función corre se queda inferred hasta que un registro `execute_function` con autoridad `controlled-replay` esté de acuerdo con ello.

## Respuesta completa

### Los dos enums

| Valor | Significado |
|---|---|
| `observed` | leído de bytes o de una ejecución |
| `derived` | computado desde registros observados |
| `inferred` | una expectativa que ninguna observación declara |
| `shipped-artifact` | el archivo en disco fue la fuente |
| `controlled-replay` | una ejecución que tú controlaste produjo el hecho |
| `analyst-inference` | tu propio juicio |
| `historical-reference` | un árbol o documento más antiguo |
| `external-service` | un servicio fuera del archivo y el host |

Cuando un productor no dice nada, el registro recibe `observed` y `shipped-artifact`. Lee `observed` con cuidado: en un dossier de función significa que la herramienta registró lo que el decompilador regresó, con los bytes como autoridad. No significa que el pseudocódigo sea la fuente del programa.

### Las dos confusiones que más cuestan

La primera trata el pseudocódigo como una observación del comportamiento. Es una observación de lo que el decompilador imprimió. La expresión de arriba y la instrucción producen ambas 0 para todo input, y el agent no lo sabía; confió en el texto porque una herramienta lo produjo. La segunda trata una lista vacía como prueba de ausencia. La cobertura faltante es desconocida, no ausencia.

### Cómo se transmite una afirmación

Un claim pasa de inferred a soportado solo a través de corridas observadas: `pass` cuando todo input tiene una ejecución de acuerdo y ninguna discrepa, `fail` cuando cualquier corrida discrepa, `unknown` cuando algunos inputs tienen corridas y otros no, `unsupported` cuando ninguna entrada tiene corrida. Una ejecución de un build del host del mismo código fuente cuenta, con la limitación de que el objeto mismo nunca corrió. Esa frase viaja con el claim, porque un reporte que la omite ha perdido información que el lector necesita.

## Seguimientos

- **Nivel 1:** ¿Por qué la confianza es una palabra y no una probabilidad? Esperado: las tres palabras nombran el tipo de respaldo, y un número escondería cuál era.
- **Nivel 2:** Una ejecución del mismo código fuente compilado para el host coincide con la predicción. ¿El claim sobre el objeto x86-64 es observado? Esperado: sí, con la limitación de que un build del host corrió y el objeto no; es la observación más fuerte sin un emulador.
- **Nivel 2:** ¿Qué autoridad recibe una ejecución bajo tu propio harness? Esperado: `controlled-replay`, en oposición a `shipped-artifact` para una lectura del archivo.
- **Nivel 3:** La firma del decompilador dice que la función regresa 16 bytes y toma un tercer parámetro. ¿Qué palabra? Esperado: la inferencia del proveedor; el dossier marca su confianza de tipo de retorno como baja, y el registro debería decirlo.

## Respuestas incorrectas

- "Es observado porque una herramienta lo produjo." El texto de la herramienta es observado; el comportamiento que describe es derived o inferred.
- "Dale una confianza de noventa por ciento." La confianza es una categoría con tres valores, no un número.
- "La expresión es un bug del decompilador." Es correcta e ilegible; dos escrituras de un bit se cancelan, y la instrucción lo dice en dos bytes.

## Enseñado en

La [lección de evidencia](../../../phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns/) construye un ledger con las tres palabras y cinco autoridades, y la [sección del registro de evidencia](../../../manuals/reverse-engineering-101/sections/5-1-the-evidence-record.md) muestra los campos en un dossier grabado.