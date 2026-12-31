# El modelo de estados

El modelo es un módulo ES simple sin DOM, sin temporizadores y sin aleatoriedad. El script de construcción lo incrusta en la página, y los tests lo importan directamente. Todo lo que muestra la página sale de su salida.

## Contrato

```js
export const DEFAULTS = { cache: true };
export function configOf(input) {}   // clamps any input to a valid config
export function simulate(input) {}   // returns { config, events, totals }
export function encode(config) {}    // config to a query string, "" for DEFAULTS
export function decode(search) {}    // query string to a config, bad values become defaults
```

Reglas del contrato:

- `configOf` acepta cualquier cosa y devuelve una configuración válida. Los valores desconocidos pasan a ser el valor por defecto.
- `simulate` nunca lee el reloj. El tiempo simulado es una suma de costes fijos de una tabla `COST`.
- `encode` escribe solo los valores que difieren de `DEFAULTS`, así la URL por defecto no lleva consulta.

## Forma del evento

Cada evento es un paso que muestra la máquina. La página de referencia usa estos campos:

```js
{
  index: 4,              // position in the list, starts at 0
  type: "schema",        // what happened, drives the motion beats
  station: "schema",     // which part does the work, drives the accent
  cost: 2,               // simulated ms for this step
  clock: 1132,           // running total of cost
  turn: 1,               // counters the readouts show
  calls: 1,
  context: ["req-01", "mem-01", "inv-2026-04", "inv-2026-05"],
  trace: "schema check passed",
  // event-specific fields: ok, errors, result, verdict, proposal
}
```

Guarda instantáneas (`context.slice()`) en cada evento. Las lecturas pueden mostrar así cualquier evento sin repetir la ejecución.

Dale a cada evento una cadena `trace`. El panel de traza, la cinta de la impresora y el texto para el lector de pantalla la usan todos.

## Límites

Un bucle en el modelo necesita un límite duro. La página de referencia se detiene tras 4 turnos del modelo y 3 intentos de herramienta. Sus esperas de retroceso son de 500 ms y 1000 ms, y su tiempo de espera es de 2000 ms. Una ejecución que alcanza un límite termina con estado `failed` y una línea de traza. Nunca da vueltas para siempre.

## Resultado

Termina cada ejecución con un evento `exit` y un estado de resultado. La página de referencia usa cuatro: `verified`, `declined`, `unchecked`, `failed`. Mantén el estado separado de la corrección. Una respuesta sin verificar puede ser correcta, y la página dice «Nothing checked this answer. It happens to be right this time.»

## Tests

Escribe estos tests antes de la geometría. La página de referencia tiene 14.

1. La ejecución sana produce la secuencia exacta de tipos de evento, unida en una sola cadena.
2. La aritmética da los números exactos que imprime la página, por ejemplo `{ diff: 3100, pct: 25 }`.
3. Cada configuración de fallo produce su propia secuencia y su propio resultado.
4. Un barrido sobre cada combinación de configuración. Cada ejecución termina con `exit` y se queda dentro de los límites. Cada evento tiene una `trace`, y el reloj nunca retrocede.
5. `simulate(config)` es profundamente igual a un segundo `simulate(config)`.
6. `decode("?" + encode(config))` es profundamente igual a `config`, y un valor sin sentido se decodifica a `DEFAULTS`.
7. La página publicada es igual a la salida de una construcción nueva.
8. El HTML de la página contiene cada gancho de control y la frase de simulación.

Ejecútalos con `node --test`. El arranque tiene cuatro de estos en `templates/model.test.mjs`.

## Estado en la URL

En cada carga, la página lee `decode(location.search)`. En cada cambio de configuración, llama a `history.replaceState` con `encode(config)`. Un botón «copy link» copia `location.href`. Un enlace compartido se abre con los mismos interruptores puestos.
