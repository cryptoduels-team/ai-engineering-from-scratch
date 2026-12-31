# Reglas de prosa

Un manual usa los límites del inglés técnico simplificado. La auditoría comprueba cada límite en cada tramo de prosa: párrafos, elementos de lista, celdas de tabla, conclusiones, afirmaciones de figura, pies de figura y notas de listado. Las citas, el código en línea, el código cercado y las referencias están exentos.

## Voz

- Escríbele a un solo lector, en segunda persona, sobre el mecanismo.
- Empieza cada sección desde una situación en la que el lector haya estado.
- Define un término una vez, úsalo igual en todas partes y añádelo al glosario.
- Un tema por párrafo.

## Límites

| Tramo | Límite |
|---|---|
| frase | 25 palabras como máximo |
| tesis | una frase, 30 palabras como máximo |
| afirmación de figura | una frase, 28 palabras como máximo, termina en punto |
| conclusión | una instrucción, 20 palabras como máximo |
| párrafo | 6 frases como máximo |

Una palabra es una secuencia de letras, dígitos o los caracteres `$ % . ' / -`. El código en línea cuenta como una palabra. Las referencias cuentan como cero palabras.

## Formas prohibidas

- Sin puntos y coma. Divide la frase.
- Sin rayas ni semirrayas. Usa dos puntos, una coma o un punto.
- Sin contracciones, como `don't`, `it's` o `you're`.
- Sin `may` en absoluto. Usa «can» o enuncia la condición.
- Sin intensificadores de relleno: `crucially`, `importantly`, `notably`, `ultimately`, `essentially`, `fundamentally`.
- Sin inflación: `game-changing`, `paradigm`, `pivotal`, `groundbreaking`, `revolutionary`, `unprecedented`, `cutting-edge`.
- Sin frases que eviten «is» o «has»: `serves as`, `stands as`, `acts as a testament`, `underscores`, `highlights the`.
- Sin preámbulos escenificados, como `here's why` o `here's the thing`.
- Sin frases con forma `not X but Y`. Di lo que es verdad.

## Palabras prohibidas

Cada fila lista las palabras y qué escribir en su lugar.

| Palabras | Escribe en su lugar |
|---|---|
| `wire`, `wires`, `wired`, `wiring` | la cosa real: the request, the response, the stream, the network |
| `stick`, `sticky`, `stuck` | stay, remain o keep |
| `glue`, `plumbing`, `knob`, `gotcha`, `footgun` | the code, the setting o the defect |
| `under the hood`, `escape hatch`, `sharp edge`, `first-class`, `out of the box`, `heavy lifting`, `moving parts`, `sweet spot`, `deep dive` | palabras llanas |
| `boil down`, `spin up`, `kick off`, `bake in`, `fall back`, `fallback` | un verbo llano |
| `gate`, `surface`, `front` (como verbos), `land`, `ship`, `fan out`, `catch` | un verbo llano. No uses un sustantivo ni una metáfora como verbo. |
| `in flight`, `out of band`, `bare`, `hand off`, `hand over`, `hand to`, `handoff` | palabras concretas: outside the protocol, plain, send, give |
| `delve`, `robust`, `seamless`, `crucial`, `comprehensive`, `landscape`, `tapestry`, `testament` | una palabra llana |
| `furthermore`, `moreover`, `leverage`, `additionally`, `actually`, `foster`, `garner`, `intricate` | una palabra llana |
| `meticulous`, `quietly`, `showcase`, `underscore`, `vibrant`, `enhance`, `interplay`, `align with` | una palabra llana |
| `enduring`, `bolster`, `highlight`, `valuable`, `journey`, `unlock`, `supercharge` | una palabra llana |

Las comprobaciones emparejan cada palabra con todas sus terminaciones, así que `gated`, `ships` y `landing` también fallan. Nombra la acción real, como `el operador aprueba el despliegue fuera del protocolo`.

## Patrones de reescritura

| En lugar de | Escribe |
|---|---|
| `The server may close the stream.` | `The server can close the stream.` o `The server closes the stream when the job ends.` |
| `The client sends a cancel; the server ignores it.` | `The client sends a cancel. The server ignores it.` |
| `Errors surface in the response.` | `The response holds the errors.` |
| `This ships in 1.0.` | `Version 1.0 adds this.` |
