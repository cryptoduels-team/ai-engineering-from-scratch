# Contrato de redacción de manuales

Un manual explica un tema en una versión exacta, desde su propósito hasta cada petición y cada respuesta. Una lección enseña un concepto y sigue adelante. Un manual se queda con un sistema hasta que quien lee puede predecir qué hará ante un caso que el manual nunca mostró.

Un manual 101 ocupa de 60 a 100 páginas: 6 a 8 partes, unas 25 secciones, 30 a 40 figuras. Cada registro que muestra salió de una ejecución. Cada afirmación que hace se rastrea hasta una fuente jerarquizada. Una afirmación que no puede rastrearse se elimina.

Las herramientas imponen la mayor parte de este contrato. `node scripts/audit_manuals.js` debe informar `TOTAL 0` antes de fusionar un manual.

## Qué es un manual

- **Un tema, una versión, una fecha.** La portada fija la versión, el commit de la fuente, la fecha de publicación y la fecha en que los hechos se verificaron por última vez.
- **Construido a partir de ejecuciones reales.** Un kit de captura maneja el tema sin conexión y escribe lo que observa. Los listados y las figuras se cortan de esos archivos, nunca se escriben de memoria.
- **Rastreado hasta fuentes jerarquizadas.** El manual enumera sus fuentes en orden de autoridad. Cada sección termina con los archivos con los que se escribió.
- **Complemento de las lecciones.** Un manual enlaza a lecciones de fase para profundizar. Nunca las copia.
- **Original.** Nunca nombres ni cites otra guía, curso o libro como fuente. Cita especificaciones, código fuente, papers y la documentación del propio tema.

## Archivos

```text
manuals/<id>/
  manual.json                 metadata, pin, palette, part and section order
  README.md                   required before status "ready"
  front.md                    "How to read this manual"
  sections/<n>-<m>-<slug>.md  one file per section
  sections/r-<n>-<slug>.md    reference sections
  figures/<figure-id>.svg     the static figures every edition uses
  figures/src/<figure-id>.js  optional figure kit source for each figure
  capture/                    the capture kit and its output in capture/out/
  research/brief.md           the fact brief the sections were written from
  research/sources/           vendored primary sources that the research checks against, with their license
```

El `<id>` es minúsculo y separado por guiones, como `a2a-101`. Coincide con el nombre del directorio.

## manual.json

| Campo | Significado |
|---|---|
| `id`, `title`, `subtitle`, `summary` | identidad y la presentación de un párrafo |
| `audience` | quién es quien lee y qué sabe ya |
| `edition` | `YYYY.MM` de esta edición |
| `status` | `draft` compila la página y no la lista. `ready` lista la página y añade el PDF a cada release |
| `pin` | `subject`, `version`, URL de `source`, `commit`, `date` de publicación, fecha `verified` |
| `outcomes` | al menos tres cosas que quien lee puede hacer después del manual |
| `palette` | la tabla de colores: cada `hue` y el único `meaning` que tiene en este manual |
| `sources` | la lista de fuentes jerarquizada: `name`, `path`, `usedFor` |
| `quoteSources` | mapa de una clave de fuente como `spec` a un archivo incluido; `null` declara una clave sin archivo incluido. Cada marcador de fuente debe usar una clave declarada |
| `capture` | arreglos argv de `run` y `check`, ejecutados desde el directorio del manual, y un `timeoutSeconds` opcional para la comprobación (300 por defecto) |
| `front` | el archivo de apertura |
| `plate` | la figura de portada: `figure`, `title`, `caption` |
| `parts` | partes ordenadas: `number`, `title`, `thesis`, `summary`, `accent`, `sections` |
| `reference` | la parte de referencia: `title`, `thesis`, `accent`, `sections` |
| `related` | rutas del repositorio de lecciones que profundizan |

[manual.schema.json](manual.schema.json) es la forma legible por máquina, y la compilación valida cada manifiesto contra ella. Los ids de sección son `<part>.<n>` en orden, como `3.2`, y los ids de referencia son `R.<n>`.

## La forma de un manual

