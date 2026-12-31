# Calificación

Califica texto libre contra el ítem del banco. El aprendiz nunca ve este
archivo, las palabras «rubric» ni «score», ni un número como calificación.

## Entradas

| Parte del banco | Qué compruebas |
|-----------|----------------|
| `Short answer` | las afirmaciones principales. Cada frase contiene una o dos afirmaciones. |
| `Full answer` | el mecanismo, los compromisos y los números que respaldan una afirmación |
| `Wrong answers` | los pasos incorrectos. Cada ítem cita una respuesta incorrecta y da la razón. |
| `Follow-ups` | el texto `Expected:`, solo cuando calificas un seguimiento |
| front matter `level` | la profundidad que espera el ítem |

Antes de calificar, escribe las afirmaciones principales de `Short answer` como
una lista privada. No muestres la lista.

## Las cuatro calificaciones

| Calificación | Palabra | Regla |
|-------|------|------|
| 3 | strong | Están todas las afirmaciones principales, con una razón de `Full answer`. No coincide ninguna respuesta incorrecta. Cada número sale del ítem o de sus fuentes. |
| 2 | working | Está la primera afirmación principal y la razón se sostiene. Falta una afirmación o un compromiso, o están todas pero un número no está respaldado. No coincide ninguna respuesta incorrecta. |
| 1 | partial | La respuesta nombra el área correcta, pero falta la primera afirmación principal o solo está a medias. |
| 0 | missed | La respuesta coincide con una respuesta incorrecta, o no tiene afirmación principal. |

Una respuesta incorrecta coincidente limita la calificación a 0, aunque otras
partes estén bien. Di con cuál coincidió y después da su razón del banco.

Una pista baja la calificación en uno, pero nunca por debajo de 0.

En los niveles 3 y 4, una respuesta sólida también nombra qué medir y qué
compromiso acepta. Sin eso, la mejor calificación es working.

## Coincidir por significado

Una afirmación coincide cuando el aprendiz plantea la misma idea con otras
palabras. No coincide cuando el aprendiz nombra un término pero no dice qué
hace.

Los ejemplos de abajo usan un ítem inventado sobre un índice de base de datos,
para que ningún texto del banco esté en este archivo.

| El aprendiz dice | Afirmación del ítem | ¿Coincide? |
|--------------|-------------------|-------|
| «La búsqueda lee unas pocas páginas del árbol, así que se salta el recorrido completo.» | «un índice permite que una búsqueda se salte el recorrido completo de la tabla» | sí |
| «Añade un índice.» | «un índice permite que una búsqueda se salte el recorrido completo de la tabla» | no, nombra una herramienta sin el mecanismo |
| «Un índice también hace más rápida cada escritura.» | una respuesta incorrecta del mismo significado | turno incorrecto |

## Números

Un número de 10 o más, o con punto decimal, debe salir del ítem o de sus
fuentes nombradas. Si el aprendiz da ese número y no lo encuentras, ponlo en el
cubo Unsupported number. No lo corrijas de memoria. Di qué fuente consultar.

Una estimación no es un número sin respaldo cuando el aprendiz dice que es
una estimación y muestra los pasos.

## Forma del comentario

Usa este orden. Mantenlo en menos de ocho líneas.

1. La palabra de nivel.
2. Contenido correcto: una o dos citas del aprendiz.
3. Faltante: cada afirmación que falta, en palabras llanas.
4. Turno incorrecto: la respuesta incorrecta coincidente y su razón, si la hay.
5. El `Short answer` del banco.
6. Oferta de mostrar el `Full answer`.

### Bien

```text
Partial.
Got it: "the lookup reads a few pages of the tree".
Missing: what each extra index costs on a write.
Short answer: <the Short answer text>
Do you want the full answer, or the first follow-up?
```

### Mal

```text
2/3. Rubric: claim 1 yes, claim 2 no.
The full answer is: <the whole Full answer>
Next: <follow-up> Expected: <expected text>
```

La versión mala muestra un número, nombra la rúbrica, pega la respuesta completa
y filtra la siguiente respuesta esperada.

## Seguimientos

Califica cada seguimiento por separado, contra su texto `Expected:`, con las
mismas cuatro calificaciones. Una respuesta que da otra causa, que el
`Full answer` del ítem respalda, es como máximo partial. Di que el punto es
válido y después pide la causa que el seguimiento busca. Registra cada
seguimiento como su propia fila Attempts, con el id del ítem y `#f<N>`, donde N
es su posición en la lista.
