# Investigación, fuentes y registro de conflictos

Un manual no hace ninguna afirmación que no puedas remontar a una fuente jerarquizada. Haz la investigación antes de escribir la primera sección y guárdala en archivos junto al manual.

## 1. Fija el tema

Elige una versión publicada. Regístrala en `pin`:

| Clave | Ejemplo |
|---|---|
| `subject` | `A2A protocol` |
| `version` | `1.0.1` |
| `source` | la URL del repositorio, que empieza por `https://` |
| `commit` | el commit de la etiqueta, al menos 7 caracteres |
| `date` | la fecha de publicación, `YYYY-MM-DD` |
| `verified` | la fecha en que comprobaste por última vez los hechos, `YYYY-MM-DD` |

Lee también la rama principal, en un commit registrado. Cítala solo para reglas que la etiqueta no tiene. Dale su propia clave de cita, como `spec-main`. Marca cada una de esas reglas como no publicada.

## 2. Jerarquiza las fuentes

Lista las fuentes en orden de autoridad. Un orden común para un protocolo:

| Rango | Fuente | Qué toma de ella el manual |
|---|---|---|
| 1 | el esquema o proto en la etiqueta | cada objeto, campo, valor de enum y método |
| 2 | la especificación en la etiqueta | cada regla de comportamiento, citada palabra por palabra |
| 3 | las páginas de documentación del propio proyecto | el encuadre del proyecto, marcado donde una página esté desactualizada |
| 4 | el SDK de referencia en una etiqueta | lo que hace una implementación real donde la especificación calla |
| 5 | el kit de captura | cada petición, respuesta y evento que muestra el manual |

Cuando dos fuentes no coinciden, gana la de mayor rango y el texto lo dice. Pon la misma tabla en el front matter, con una columna «Cited as».

## 3. Incluye las fuentes citables

- Copia una fuente en `research/sources/` solo cuando su licencia lo permita.
- Cópiala sin cambios y guarda su archivo de licencia al lado.
- Añade un `README.md` en `research/sources/` que nombre cada archivo, su ruta corriente arriba y el commit.
- Cuando unas varias páginas en un solo archivo, pon un comentario antes de cada página que nombre su ruta.
- Actualiza los archivos incluidos solo junto con `pin`.

## 4. Escribe el resumen de hechos

Lee entera cada fuente incluida. Escribe cada hecho que vayas a usar como una línea en un resumen bajo `research/`. Termina la línea con una referencia, como `[spec §3.1.5, L285]`. Un resumen por fuente funciona bien, como `research/brief-spec.md` y `research/brief-docs.md`. Las secciones citan después la fuente, y el resumen dice al revisor dónde mirar.

## 5. Cita y referencia

- Cita las reglas palabra por palabra, entre comillas dobles rectas o tipográficas, seguidas de una referencia: `"..." {{spec §3.1.5}}`.
- Declara cada clave de cita en `quoteSources`. Una clave se asigna a un archivo incluido, o a `null`.
- Una clave `null` marca una fuente que no puedes incluir, como un SDK. Parafraséala y cita una ruta de archivo. Nunca la cites literalmente.
- Cita otros SDK con sus propias claves y una etiqueta, como `{{sdk-go a2asrv/agentexec.go at v2.6.0}}`.
- Nunca nombres ni cites otra guía, curso o libro. Cita especificaciones, código fuente, papers y la documentación del propio tema.

## 6. Lleva un registro de conflictos

Una especificación a menudo no coincide consigo misma, con su esquema, con su documentación o con su SDK de referencia. Registra cada desacuerdo una vez, con un id, y apunta a él desde cada sección que afecta.

Dale a cada conflicto un id en el orden en que lo encuentras: `D1`, `D2` y así. Pon el registro en la sección de referencia de fuentes, como una tabla:

| ID | Las fuentes dicen | El manual sigue | Se discute en | Corriente arriba |
|---|---|---|---|---|
| D1 | **Subscribe verb.** Proto `GET`. §5.3 y §11.3.2 `POST`. | El proto. Acepta ambos. | enlaces a cada sección | el estado del issue o pull request corriente arriba |

En la columna «Las fuentes dicen», empieza con un tema en negrita de dos a cuatro palabras. Después expón cada lado con su número de sección. En «El manual sigue», nombra el lado que usa el manual. Es la fuente de mayor rango, salvo que indiques un motivo.

En una sección, muestra el conflicto completo:

1. Cita la primera fuente con su referencia.
2. Cita la fuente que no coincide, con su referencia.
3. Di cuál sigue el manual y por qué.
4. Dile al lector qué hacer, como «acepta ambos» o «llama a GetTask después de un cancel que da error».
5. Enlaza la entrada del registro, como `[conflict D1](#s-ref-sources)`.

Antes de cada edición, comprueba otra vez cada conflicto abierto corriente arriba. Registra en la última columna si está abierto, corregido en parte, corregido en la rama principal pero no publicado, o publicado. Dale a las discrepancias encontradas después su propia serie, como `N1`, `N2`, para que los ids antiguos no cambien.

## 7. Compara implementaciones

Donde la especificación calla, lee cada SDK oficial en una etiqueta y compara cómo se comportan. Pon el resultado en una tabla con una fila por SDK y una columna por enlace o caso. Cita cada celda con la clave del SDK y el archivo. Cuando el kit de captura toma una decisión distinta de la del SDK de referencia, lista esa decisión en el README del kit.

Dentro del repositorio AI Engineering from Scratch, ver `manuals/a2a-101/research/` para los resúmenes y `manuals/a2a-101/sections/r-6-sources.md` para un registro de 40 conflictos.
