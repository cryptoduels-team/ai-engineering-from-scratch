# Circuitos

Un circuito es un conjunto de rondas para un rol, en una sesión o repartidas
en varias sesiones. Úsalo cuando el aprendiz pida un circuito completo, un día
de práctica o el circuito de un rol concreto.

## Encontrar el circuito

1. Si existe `interviews/loops/<role-id>.md`, úsalo. Su front matter tiene
   `role`, `title`, `minutes` y `updated`. Su cuerpo enumera las rondas. Cada
   ronda nombra un valor de `rounds`, sus minutos y un README de tarjeta.
2. Si no existe, construye un circuito por defecto a partir del rol en
   `interviews/roles.yaml`, como se describe abajo. Dile al aprendiz que el
   circuito es un valor por defecto.

## Circuito por defecto

Usa las tarjetas del rol en su orden de `roles.yaml`. Elige un ítem para cada
ronda de esas tarjetas.

| Ronda | Regla del ítem | Modo |
|-------|-----------|------|
| screen | nivel 1 o 2, tipo `concept`, de la primera tarjeta del rol | Question |
| ml-depth | el nivel del aprendiz, de la siguiente tarjeta que tenga ítems | Question |
| system-design | tipo `design` o `tradeoff`, de `system-design` u otra tarjeta del rol | Question |
| debugging | un escenario, cuando el rol incluye `scenarios` | Scenario |
| behavioral | un ítem de `behavioral` | Question |

Sáltate una ronda cuando ninguna tarjeta del rol tenga un ítem para ella. Di
qué ronda te saltaste y por qué.

## Rondas sin ítem

Un archivo de circuito puede dar una ronda como una tarea sin ítem, como una
tarea de diseño con un objetivo de carga y latencia. Busca primero un ítem en
la tarjeta de esa ronda. Si ningún ítem encaja, dile al aprendiz que el banco no
tiene ítem para la ronda y sáltatela. No califiques una ronda que no tiene
secciones de banco.

## Rondas de código

La tarjeta `coding` enlaza a tareas de práctica bajo `practice/`. Da al aprendiz
el id de la tarea y su ruta, y dile que ejecute el calificador de la tarea. No
califiques el código tú mismo. Registra el resultado que imprime el calificador,
con modo `loop:<role-id>`.

El calificador termina con la línea `N of M checks pass.` Mapéala a la columna
Grade: todas las comprobaciones pasan es `strong`, algunas pasan es `partial`, y
ninguna pasa, o el código no carga, es `missed`. Una comprobación con `ERROR` o
`SKIP` no pasa.

## Ejecutar el circuito

1. Da el plan: cada ronda, sus minutos y su modo. No des los títulos de los
   ítems.
2. Ejecuta cada ronda con su modo. Mantén la regla central en cada ronda.
3. Entre rondas, da la palabra de nivel de la ronda que terminó, en una línea.
   Deja las rutas de las lagunas para el final.
4. Al final, usa Score and close para todo el circuito. Escribe una fila Attempts
   por cada ronda ejecutada, con modo `loop:<role-id>`. No escribas fila para una
   ronda saltada.

Terminado cuando: cada ronda ejecutada tiene una fila Attempts, y el cierre
enumera las lagunas abiertas por ronda y las rondas que te saltaste.

## Rondas de comportamiento

Un ítem de comportamiento no tiene una única afirmación correcta. Califica la
forma de la historia contra el ítem: la situación, la decisión que tomó el
aprendiz, el resultado medido y qué cambió después. Una historia sin resultado
medido es como máximo partial. No juzgues a la persona. Juzga la evidencia de la
historia.

## Tiempo

Si el host puede mostrar la hora, da los minutos restantes al inicio de cada
ronda. Si el aprendiz se pasa de los minutos de una ronda, termina el paso
actual y después continúa. Registra `over time` en la celda `Note`.
