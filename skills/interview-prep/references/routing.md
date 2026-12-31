# Enrutar lagunas

Una laguna es una afirmación que el aprendiz falló, una respuesta incorrecta con
la que coincidió o un número sin respaldo. Cada laguna va al material que la
enseña.

## Destinos

Toma los destinos solo del ítem. Usa este orden y detente en tres.

| Orden | Fuente | Muéstralo como | Siguiente acción |
|-------|--------|------------|-------------|
| 1 | front matter `manuals`, `<manual-id>#s-<slug>` | `manuals/<manual-id>/sections/<file>.md` | lee esa sección |
| 2 | front matter `lessons`, `phases/NN-x/MM-y` | la ruta de la lección | `learn` sobre esa lección, en la forma del host |
| 3 | front matter `practice` | `practice/<id>` | haz la tarea de práctica |
| 4 | front matter `cheatsheet` | `cheatsheets/<id>.md` | lee la hoja de referencia |
| 5 | la fase de una lección de destino | el número de fase | `check-understanding <phase>`, en la forma del host |

Para encontrar el archivo de una sección de manual, busca en
`manuals/<manual-id>/sections/` el archivo cuyo nombre acaba en `-<slug>.md`. Un
slug que empieza por `ref-` nombra una sección de referencia, como
`r-3-incident-index.md`.

Elige el destino más cercano a la afirmación faltante. Una laguna sobre un
número medido va primero a la sección del manual, porque el manual contiene la
medición. Una laguna sobre un concepto va primero a la lección.

Si el ítem no nombra ningún destino que encaje, da la frase `Taught in` del ítem
y di que no existe un destino más cercano. No nombres una lección ni una sección
que el ítem no nombre.

## Mostrar una ruta

Usa una línea por cada laguna:

```text
Gap: <plain words>. Read <path>. Then <next action in the host form>.
```

Muestra la página del ítem en el sitio después de que el aprendiz haya
respondido, nunca antes. El sitio muestra la respuesta tras un pliegue, y el
aprendiz puede abrirlo por error.

## Fechas de vencimiento

Espacia los repasos. Fija la fecha `Due` según el número de veces que la laguna
ha estado abierta.

| Veces abierta | Vencimiento |
|------------|-----|
| primera vez | el día siguiente |
| segunda vez | tres días después |
| tercera vez y posteriores | siete días después |

## Modo Review

1. Lee el estado actual, como dice [el archivo de estado](state-file.md).
2. Enumera las lagunas abiertas y vencidas, de la más antigua a la más reciente.
   Pregunta al aprendiz si leyó el destino. No marques una laguna como cerrada
   solo por esa respuesta.
3. Para cada laguna vencida, haz un ítem que pruebe la afirmación fallada. Usa un
   ítem nuevo de la misma tarjeta y el mismo nivel cuando su `Short answer` o su
   `Full answer` contenga esa afirmación. Si no, vuelve a hacer el prompt o el
   seguimiento del ítem antiguo que prueba la afirmación, y dilo. No uses un
   ítem que pruebe otra afirmación.
4. Califica la respuesta sobre la afirmación fallada. Cuando la respuesta enuncia
   la afirmación, cierra la laguna con una fila Gaps nueva. Si no, añade una fila
   abierta nueva con la siguiente fecha de vencimiento. La fila Attempts de
   repaso enumera cada id `G-` que cerró o abrió en su celda `Gaps`.

Terminado cuando: cada laguna vencida tiene una fila nueva, cerrada o abierta.

## Enviar una laguna a una skill del curso

Cuando una laguna necesita una lección completa, ofrece `learn` sobre la lección
de destino en la forma del host. La skill del curso es dueña de su propio archivo
de estado. No escribas el progreso de lecciones en `INTERVIEW-LEARNING.md` ni
las lagunas en `LEARNING.md`.
