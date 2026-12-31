# Plantilla de sección

Copia este esqueleto en `sections/<n>-<m>-<slug>.md`. Sustituye cada valor. Mantén el orden de los bloques.

`````text
# CancelJob and terminal states

> Three terminal states end a job, the server chooses two of them, and CancelJob asks for the third.

Your client starts a long job and the user closes the window. The job keeps running and keeps spending money.

When you finish this section, you can tell the three endings apart, call `CancelJob`, and predict what a finished job answers.

## Terminal states

**Terminal state:** one of the three states that end a job: `DONE`, `FAILED`, and `CANCELED`.

```rule
label: the terminal rule
source: spec §3.4
---
"Once a job reaches a terminal state, it cannot restart."
```

```figure
id: fig-job-endings
kind: comparison
title: three ways a job ends
claim: The server chose two of these endings and the client chose one, and no call moves a job out of any of them.
caption: Each card is one job from the kit. Read the owner of the ending, then the final status. From capture/out/04-cancel.http.
```

```listing
title: the job after the cancel
source: capture/out/04-cancel.http
lang: json
note: Cut to the id and the state.
---
{
  "id": "job-0003",
  …
  "state": "CANCELED"
}
```

A second cancel gets an error, as §3.4 says for a job that is "already in a terminal state" {{spec §3.4}}.

```takeaways
- Stop every poll loop on all three terminal states.
- After a cancel that errors, read the job and act on its state.
```

Sources: spec §3.4 (research/sources/spec.md); capture/out/04-cancel.http
`````

## Reglas para cada bloque

| Bloque | Regla |
|---|---|
| título | la primera línea, un `#`, el nombre que usa la especificación |
| tesis | una línea `>` justo debajo del título, una frase, 30 palabras como máximo |
| apertura | una situación concreta, y después «When you finish this section, you can ...» dentro de los dos primeros párrafos |
| definición | un párrafo que empieza con `**Término:**`, escrito una vez y añadido después al glosario |
| `rule` | `label` y `source`, una línea `---` y después la cita. La primera palabra de `source` es una clave de cita. |
| `figure` | `id`, `kind`, `title`, `claim`, `caption`. El id va en minúscula y con guiones, y existe un SVG con ese id en `figures/`. |
| `listing` | `title`, `source`, `lang`, `note` opcional, una línea `---` y después líneas copiadas del archivo de origen |
| `takeaways` | exactamente un bloque, dos o más elementos `- `, cada uno una instrucción de 20 palabras como máximo |
| línea de fuentes | el último párrafo, empieza por `Sources: `, nombra cada archivo y sección que usa el texto |

## Cortes de listado

Cada línea del listado, después de recortar, debe aparecer en el archivo de origen. Cuando una línea lleva `…`, cada trozo de 3 caracteres o más a cada lado debe aparecer en el origen. Una línea que es solo `…` marca un corte de líneas enteras. Di en la `note` qué quitó el corte.

## Citas

Una cita es `{{key reference}}`, como `{{spec §3.1.5}}`, `{{proto TaskState}}` o `{{sdk src/server/handler.py}}`. La primera palabra es la clave, y `quoteSources` debe declararla. Una cita de 24 caracteres o más seguida de una referencia se comprueba palabra por palabra contra el archivo incluido de esa clave.

## Referencias cruzadas

Enlaza una sección como `[CancelJob](#s-4-4)`. Enlaza una figura como `[figure](#fig-job-endings)`. Las ediciones impresas añaden el número de página. Enlaza una lección o un archivo del repositorio por su ruta, como `[the lesson](phases/13-tools-and-protocols/19-a2a-protocol)`.

## Secciones de referencia

Una sección de referencia tiene un título, una tesis y una línea `Sources:`. No tiene frase de resultado ni conclusiones. La parte de referencia guarda tablas de métodos, objetos y campos, estados, errores y un glosario. Termina con las fuentes, el registro de conflictos y un bloque `figure-index` vacío.
