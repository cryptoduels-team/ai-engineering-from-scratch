---
id: a-handoff-is-not-a-status-report
title: What a handoff packet carries that a status report does not
card: agents
kind: concept
level: 1
roles: [agentic-ai-engineer, forward-deployed-ai-engineer, ai-developer-relations-engineer]
rounds: [screen, ml-breadth]
tags: [handoff, next-action, multi-session, clean-state, state-file]
minutes: 6
lessons: [phases/14-agent-engineering/40-multi-session-handoff]
manuals: []
practice: []
cheatsheet: [agent-workbench-ops]
related: [agents/seven-surfaces-one-symptom-each]
updated: 2026-11-03
---

Al final de cada sesión, tu agent escribe un párrafo que dice qué hizo. La sesión siguiente aún gasta su primera media hora descubriendo dónde están las cosas. ¿Qué le falta al artefacto de fin de sesión, y cómo lo produces para que nunca se omita?

## Respuesta corta

El párrafo es un reporte de estado, y un handoff necesita siete campos: un resumen, los archivos modificados, los comandos ejecutados, los intentos fallidos, los riesgos abiertos, la siguiente acción y un puntero a los reportes de verificación y revisión. La siguiente acción es el campo más importante, porque hace determinista el primer paso de la sesión siguiente. Genera el paquete desde los artefactos del workbench en vez de pedirle al agent que lo escriba, y ejecuta primero una comprobación de limpieza para que el paquete describa un árbol en el que la sesión siguiente pueda confiar.

## Respuesta completa

### Los siete campos

| Campo | Pregunta a la que responde |
|---|---|
| `summary` | Qué se hizo, en un párrafo |
| `changed_files` | El diff de un vistazo |
| `commands_run` | Qué se ejecutó, según los feedback records |
| `failed_attempts` | Qué se intentó y por qué no funcionó |
| `open_risks` | Qué puede dañar la sesión siguiente, con su severidad |
| `next_action` | El primer paso concreto que toma la sesión siguiente |
| `verdict_pointer` | La ruta a los reportes de verificación y revisión |

Un paquete con todos los campos excepto `next_action` es un reporte de estado. Es útil, pero la sesión siguiente aún tiene que decidir qué hacer primero.

### Generado, no escrito

Un handoff escrito a mano es lo que se omite en un día difícil. El generador lee el state file, el reporte de verificación, el reporte de revisión y el log de feedback, y emite el paquete en dos formas. `handoff.md` es para el humano. `handoff.json` es para el agent siguiente. Si discrepan, gana el JSON. El trabajo del agent es dejar el workbench en un estado que el generador pueda resumir.

### Recorta el log

El log de feedback puede contener cientos de registros. El paquete lleva solo los últimos K más cada registro con un exit distinto de cero. La sesión siguiente carga el log completo si lo necesita.

### Deja un estado limpio

Un paquete perfecto no sirve de nada si la sesión siguiente abre sobre un diff aplicado a medias, un archivo temporal suelto, una rama equivocada y tests que dan error antes de correr. La limpieza es su propia fase, y es una comprobación, no un hábito. El working tree se hace commit o se stash con una nota. No quedan artefactos temporales. Los tests están verdes, o rojos con la falla nombrada en los riesgos abiertos. El tablero de características coincide con la realidad. La rama es la esperada. La fase de limpieza emite una lista de problemas bloqueantes, y una lista vacía es la precondition que el generador asserta antes de escribir.

## Preguntas de seguimiento

- **Nivel 1:** ¿Por qué gana el JSON cuando las dos formas discrepan? Esperado: el agent siguiente carga el JSON, así que la forma legible por máquina es la que conduce la sesión siguiente.
- **Nivel 2:** ¿Qué intentos fallidos pertenecen al paquete? Esperado: cada registro con un exit distinto de cero, con la cadena de reintentos visible, para que la sesión siguiente no repita un callejón sin salida conocido.
- **Nivel 2:** ¿Cuál es la diferencia entre un handoff y el state file? Esperado: el state file se lee en cada turno y guarda dónde está el agent, mientras que el handoff se genera una vez al final de la sesión y le dice a la sesión siguiente dónde empezar.
- **Nivel 3:** Dos sesiones en dos ramas distintas escribieron un handoff cada una. ¿Cómo elige la sesión siguiente uno de ellos? Esperado: cada paquete lleva una rama, un último commit bueno conocido y un status de active, superseded o archived, y solo el paquete active de esta rama conduce la sesión.

## Respuestas equivocadas

- "Pídele al agent que escriba un resumen detallado al final." Un resumen escrito se omite cuando la sesión termina mal, y son las sesiones malas las que más necesitan el handoff.
- "El historial del chat es el handoff." El historial se recorta o desaparece, y la sesión siguiente no puede reproducir una hora de chat en su primer minuto.
- "Un reporte de verificación verde basta para reanudar." El reporte prueba el estado de la tarea, no el estado del árbol, y un árbol sucio le cuesta a la sesión siguiente sus primeros diez minutos.

## Enseñado en

La [lección de handoff multi-sesión](../../../phases/14-agent-engineering/40-multi-session-handoff/) construye el paquete a partir de los archivos del workbench y agrega la comprobación de limpieza.