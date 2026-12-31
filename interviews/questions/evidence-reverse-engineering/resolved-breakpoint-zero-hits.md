---
id: resolved-breakpoint-zero-hits
title: Every breakpoint resolved and none was hit
card: evidence-reverse-engineering
kind: debug
level: 3
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [debugging, coding]
tags: [reverse-engineering, dynamic-analysis, debugger, inlining, verdicts]
minutes: 10
lessons: [phases/13-tools-and-protocols/42-dynamic-analysis-of-your-own-program, phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns]
manuals: []
practice: []
cheatsheet: [reverse-engineering]
related: [evidence-reverse-engineering/observed-derived-inferred, evidence-reverse-engineering/empty-list-is-not-absence]
updated: 2026-11-03
---

Un agent reporta "main llama a `bump`, `classify` y `sum_balances`". Tú construyes el programa en `-O2`, pones un breakpoint en cada nombre, y lo corres bajo el debugger. El programa imprime sus cuatro líneas y sale con status 0, y `breakpoint list` muestra cada breakpoint `resolved` con `hit count = 0`. Califica el claim del agent y los siete claims estáticos otros del plan, y nombra el error del harness que habría producido un transcript sin stops en un build donde las calls sí ocurren.

## Respuesta corta

Cada breakpoint se resolvió, así que el símbolo existe y se escribió un trap en su dirección; un hit count de cero tras una ejecución completa con exit status 0 significa que ningún fetch de instrucción lo alcanzó, así que para este build el claim de la call-edge está refutado, y solo ese, porque el compilador inlined las tres calls y plegó la suma en la constante 315. El claim de la salida está confirmado por las cuatro líneas y el exit status, y los claims del registro de argumento, offset de campo, store y stride son not-observed, porque ningún stop pudo probarlos, con los hit counts como razón. El error del harness es `--auto-continue`: un breakpoint así reporta ningún stop y el stop hook nunca corre, así que una primera versión del harness no registró nada ni siquiera en el build sin optimizar donde cada call ocurre; breakpoints planos, un stop hook y un presupuesto fijo de comandos `continue` lo arreglan.

## Respuesta completa

### Tres veredictos y nunca un cuarto

Un stop que probó un claim y coincidió es `confirmed`; un stop que lo probó y discrepó es `refuted`; un claim que ningún stop pudo probar es `not-observed`, con la razón. El ledger acepta los dos primeros como registros observados con autoridad `controlled-replay` y guarda el tercero como un unknown abierto. Un breakpoint resuelto nunca sustituye a una ejecución.

### Qué dice y qué no dice la refutación

El claim era que `main` llama a las tres funciones en este programa. Para este build y esta corrida no lo hace, y el harness comprobó que la ejecución completó, ya que un hit count de cero antes del exit solo significaría que la ejecución aún no había llegado a la call. El claim no decía que las funciones sean código muerto, y la ejecución tampoco lo dice: `nm` aún las lista porque son externas y otro objeto podría llamarlas, y la información de debug del build optimizado tiene cuatro subprogramas y cero entradas de inlined-subroutine, así que ni siquiera ella registra el inlining. El struct aún tiene `balance` en el offset 4 en este build; ningún stop leyó memoria para mostrarlo, y `not-observed` mantiene esa distinción.

### La ejecución sin optimizar para contraste

El mismo plan sobre el build `-O0` produjo once stops: hit counts 1, 3, 1 para los tres nombres y 2, 1, 1, 1 para los cuatro edge breakpoints colocados en el objetivo y el fall-through de dos branches condicionales. El watchpoint sobre `a->balance` disparó una vez con old value 250 y new value 255, que es una escritura de `by` igual a 5, y la primera fila de memoria leída en el stop de entrada decodificó palabra por palabra contra los offsets DWARF. Los ocho claims terminaron `confirmed` ahí.

### Dos trampas más de transcript

Un breakpoint de dirección ajustado sin nombrar el módulo se queda `unresolved` con `hit count = 0` durante toda la ejecución, porque un número pelado antes de que exista el proceso no tiene sección detrás; la forma que conecta una dirección de listing con una dirección de carga nombra el módulo. Y el primer `continue` después de que el proceso salió termina todo el archivo de comandos a menos que `interpreter.stop-command-source-on-error` sea false, así que `breakpoint list` nunca corre y el transcript no tiene hit counts que leer.

## Seguimientos

- **Nivel 3:** ¿Por qué la ejecución refuta las call edges sin hacer que las funciones sean código muerto? Esperado: el claim era sobre el `main` de este programa; las funciones están exportadas y otro objeto podría llamarlas.
- **Nivel 3:** ¿A dónde va el watchpoint sobre `a->balance` en la ejecución optimizada? Esperado: a ninguna parte; se ajusta en el stop de `bump`, que nunca ocurre, así que el claim del store es not-observed; un local residente en registro tampoco dispararía nunca.
- **Nivel 4:** El transcript se detiene antes de `breakpoint list`. ¿Qué pasó y qué cambia? Esperado: un `continue` después del exit terminó el archivo de comandos; ajusta el intérprete para que no deje de sourcear en error para que la tabla se imprima.
- **Nivel 4:** ¿Por qué conservar el transcript y no solo los veredictos? Esperado: los veredictos se derivan de él, cualquiera puede re-derivarlos, y su header registra la línea de comandos y la versión del debugger.

## Respuestas incorrectas

- "Hit count cero significa que las funciones son código muerto." Significa que ningún fetch las alcanzó en esta corrida de este build; están exportadas y otros callers son posibles.
- "`nm` las lista, así que son llamadas." La symbol table lista funciones exportadas; la información de debug muestra cuatro subprogramas y ninguna entrada inlined.
- "Usa auto-continue para que el transcript se quede limpio." Un breakpoint auto-continue reporta ningún stop y el hook nunca corre; el transcript limpio es evidencia vacía.

## Enseñado en

La [lección de análisis dinámico](../../../phases/13-tools-and-protocols/42-dynamic-analysis-of-your-own-program/) corre ambos builds y califica cada claim, y la [lección de evidencia](../../../phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns/) guarda los veredictos como registros observados y el resto como unknowns.