**Apertura.** Un documento, `front.md`, titulado "Cómo leer este manual". Trata, en orden: para quién es el manual y qué puede hacer quien lo lee después, cómo se hizo (la tabla de fuentes jerarquizadas), el kit de captura, las convenciones, una primera ejecución que se puede hacer sin conexión, cómo se ordenan las partes (un bloque `parts`), el color en las figuras (un bloque `palette`), y la figura 0.1, que enseña la gramática de flechas y colores que usa este manual. Un manual centrado en el usuario puede empezar con un inicio rápido y mover cómo se hizo, el kit de captura y las convenciones a una sección de referencia titulada "Cómo se hizo este manual" a la que enlaza la apertura. SGLang 101 usa esta forma.

**Parte 1, el tema en una página.** Dos secciones, para leer una vez y por completo:

1. qué estandariza el tema y qué deja a cada implementación;
2. un intercambio completo de una captura, desde la primera petición hasta la última respuesta.

**Partes centrales.** Una parte por cada capa del tema, como su documento de descubrimiento, su modelo de datos, sus operaciones, sus bindings y sus reglas de seguridad y extensión. Cada título de sección nombra una cosa que quien lee puede encontrar en la especificación: un objeto, una operación, un binding, una cabecera, un error o una extensión. No escribas una sección sobre una idea general, como máquinas de estados o amenazas. Pon la idea en la sección sobre el objeto o la operación que la tiene.

**Última parte, implementación.** Construye un cliente y un servidor con el tema. Luego muestra cómo probar ambos con las herramientas oficiales de conformidad, y cómo migrar desde la versión anterior.

**Referencia.** Tablas de API o de métodos, objetos y campos, estados, errores, un glosario, las fuentes y el índice de figuras (un bloque `figure-index`).

## La forma de una sección

1. `# Título`. Nombra la parte del tema que explica la sección, con el nombre que usa la especificación, como "CancelTask and terminal states".
2. `> Tesis`. Una sola oración de como máximo 30 palabras: la afirmación que demuestra la sección.
3. Un párrafo de apertura que parte de una situación concreta y luego dice "Al terminar esta sección puedes ...". La oración de resultado debe estar en los dos primeros párrafos.
4. El cuerpo: subsecciones `##`, párrafos de definición que empiezan con `**Término:**`, figuras, listados y tablas.
5. Exactamente un bloque `takeaways`. Dice qué hacer con la sección, como acciones.
6. Un párrafo final `Sources: ...` que nombra cada archivo con el que se escribió la sección. La auditoría lo lee. La vista de lectura no lo muestra.

Las secciones de referencia y la apertura necesitan una tesis y una línea de fuentes, pero no oración de resultado ni takeaways.

## El subconjunto de Markdown

El renderizador acepta un subconjunto pequeño para que todas las ediciones se vean igual.

| Construcción | Sintaxis |
|---|---|
| título | `# Título`, solo en la primera línea |
| tesis | `> una oración`, directamente bajo el título |
| encabezados | `##` y `###`, con un `{#ancla}` opcional |
| párrafos, listas | párrafos simples, listas con `-` o `1.`, un solo nivel |
| tablas | tablas de barras con una fila de cabecera |
| énfasis | `**negrita**`, `*cursiva*`, código en línea |
| cita | `{{spec §4.1}}` queda en la fuente para la verificación y no se muestra |
| referencia cruzada | `[el efecto](#s-5-3)` o `[figura](#fig-5-3)`; la impresión añade el número de página |
| enlace al repositorio | `[la lección](phases/13-tools-and-protocols/19-a2a-protocol)` |
| código | bloques cercados con etiqueta de lenguaje |

El HTML en bruto, las líneas horizontales, las listas anidadas, los encabezados por debajo de `###` y las citas que no son la tesis hacen fallar la compilación. Las anclas de sección son `s-<id>` con los puntos como guiones, como `s-1-4` y `s-r-2`.

## Bloques cercados

Una figura:

