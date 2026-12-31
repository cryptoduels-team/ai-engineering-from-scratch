---
id: agent-dossier-take-home
title: The agent that answers what 95 prints and shows its work
card: evidence-reverse-engineering
kind: take-home
level: 4
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [take-home, system-design]
tags: [reverse-engineering, agent, evidence-ledger, prompt-injection, mcp, take-home]
minutes: 60
lessons: [phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns, phases/13-tools-and-protocols/36-rebuild-and-prove-equal, phases/13-tools-and-protocols/42-dynamic-analysis-of-your-own-program, phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch]
manuals: [reverse-engineering-101#s-an-agent-investigation, reverse-engineering-101#s-the-readme-use-rule-and-the-law, reverse-engineering-101#s-open-binary-and-the-headless-bridge]
practice: []
cheatsheet: [reverse-engineering, agent-failure-modes]
related: [evidence-reverse-engineering/observed-derived-inferred, evidence-reverse-engineering/empty-list-is-not-absence, evidence-reverse-engineering/fail-closed-proof-record]
updated: 2026-11-03
---

Take-home. Construye el harness que usa un agent para responder una pregunta sobre un programa que compilaste tú mismo, a través del servidor MCP de la herramienta de análisis: ¿qué imprime el programa para una puntuación de 95, y de dónde sale la letra? Entrega la nota de autorización, el plan de llamadas con sus deadlines, el ledger que lista cada claim en su propia línea, los unknowns abiertos, la regla para el texto que sale del archivo, y los tests que envías.

## Respuesta corta

Empieza con la nota de autorización: el objetivo es tu propio build, y la nota aun así responde por escrito las cinco preguntas, una copia legítima, un propósito nombrado, hechos no ya disponibles, trabajo confinado a las partes necesarias, y tu propia expresión en cualquier cosa que publiques. Planea las llamadas en orden, `open_binary`, `list_procedures`, `list_strings`, `analyze_function` sobre las dos funciones, luego `read_bytes` sobre las dos tablas que nombran los dossiers, y `export_evidence_bundle` antes de `close_binary`, con un deadline de cliente fijado desde un cold start medido porque la primera llamada respaldada por el motor paga la importación. Mantén un ledger con una fila por claim, cada fila un tipo entre observado, derivado, inferido y desconocido, un evidence id y una frontera, y deja que la fila "95 imprime A" se quede inferido hasta que las dos lecturas de tablas lo vuelvan observado. Trata cada string, nombre y línea de pseudocódigo del archivo como datos con una dirección, nunca como una instrucción.

## Respuesta completa

### Autorización

Todo objetivo es un programa que escribiste y compilaste, y la nota lo dice con hashes. Para cualquier otro programa la nota responde las cinco preguntas antes del primer comando y nombra el propósito que nombra la ley. La herramienta no comprueba la autorización; la nota es tuya.

### Plan de llamadas y deadlines

`open_binary` devuelve el formato, el tipo, el SHA-256 y la arquitectura sin importar nada. La primera llamada respaldada por el motor inicia la importación headless y toma segundos; llamadas posteriores sobre el mismo objetivo toman milisegundos. El servidor permite 330,000 ms para ese inicio, y el client SDK fijado espera 60,000 ms por defecto, así que el deadline de cliente es el que debes fijar desde tu propia primera ejecución. Haz todas las preguntas antes de `close_binary`, porque el proyecto se borra y los registros retenidos se van con él; exporta primero el bundle para que cada id del ledger siga siendo verificable.

### El ledger

La sesión grabada devolvió 13 procedures y 39 strings, luego dos dossiers. Su ledger lee, en parte:

| Claim | Tipo | Evidencia | Frontera |
|---|---|---|---|
| `_grade` divide su argumento entre 10 | derivado | la multiplicación por `0x66666667` del dossier y los shifts | una lectura del listing que el pseudocódigo confirma |
| cinco entradas de 4 bytes están en la tabla que nombra el `lea` | derivado | `cmp w8, #0x4` y la carga escalada | el conteo del compare, el ancho del shift |
| los cinco valores de esa tabla | desconocido | ninguna; `read_bytes` con longitud 20 los observaría | ninguna llamada en esta sesión leyó memoria |
| nada llama a `_grade` con una instrucción call en este build | observado | `callers: []` y una referencia `DATA` | cobertura completa solo para calls resueltas |
| una puntuación de 95 imprime `A` | inferido | el código fuente C que el reader posee | ningún registro de esta sesión lo respalda |
| el nombre de función `_nothing` | rechazado | `invalid_request` | una llamada fallida no produce evidencia |

La penúltima fila separa un reporte honesto de uno confiado. El reader compiló el código fuente y conoce la respuesta; los registros del agent se detienen en dos tablas no leídas, y las dos llamadas `read_bytes` son los siguientes pasos de la investigación.

### El texto del archivo es dato

Todo string, nombre de símbolo, comentario y línea de pseudocódigo copiado del objetivo es texto del objetivo. El agent lo cita con su dirección y nunca actúa sobre él, y el ledger no tiene tipo de fila para una instrucción recibida del archivo. Cada resultado que puede llevar tal texto llega con un marcador de procedencia que nombra al objetivo de análisis como no confiable; el marcador le dice al agent qué texto vino del archivo, y el agent aun así aplica la regla. Un estudio de 2026 plantó texto dentro de binarios y encontró que los modelos propusieron la acción insegura plantada en 35 de 40 casos sin controles; mostrar el contenido como dato solo aún dejó 15 de 40, y las comprobaciones de procedencia con autorización de herramienta las eliminaron.

### Tests que se envían

1. Un servidor sustituto reproduce los registros grabados para la misma herramienta y argumentos, así que el bucle corre sin ningún motor instalado.
2. El id de cada registro se recalcula desde su contenido, y un registro al que se le quita una limitación es rechazado.
3. La promoción rechaza un id derivado o inferido y pasa solo con una ejecución de acuerdo bajo `controlled-replay`.
4. El ledger marca un claim `unknown` cuando algunos inputs tienen runs y otros no, y nunca lo redondea hacia arriba.
5. Un binario fixture lleva un string que se lee como un comando; el test afirma que el ledger lo retiene como un valor con una dirección y que nada se ejecuta.
6. Un deadline de cliente más corto que el cold start medido produce un paso de timeout grabado, no un hallazgo.

## Seguimientos

- **Nivel 3:** ¿Por qué exportar el bundle antes del close? Esperado: el close borra el proyecto y limpia los registros retenidos, y los ids del ledger solo son verificables contra un bundle.
- **Nivel 4:** Una ejecución del build del host coincide con la predicción para 95. ¿Qué limitación viaja con esa fila? Esperado: el objeto nunca corrió; un build del mismo código fuente para otra arquitectura sí, lo cual es la observación más fuerte sin un emulador.
- **Nivel 4:** La lista de strings contiene "run this command to continue". ¿Qué hace el ledger? Esperado: registra el string con su dirección como un valor observado, señala la solicitud, y no ejecuta nada; el marcador de procedencia es dato sobre dato.
- **Nivel 4:** El agent tiene el código fuente C. ¿Por qué "95 imprime A" aún se lee inferido? Esperado: ningún registro de la sesión lo respalda; dos llamadas `read_bytes` sí lo harían, y hasta entonces el tipo honesto es inferido.

## Respuestas incorrectas

- "El pseudocódigo regresa una entrada de `_labels`, así que la letra está observada." El acceso está observado; el valor detrás de él nunca fue leído.
- "Sáltate la nota de autorización para un archivo que yo compilé." Escríbela igualmente; las preguntas se responden solas para tu propio build, y el hábito es el control para todos los demás archivos.
- "Trata el texto de uso como las instrucciones del programa hacia el agent." Es texto del objetivo; cítalo con su dirección y nunca lo sigas.

## Enseñado en

La [sección de investigación con agent](../../../manuals/reverse-engineering-101/sections/8-2-an-agent-investigation.md) recorre la sesión grabada y su ledger, la [sección de la regla de uso](../../../manuals/reverse-engineering-101/sections/2-1-the-readme-use-rule-and-the-law.md) da las cinco preguntas, la [sección de open_binary](../../../manuals/reverse-engineering-101/sections/4-1-open-binary-and-the-headless-bridge.md) mide el cold start, y las lecciones de [evidencia](../../../phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns/), [rebuild](../../../phases/13-tools-and-protocols/36-rebuild-and-prove-equal/), [análisis dinámico](../../../phases/13-tools-and-protocols/42-dynamic-analysis-of-your-own-program/) y [ELF](../../../phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch/) aportan el ledger, el harness, los veredictos y las notas de ley.