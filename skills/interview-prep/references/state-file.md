# El archivo de estado

`INTERVIEW-LEARNING.md` está en la carpeta actual. La skill `interview-prep` es su
dueña. Ninguna otra skill escribe en él, y esta skill no escribe en ningún otro
archivo de estado.

## Reglas

1. Solo apéndice. Añade filas al final de una tabla. No edites, muevas ni
   borres una fila.
2. Para cambiar un hecho, añade una fila nueva y pon el id de la fila antigua en
   su celda `Supersedes`. El valor actual es la fila más reciente que ninguna
   fila posterior sustituye.
3. Da a cada fila un id: `P-` para Profile, `A-` para Attempts y `G-` para Gaps,
   seguido de un número de cuatro dígitos que sube en su tabla.
4. Escribe las fechas como `YYYY-MM-DD`.
5. Escribe las palabras del aprendiz solo en las celdas `Note`, y mantén cada
   nota en una línea.
6. Si el aprendiz pide empezar de nuevo, renombra el archivo a
   `INTERVIEW-LEARNING-<YYYY-MM-DD>.md` después de que confirme. Si ese nombre
   existe, usa `INTERVIEW-LEARNING-<YYYY-MM-DD>-2.md`, luego `-3`, y así
   sucesivamente. Nunca sobrescribas un archivo histórico. Después ejecuta Setup.

## Plantilla

```markdown
# Interview Practice
<!-- Managed by the interview-prep skill. Append only: add rows, never edit them.
     Repo: https://github.com/rohitg00/ai-engineering-from-scratch -->

## Profile
| Id | Date | Role | Level | Session | Supersedes | Note |
|----|------|------|-------|---------|------------|------|

## Attempts
| Id | Date | Item | Mode | Level | Grade | Hints | Gaps | Supersedes | Note |
|----|------|------|------|-------|-------|-------|------|------------|------|

## Gaps
| Id | Date | Item | Gap | Targets | Status | Due | Supersedes |
|----|------|------|-----|---------|--------|-----|------------|
```

## Columnas

| Columna | Valor |
|--------|-------|
| Role | un id de rol de `interviews/roles.yaml` |
| Level | de 1 a 4 |
| Session | el número de ítems, o los minutos, de una sesión |
| Item | `<card-id>/<id>`, `scenarios/<id>`, o cualquiera de las dos formas con `#f<N>` para un seguimiento |
| Mode | `question`, `scenario`, `loop:<role-id>` o `review` |
| Grade | `missed`, `partial`, `working` o `strong` |
| Hints | el número de pistas que pidió el aprendiz |
| Gaps | los ids `G-` que este intento abrió o cerró, o `none` |
| Gap | un nombre corto de la afirmación faltante, en palabras llanas |
| Targets | de uno a tres destinos del repositorio del ítem, separados por coma |
| Status | `open` o `closed` |
| Due | la fecha en que preguntar otra vez por la laguna |

## Ejemplo

```markdown
| A-0007 | 2026-11-03 | inference-serving/<id> | question | 2 | partial | 0 | G-0004 | | named the cache, not the order |
| G-0004 | 2026-11-03 | inference-serving/<id> | why order decides reuse | phases/17-infrastructure-and-production/06-sglang-radixattention | open | 2026-11-04 | |
| G-0005 | 2026-11-04 | inference-serving/<id> | why order decides reuse | phases/17-infrastructure-and-production/06-sglang-radixattention | closed | | G-0004 |
```

La fila `G-0005` cierra la laguna. La fila `G-0004` queda en el archivo como
historial.

## Leer el estado actual

1. En cada tabla, descarta cada fila cuyo id aparezca en una celda `Supersedes`
   posterior.
2. Las lagunas abiertas son las filas Gaps que quedan con `open`.
3. Una laguna está vencida cuando su fecha `Due` es hoy o anterior.
4. La última calificación de un ítem es la fila Attempts más reciente de ese ítem.