````text
```figure
id: fig-4-1
kind: state
title: the task lifecycle
claim: A task ends in one of four terminal states and never leaves one.
caption: Read left to right. Dashed borders are interrupted states. From capture/out/task-states.txt.
```
````

Un listado, cortado de un archivo de captura. Las líneas deben aparecer en la fuente literalmente. Marca un corte con `…` en su propia línea o dentro de una línea, y di qué se cortó en la nota:

````text
```listing
title: the task after the second message
source: capture/out/07-book-turn-2.http
lang: json
note: The history array is cut after the first message.
---
{
  "id": "task-0003",
  …
}
```
````

Una regla de una fuente, planteada con nuestras propias palabras. La clave `source` debe estar declarada en `quoteSources`:

````text
```rule
label: the core rule
source: spec §3.1
---
The server must reply with a task.
```
````

Takeaways, dos o más acciones:

````text
```takeaways
- Read the card before you send a message.
- Treat every remote agent as opaque.
```
````

Los bloques generados no llevan cuerpo: `parts`, `palette`, `figure-index` y `contents`.

Un bloque de código o un listado se resalta al compilar. El `lang` de un listado y la etiqueta de un bloque de código siguen la convención de [CONTRIBUTING.md](../CONTRIBUTING.md#code-blocks): `bash` para comandos, `console` para una sesión con prompts `$ `, `text` para salida y registros, y `ansi` para registros con color. Un listado `text` o `ansi` no recibe botón de copiar. Un bloque `console` copia solo sus comandos.

## Figuras

### Diez tipos

| Tipo | Úsalo para |
|---|---|
| `sequence` | partes sobre líneas de vida, el tiempo hacia abajo, intercambios numerados |
| `structure` | la anatomía de un registro, objeto o esquema |
| `flow` | etapas por las que pasan los datos, con quién escribe y quién lee |
| `comparison` | dos respuestas a una misma pregunta, lado a lado |
| `timeline` | pistas sobre un eje numerado, como la secuencia de commits o el tiempo |
| `tree` | propiedad, contención o delegación |
| `state` | una máquina de estados con sus transiciones |
| `decision` | dónde falla algo y qué significa cada resultado |
| `layers` | una pila de capas con las partes que tiene cada una |
| `chart` | ejecuciones medidas sobre ejes: barridos, distribuciones y la dispersión entre ejecuciones repetidas |

Las plantillas en [_shared/templates](_shared/templates) muestran uno de cada tipo, dibujado con el kit de figuras. Un `chart` usa [_shared/chart.js](_shared/chart.js) sobre el kit de figuras y lee sus números de un archivo de resumen que escribe el kit de captura, así la figura y los datos no pueden separarse.

### Color

Cada manual tiene una tabla de colores en `manual.json`, y un tono significa lo mismo en todas las figuras de ese manual. Cuatro significados se mantienen fijos en todos los manuales:

| Tono | Significado fijo |
|---|---|
| `rose` | fallo: errores, caídas, abortos, trabajo perdido |
| `grey` | fuera del tema: el host, el operador, fuera de alcance |
| `amber` | ciclo de vida: tareas, fases, máquinas de estados |
| `teal` | estado durable: almacenamiento y registros confirmados |

Asigna los otros seis tonos (`blue`, `violet`, `green`, `plum`, `olive`, `indigo`) por manual.

### Flechas

Todos los manuales dibujan los intercambios con los mismos ocho estilos. La figura 0.1 de cada manual enseña los que usa.

| Estilo | Significa |
|---|---|
| tinta sólida | una llamada o petición |
| tinta discontinua | una respuesta |
| teal sólido | una escritura durable |
| ámbar discontinuo | un cambio de estado |
| plum sólido | una llamada a modelo o cómputo |
| oliva discontinuo | un efecto fuera del sistema |
| indigo punteado | un flujo o un evento |
| rosa discontinuo | un fallo |

### Qué debe mostrar una figura

- El sistema real con nombres reales: ids, nombres de campo, nombres de método y números de secuencia reales de una captura. Nunca cajas genéricas como "Component A", tarjetas de métricas ni barras de progreso.
- Una sola afirmación. La leyenda empieza con esa afirmación en negrita, una oración de como máximo 28 palabras, luego dice cómo leer la figura y luego nombra su fuente.
- Nunca un antes y después contra una compilación anterior. Compara dos comportamientos del tema.

### Legibilidad

- El texto mide al menos 11 unidades con el ancho de 640 unidades, que son 11 píxeles en pantalla y unos 8 puntos en impresión.
- Sin puntos suspensivos en las etiquetas, sin texto sobre texto, sin texto sobre un relleno tramado y sin líneas que crucen texto.
- Una etiqueta que no cabe va fuera con una línea guía o dentro de una clave numerada. Nunca la reduzcas.
- Las etiquetas de flecha se apoyan en un parche pequeño del color del panel, marcado `class="m-knock"`, para que una línea detrás quede oculta. El linter acepta solo ese parche, o una caja opaca dibujada después de la línea, como máscara. Un parche nunca cuenta como la caja en la que debe caber una etiqueta.
- La auditoría mide cada etiqueta y falla ante cualquiera de estos casos.

### Reglas técnicas

- `viewBox="0 0 640 H"` con H como máximo 760, `role="img"` y `aria-labelledby="<id>-title <id>-desc"` en la raíz.
- Un `<title>` y un `<desc>` de al menos 40 caracteres como hijos directos.
- Cada `id` empieza con el id de la figura, porque todas las figuras comparten una página.
- Colores solo como `var(--m-<token>, #hex)`, donde el hex es el valor claro del token en [_shared/tokens.css](_shared/tokens.css).
- Solo se permiten los elementos y atributos que emite el kit de figuras. Sin `style`, sin scripts, sin manejadores de eventos, sin enlaces, sin imágenes. Como máximo 40 KB.
- Transformaciones solo como `translate()` en `<g>`. Un `<text>` por línea.

### El kit de figuras

[_shared/figkit.js](_shared/figkit.js) dibuja figuras a partir de scripts cortos con la gramática anterior incorporada. Mide cada etiqueta con las mismas métricas que la auditoría y falla cuando una etiqueta no cabe en su caja.

```javascript
const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-1-2', {
  height: 220,
  title: 'One delegated request',
  desc: 'A client agent sends one message to a remote agent, which answers with a task that the client follows to completion.',
}, f => {
  const client = f.box({ x: 20, y: 30, w: 180, h: 44, hue: 'violet', title: 'client agent', sub: 'planner' });
  const remote = f.box({ x: 440, y: 30, w: 180, h: 44, hue: 'blue', title: 'remote agent', sub: 'travel-agent' });
  f.arrow(client.right(), [remote.x - 1, client.cy], { style: 'call', label: 'SendMessage', note: 'one JSON-RPC request' });
});
```

Guárdalo como `figures/src/fig-1-2.js` y ejecuta `node manuals/_shared/figkit.js build manuals/<id>`. La auditoría falla cuando un SVG confirmado difiere de su fuente. Una figura sin archivo de origen se comprueba como SVG escrito a mano.

### Formas de objeto y marcas de proyecto

Dos módulos compartidos dibujan objetos que dicen qué son. [_shared/forms.js](_shared/forms.js) contiene las formas, y [_shared/marks.js](_shared/marks.js) las marcas de proyecto. Úsalos en la lámina de portada y en las figuras de arquitectura. Nunca los uses en un gráfico, una línea de tiempo ni una figura de decisión.

- Una forma debe decir qué es el objeto, como un terminal, una pasarela con puertos, una torre de servidor o un cilindro de base de datos.
- Una superficie muestra contención. Una loseta de piso es un grupo como un namespace, y una losa de plataforma es un host. Un marco abierto es un pod, y una carcasa con paredes es un sandbox.
- Una pila en capas es una carga de trabajo con sus capas de estado. Su variante discontinua es una carga de trabajo detenida o suspendida.
- Cada forma recibe la figura, la vista isométrica, una posición, un tono y una marca opcional. Devuelve puntos de anclaje para flechas y etiquetas.
- Cada forma tiene una variante plana en `forms.flat`, una vista frontal de unos 28 a 44 unidades. Úsala en figuras de secuencia, flujo, estructura y capas, donde la profundidad competiría con los datos.

Una marca es el logotipo de un proyecto real. El método `mark` del kit de figuras la dibuja como una sola ruta en un solo color de la paleta.

- Una marca proviene solo del arte oficial del proyecto. Nunca dibujes una marca de memoria.
- `marks.js` registra la fuente y la nota de licencia o marca de cada marca. Añade ambas cuando añadas una marca.
- Cada marca devuelve su ruta sobre una cara isométrica, sobre un piso o plana.
- Omite la marca cuando no se lee al tamaño que tienes. Una etiqueta sola es correcta.
- La página de fuentes del manual dice que las marcas pertenecen a sus dueños.

```javascript
const forms = require('../../../_shared/forms.js');

const view = forms.isoView(f, { ox: 250, oy: 160, angle: 'true' });
const router = forms.gateway(f, view, [-28, -28, 0], 'indigo', { mark: 'envoy' });
f.leader([120, 40], router.top);
forms.flat.tower(f, 420, 16, 'blue', { mark: 'substrate' });
```

Mantén los dos módulos fuera de `figures/src`, porque la compilación trata cada archivo de ahí como una figura.

## Listados y el kit de captura

- Un bloque JSON, HTTP, SSE o JSONL debe ser un `listing` con un `source`. La auditoría falla ante un cercado `json` que no es un listado.
- El kit de captura vive en `capture/`. Corre sin conexión, no necesita red ni claves y sigue la lista de dependencias permitidas del repositorio.
- Una excepción: un manual sobre una biblioteca puede instalar esa biblioteca y sus paquetes acompañantes fijados en el entorno propio del kit, enumerados con versiones exactas en `capture/requirements.txt`. Sus scripts de laboratorio y demos también pueden usarlos. Todo lo demás sigue la lista permitida, y el `check` del kit imprime `skipped` con el motivo cuando los paquetes no están instalados.
- Un tema que es un binario propietario o un servicio alojado no puede correr sin conexión en CI. Su kit graba en la máquina del autor con los binarios fijados instalados. Su `check` compara las salidas guardadas después de enmascarar, y cuando el tema no está instalado imprime `skipped` con el motivo y sale con 0. La apertura nombra las capturas grabadas de esa forma y la máquina donde se grabaron.
- `capture.run` escribe en `capture/out/`. `capture.check` escribe en un directorio temporal y compara con `capture/out/` después de enmascarar valores que cambian en cada ejecución, como marcas de tiempo e ids generados. La auditoría ejecuta `capture.check` y falla ante cualquier deriva.
- Un listado nombra su archivo de origen en el campo `source:`, para que la compilación y la auditoría puedan comprobar el extracto. La vista de lectura muestra el título y el lenguaje, no la ruta del archivo.

## Fuentes y citas

- `sources` en `manual.json` está ordenada por autoridad. Cuando dos fuentes discrepan, gana la de más arriba y el texto lo dice.
- Incluye una fuente en `research/sources/` solo cuando su licencia lo permite, y guarda su archivo de licencia al lado.
- Los manuales presentan nuestra propia investigación, así que escribimos cada afirmación con nuestras palabras. No cites prosa de una especificación, documentación, un issue, una publicación o un comentario de código. Conserva la fuerza de un MUST, SHOULD o MAY con "debe", "debería" o "puede".
- Las comillas son solo para cadenas literales: líneas de registro, mensajes de error, salida de CLI, valores de campo y títulos de informes. Pon la salida literal en tipografía de código cuando puedas.
- Nombra a otro equipo solo donde muestres su investigación o sus resultados, una vez, en prosa simple, como "SemiAnalysis midió ...".
- Cada marcador de fuente como `{{spec §4.1}}` y cada bloque `rule` debe usar una clave declarada en `quoteSources`. La compilación falla ante una clave `rule` no declarada o un archivo ausente, y la auditoría marca una clave de marcador no declarada.
- La auditoría marca la prosa citada de 24 o más caracteres junto a un marcador de fuente, y un bloque `rule` que empieza con una comilla.
- Las citas, las líneas `Sources:` y las rutas de origen de los listados viven en el Markdown para la verificación. Nunca se muestran en una sección. Quien lee no ve rutas de archivo, nombres de archivo de captura, commits ni fichas de cita en la prosa.
- La evidencia se enlaza, nunca se imprime. Un listado con un `source:` recibe un enlace "Full log" a ese archivo en GitHub. Un párrafo que empieza con **We measured** recibe un enlace "Raw runs": el archivo de resumen de la máquina que nombra el párrafo o su encabezado, o la carpeta de captura, cuando la línea `Sources:` de la sección la enumera. Cuando esa línea enumera varios archivos bajo `capture/lab/summary`, el enlace va al que cita una figura bajo el mismo encabezado, o a la carpeta de resúmenes. Una sección sin ruta de evidencia en su línea `Sources:` no recibe enlace. Un bloque ` ```lab-runs``` ` muestra una fila por cada barrido en `capture/gpu/summary/`. La compilación falla cuando una ruta enlazada no existe.
- La leyenda de una figura puede terminar con una oración que empieza con "From" y nombra sus fuentes. La vista de lectura descarta esa oración.
- La página de referencia de fuentes es el único lugar donde quien lee ve de dónde vienen los hechos. Escríbela para personas: los tipos de fuente, como el código y la documentación, nuestras ejecuciones medidas, issues y pull requests, y los informes externos por título y fecha. No enumeres rutas de archivo del repositorio ahí.

## Prosa

Escribe para una sola persona, en segunda persona, sobre el mecanismo. Parte de una situación que quien lee ha vivido. Mantén los párrafos cortos. Define un término una vez, úsalo igual en todas partes y añádelo al glosario.

La auditoría impone estos límites del inglés técnico simplificado:

- como máximo 25 palabras por oración, 30 en una tesis, 28 en la afirmación de una figura;
- sin puntos y coma, sin contracciones, sin rayas em ni en;
- sin "may" como verbo: di "can", o enuncia la condición;
- como máximo 20 palabras en cada takeaway, que es una instrucción, y como máximo seis oraciones en un párrafo;
- sin palabras figuradas ni jerga: escribe "the HTTP request" o "the stream", nunca "the wire";
- sin sustantivos técnicos usados como verbo, como "gate", "ship" o "surface";
- sin vocabulario artificial de IA, como "robust", "seamless", "crucial" o "leverage";
- sin intensificadores de relleno ni construcciones "no X sino Y".

La lista de palabras es `LEXICON` en `scripts/audit_manuals.js`. Cada entrada nombra la palabra simple que debe usarse en su lugar.

El código, las cadenas literales y los marcadores de fuente quedan exentos.

## Compilar y comprobar

```bash
node --test site/test_manuals.js
node site/build-manuals.js
node scripts/audit_manuals.js --manual <id>
node site/build-manuals.js --print dist/manuals
npx --yes pagedjs-cli@0.4.3 dist/manuals/<id>/print.html -o dist/manuals/aiefs-manual-<id>.pdf
```

`site/build-manuals.js` escribe `site/manual-<id>.html`, el índice `site/manuals.html` y `site/manuals-data.js`. Los tres se generan al desplegar y nunca se confirman. El índice lista solo los manuales `ready`. Añade `--drafts` para listar también los borradores cuando previsualices en local. El PDF se compila en CI y se adjunta a cada release como `aiefs-manual-<id>.pdf`. Para adjuntar los PDF a un release existente otra vez, inicia a mano el flujo de trabajo Manuals e indica el tag del release.

## Estado y commits

- Un manual `draft` compila en `/manual-<id>.html` con `noindex` y no se lista.
- Un manual `ready` se lista en la página de manuales, necesita un `README.md` y añade un PDF a cada release.
- Dimensiona los commits por criterio. Una sección con sus figuras y las capturas que añade es una buena unidad: `feat(manual/<id>): <section slug>`. Un arreglo pequeño entre secciones puede ser un solo commit.
