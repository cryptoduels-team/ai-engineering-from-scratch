---
name: write-manual
version: 1.1.0
description: >
  Escribe un manual técnico largo que explica un tema en una versión fijada, desde su
  propósito hasta cada petición y respuesta. Cada listado sale de una captura sin
  conexión, cada afirmación se remonta a una fuente jerarquizada, y una auditoría debe
  informar TOTAL 0.
  Úsalo para "write a manual", "write a 101 manual for <subject>", "manual.json",
  "add a manual section", "build a capture kit", "audit the manual" o "pin a spec
  version and document it".
tags: [manuals, documentation, specifications, technical-writing, audit]
---

# Escribe un manual

Un manual explica un tema, como un protocolo, un formato de archivo o un entorno de ejecución, en una versión exacta. Una lección enseña un concepto y sigue adelante. Un manual se queda con un sistema hasta que el lector puede predecir qué hace en un caso que el manual nunca mostró.

Esta habilidad da el método completo. Cubre la investigación, las fuentes jerarquizadas y un registro de conflictos entre fuentes. Cubre también un kit de captura sin conexión, una forma fija de sección, límites de prosa y una auditoría que debe informar `TOTAL 0`. Funciona en cualquier repositorio. Dentro del repositorio AI Engineering from Scratch, el utillaje ya existe, y `manuals/a2a-101/` es el ejemplo resuelto.

## Cuándo usarla

- El lector debe predecir el comportamiento de un sistema, en una versión, en casos que no mostraste.
- El tema tiene una especificación, un esquema o un árbol de código que puedes fijar a un commit.
- Puedes ejecutar el tema, o un sustituto fiel, sin conexión y registrar sus peticiones y respuestas.
- El resultado tiene de 60 a 100 páginas con figuras, y otras personas lo van a mantener.

## Cuándo no usarla

- Enseñas un concepto general, como atención o recuperación. Escribe una lección en su lugar.
- El tema no tiene versión que fijar, o cambia cada semana.
- No puedes ejecutar el tema ni registrar su salida. Un manual sin capturas es un ensayo.
- Quieres un cómo hacer corto. Un manual de menos de unas 15 secciones no necesita esta forma.

## Tamaño de un manual 101

| Elemento | Objetivo |
|---|---|
| páginas | 60 a 100 |
| partes | 6 a 8, más una parte de referencia |
| secciones | unas 25 |
| figuras | 30 a 40 |
| resultados en `manual.json` | al menos 3 |
| conclusiones por sección | exactamente 1 bloque, con al menos 2 elementos |

El ejemplo resuelto tiene 7 partes, 28 secciones, 7 secciones de referencia y 31 figuras.

## Método

1. **Fija el tema.** Registra la versión, la URL de origen, el commit, la fecha de publicación y la fecha de verificación.
2. **Jerarquiza las fuentes.** Lístalas en orden de autoridad: esquema o proto, especificación, documentación del proyecto, SDK de referencia, kit de captura.
3. **Incluye lo que la licencia permita.** Copia cada fuente citable sin cambios en `research/sources/`, con su archivo de licencia al lado.
4. **Escribe el resumen de hechos.** Indexa cada regla que vayas a usar por sección y número de línea, en `research/`. Ver [references/research-and-sources.md](references/research-and-sources.md).
5. **Abre el registro de conflictos.** Dale un id (`D1`, `D2`, ...) a cada desacuerdo entre dos fuentes según lo encuentres.
6. **Construye el kit de captura.** Ejecuta el tema sin conexión y escribe archivos deterministas en `capture/out/`. Ver [references/capture-kit.md](references/capture-kit.md).
7. **Planifica el contenido desde la especificación.** Nombra cada sección con una cosa que el lector pueda encontrar en la especificación.
8. **Escribe `manual.json`.** Rellena la fijación, los resultados, la paleta, las fuentes jerarquizadas, las fuentes de cita, los comandos de captura y las partes. Ver [references/manual-json.md](references/manual-json.md).
9. **Escribe el front matter.** Titúlalo «How to read this manual» y sigue el orden de «Front matter» más abajo.
10. **Escribe una sección cada vez.** Usa la forma de sección de abajo. Corta cada listado de un archivo de captura.
11. **Dibuja cada figura a partir de una captura.** Sigue los requisitos de figura de abajo y la habilidad hermana `blueprint-figure`.
12. **Ejecuta lo que no probaste.** Convierte cada frase «we did not test» en una ejecución y escribe una parte de construcción con demostraciones. Ver «Valida antes de la primera revisión».
13. **Mira cada figura como imagen renderizada.** Corrige lo que veas y vuelve a mirar. Ver «Revisa las figuras como imágenes».
14. **Construye y audita.** Corrige cada hallazgo hasta que la auditoría imprima `TOTAL 0`. Ver [references/audit.md](references/audit.md).
15. **Consigue dos auditorías independientes.** Una comprueba los números contra las grabaciones. La otra comprueba las afirmaciones sobre el código contra la fuente en la fijación.
16. **Dimensiona los commits por criterio.** Una sección con sus figuras y las capturas que añade es una buena unidad.

## Planifica el contenido desde la especificación

Construye la tabla de contenidos con los nombres que usa la especificación y después decide qué prueba cada parte.

- **Front matter.** Un documento, `front.md`, titulado «How to read this manual».
- **Parte 1, el tema en una página.** Dos secciones: qué estandariza el tema y después un intercambio completo de una captura.
- **Partes centrales.** Una parte por capa del tema, como descubrimiento, modelo de datos, operaciones, enlaces, seguridad y extensiones.
- **Última parte, implementación.** Construye un cliente y un servidor. Prueba los dos con las herramientas de conformidad oficiales. Explica la migración desde la versión anterior.
- **Parte de referencia.** Tablas de métodos, objetos, estados, errores, un glosario, las fuentes y los conflictos, y el índice de figuras.

Cada título de sección nombra un objeto, operación, enlace, encabezado, error o extensión de la especificación. «CancelTask y estados terminales» es un buen título. «Máquinas de estados» no lo es, porque ninguna especificación define un objeto con ese nombre. Pon una idea general en la sección sobre el objeto que la tiene.

## Front matter

`front.md` cubre estos temas, en este orden:

1. Para quién es el manual y qué puede hacer después.
2. Cómo se hizo, con la tabla de fuentes jerarquizadas.
3. El kit de captura.
4. Las convenciones: formas de cita, cortes de listado y acortado de ids.
5. Una primera ejecución que el lector puede hacer sin conexión.
6. Cómo se ordenan las partes, como bloque `parts` vacío.
7. Color en las figuras, como bloque `palette` vacío.
8. La figura 0.1, que enseña la gramática de flechas y colores de este manual.

## Forma de sección

Cada archivo de sección sigue este orden. Las secciones de referencia y el front matter necesitan una tesis y una línea de fuentes, pero no una frase de resultado ni conclusiones.

1. `# Título`, con el nombre que usa la especificación.
2. `> Tesis`, justo debajo del título: una frase de 30 palabras como máximo, la afirmación que la sección demuestra.
3. Un párrafo inicial que parte de una situación concreta en la que el lector haya estado.
4. La frase «When you finish this section, you can ...» dentro de los dos primeros párrafos.
5. El cuerpo: subsecciones `##`, definiciones que empiezan con `**Término:**`, figuras, listados, reglas y tablas.
6. Exactamente un bloque `takeaways`, con dos o más acciones.
7. Un último párrafo que empieza por `Sources:` y nombra cada archivo con el que se escribió la sección.

Una plantilla completa está en [references/section-template.md](references/section-template.md).

## Tipos de bloque cercado

| Cerco | Guarda | Claves obligatorias |
|---|---|---|
| `figure` | una figura, por id | `id`, `kind`, `title`, `claim`, `caption` |
| `listing` | líneas cortadas de un archivo de captura | `title`, `source`, `lang`, `note` opcional, después `---` y las líneas |
| `rule` | una cita, comprobada palabra por palabra | `label`, `source`, después `---` y la cita |
| `takeaways` | las acciones de la sección | dos o más líneas `- item` |
| `parts`, `palette`, `figure-index`, `contents` | tablas generadas | sin cuerpo |

Cualquier otro cerco necesita una etiqueta de lenguaje. Un cerco `json`, `jsonl`, `http` o `sse` debe ser un `listing` en su lugar.

## Subconjunto de Markdown

Usa solo estas construcciones, para que cada edición se dibuje igual:

- Un título `#` en la primera línea, y la cita de la tesis debajo.
- Encabezados `##` y `###`, cada uno con un `{#anchor}` opcional.
- Párrafos y listas `-` o `1.` de un nivel.
- Tablas de barras verticales con una fila de cabecera.
- Negrita, cursiva y código en línea.
- Citas `{{key ref}}`, referencias cruzadas `[text](#s-5-3)` y enlaces al repositorio.

El HTML crudo, las reglas horizontales, las listas anidadas, los encabezados `####` y otros bloques de cita hacen fallar la construcción. Los anclas de sección son `s-` más el id con puntos como guiones, como `s-1-4` o `s-r-2`.

## Listados

- Corta cada listado de un archivo en `capture/out/`. Nunca escribas una petición o una respuesta de memoria.
- Cada línea del listado debe aparecer en su archivo de origen exactamente como está escrita.
- Marca un corte con `…` en su propia línea o dentro de una línea.
- Di qué cortaste en la `note`.
- Nombra el archivo de origen en `source`, para que el lector pueda abrir el registro completo.

## Grabaciones de un sistema en vivo

Algunos temas no se pueden ejecutar sin conexión en CI, como un entorno de ejecución de clúster. Grabalos en tus propias máquinas y guarda la prueba en el repositorio.

- Pon las grabaciones crudas en `capture/lab/<experiment>/`, una carpeta por experimento, con los scripts que las hicieron.
- Calcula cada gráfico y cada número citado a partir de los archivos crudos con `capture/run.py`. Escribe un archivo de resumen por conjunto de datos en `capture/lab/summary/`.
- Guarda cada ejecución en el resumen, no solo la mediana. Un gráfico necesita las ejecuciones.
- Haz que `capture.check` reconstruya los resúmenes y los compare. Para la propia grabación, imprime una línea `skipped` con el motivo.
- Nombra la máquina y el recuento en cada párrafo medido. Empieza ese párrafo con **We measured**.
- Nunca pongas números de dos máquinas en paralelo como una sola comparación. Di que las máquinas difieren.
- Declara la ventana de un recuento. «103 de 103 durante la caída» es una afirmación distinta de un recuento de toda la ejecución.
- Quita los secretos antes de que nada lea la copia: claves, tokens, kubeconfigs, nombres de host, direcciones públicas y nombres de personas. Registra cada eliminación sin el secreto.
- Mantén pequeño cada archivo de grabación, y corta un registro largo a un archivo de extracto cuyas líneas sean exactas.

## Valida antes de la primera revisión

Un manual que pasa la auditoría puede quedarse corto de pruebas. Haz esto antes de pedir una revisión.

- Enumera cada frase que dice que no probaste algo. Ejecuta cada una que tu laboratorio pueda ejecutar y sustituye la frase por el resultado.
- Dale al manual una última parte llamada «Build». Escribe programas pequeños que el lector pueda ejecutar, registra una ejecución de cada uno y muestra la grabación.
- Construye la pieza que el tema deja al usuario. Para un entorno sin temporizador de inactividad, ese es el programa que suspende el trabajo inactivo.
- Incluye un simulacro de fallo: un script que causa cada fallo documentado e imprime el síntoma, el estado, el arreglo y el tiempo.
- Pon las afirmaciones principales del sitio del proyecto junto a tus resultados en una tabla. Di cuáles confirman tus ejecuciones.
- Cuando una segunda ejecución no coincide con la primera, guarda las dos y di que no se encontró la causa. No elijas una.
- Corrige tu propia conclusión temprana cuando una ejecución posterior o el archivo crudo la contradiga.

## Dos auditorías independientes

Pide a dos revisores que no escribieron nada del texto. Dales los archivos, no tus conclusiones.

- **Números y consistencia.** Cada número medido coincide con su grabación y es el mismo en cada sección, figura, conclusión y tabla. Cada línea de listado está en su archivo de origen. Cada párrafo medido nombra la máquina correcta.
- **Afirmaciones sobre el código.** Cada opción, valor por defecto, temporizador, límite, método, campo, estado, comando y cadena de error coincide con la fuente en la fijación. Cada hallazgo nombra un archivo de origen y una línea.
- Confirma cada hallazgo contra la prueba antes de aplicarlo. Una auditoría también puede equivocarse.
- Registra qué hallazgos aplicaste, saltaste o aplicaste en parte, con el motivo.

## Fuentes, citas y conflictos

- Jerarquiza `sources` por autoridad. Cuando dos fuentes no coinciden, gana la de mayor autoridad y el texto lo dice.
- Cita una regla palabra por palabra y después cita su clave: `"quoted text" {{spec §3.1.5}}`.
- Declara cada clave de cita en `quoteSources`. Asígnala a un archivo incluido en el repositorio, o a `null` cuando la fuente no se pueda incluir.
- Parafrasea las fuentes con clave `null`, como un SDK. Nunca las cites literalmente.
- Cuando las fuentes no coinciden, cita los dos lados en la sección, di cuál sigue el manual y enlaza la entrada del registro.
- Guarda el registro en la sección de referencia de fuentes. Dale cinco columnas: id, fuentes, elección, secciones y estado corriente arriba.
- Nunca nombres ni cites otra guía, curso o libro. Cita especificaciones, código fuente, papers y la documentación del propio tema.

## Límites de prosa

| Límite | Valor |
|---|---|
| palabras en una frase | 25 como máximo |
| palabras en una tesis | 30 como máximo, una frase |
| palabras en una afirmación de figura | 28 como máximo, una frase que termina en punto |
| palabras en una conclusión | 20 como máximo, una instrucción en imperativo |
| frases en un párrafo | 6 como máximo |

Escribe en segunda persona, sobre el mecanismo. Define un término una vez, úsalo igual en todas partes y añádelo al glosario. Las citas, el código y las referencias están exentos de los límites.

No uses punto y coma, ni contracciones, ni rayas ni semirrayas. Nunca escribas la palabra `may`. Usa «can» o enuncia la condición. Evita las palabras prohibidas de [references/prose-rules.md](references/prose-rules.md).

## Requisitos de figura

Usa la habilidad hermana `blueprint-figure` para dibujar las figuras. Cada figura de un manual debe cumplir además estas reglas:

- Usa uno de diez tipos: `sequence`, `structure`, `flow`, `comparison`, `timeline`, `tree`, `state`, `decision`, `layers`, `chart`.
- Dibuja un resultado medido como un `chart` que lee un archivo de resumen. Traza cada ejecución como un punto, añade una línea de mediana y etiqueta las líneas directamente.
- Mantén un gráfico por conjunto de datos. Una segunda sección enlaza a él.
- Muestra el sistema real: ids, nombres de campo, nombres de método y números de secuencia reales de una captura.
- Haz una afirmación de 28 palabras como máximo. El pie dice cómo se lee la figura y después nombra su archivo de captura.
- Nunca dibujes cajas genéricas como «Component A», tarjetas de métricas ni barras de progreso.
- Compara dos comportamientos del tema. Nunca compares con una versión anterior.
- Dale a cada tono un significado por manual. `rose` es fallo, `grey` es fuera del tema, `amber` es ciclo de vida, `teal` es estado duradero.
- Dibuja los intercambios con los ocho estilos de flecha de abajo. La figura 0.1 enseña los que usa el manual.
- Usa `viewBox="0 0 640 H"` con H como máximo 760, texto de al menos 11 unidades y un archivo de 40 KB como máximo.
- Pon un `<title>` y un `<desc>` de al menos 40 caracteres en la raíz, que tiene `role="img"`.
- Empieza cada `id` del SVG por el id de la figura, porque todas las figuras comparten una página.
- Escribe los colores solo como `var(--m-<token>, #hex)`, con el valor claro del token como hex.

| Estilo de flecha | Significa |
|---|---|
| tinta sólida | una llamada o petición |
| tinta discontinua | una respuesta |
| teal sólido | una escritura duradera |
| ámbar discontinuo | un cambio de estado |
| ciruela sólido | una llamada al modelo o cómputo |
| oliva discontinuo | un efecto fuera del sistema |
| índigo punteado | un flujo o un evento |
| rosa discontinuo | un fallo |

## Formas de objeto y marcas de proyecto

La placa de cubierta y las figuras de arquitectura muestran cosas, no datos. Una fila de cubos idénticos no dice nada.

- Dale a cada objeto una forma que diga qué es: una terminal para un cliente, una unidad con puertos para una pasarela, una torre para un servidor, un cilindro para una base de datos, un cubo para un almacén de objetos.
- Muestra la contención con superficies: una losa para un host, una teja de suelo para un grupo, un marco abierto para un pod, paredes para un sandbox.
- Muestra el estado que importa. Dibuja una carga detenida o suspendida como un fantasma discontinuo junto a la forma sólida en ejecución.
- Haz que el tamaño y la posición de un objeto reflejen su papel. Pon el evento principal en el centro.
- Pon la marca real del proyecto en el objeto que ejecuta ese proyecto. Toma la marca del arte oficial, nunca de memoria.
- Dibuja una marca en un solo color de la paleta, proyectada sobre la cara en la que se apoya. Déjala fuera cuando no se lea a 28 o 40 unidades.
- Registra el origen y la nota de licencia o marca de cada marca junto a sus datos de trazado.
- Di en la página de fuentes que las marcas pertenecen a sus dueños e identifica los proyectos.
- Usa formas y marcas en la cubierta y en las figuras de arquitectura. Mantén planos los gráficos, las líneas de tiempo y las figuras de decisión.

Dentro del repositorio AI Engineering from Scratch, las formas están en `manuals/_shared/forms.js`, las marcas están en `manuals/_shared/marks.js`, y el kit de figuras dibuja una marca con `mark`. `manuals/agent-substrate-101/` es el ejemplo resuelto.

## Revisa las figuras como imágenes

Una figura que pasa el lint puede seguir siendo difícil de leer. Juzga el render, no la fuente.

- Renderiza cada figura al ancho de la página y al doble, en tema claro y en tema oscuro, y mírala.
- Pregunta si un lector capta la afirmación única en cinco segundos, y si cada objeto queda claro sin su etiqueta.
- Corrige el amontonamiento, el solape, las etiquetas recortadas y las etiquetas lejos de lo que nombran. Después renderiza y vuelve a mirar.
- Haz al menos tres rondas para una figura corriente y cuatro para la cubierta.
- Contrasta una figura con su sección. Un pie no debe afirmar más de lo que muestra la grabación.

## Construye y audita

Dentro del repositorio AI Engineering from Scratch, ejecuta esto desde la raíz del repositorio:

```bash
node --test site/test_manuals.js
node site/build-manuals.js
node manuals/_shared/figkit.js build manuals/<id>
node scripts/audit_manuals.js --manual <id>
```

Fuera del repositorio, construye tu propia auditoría a partir de [references/audit.md](references/audit.md). Lista cada comprobación, así puedes escribirla como un solo script. Corrige el texto, nunca el límite. Un manual no se integra hasta que la auditoría imprime `TOTAL 0`.

Audita el árbol que confirmas, no el árbol de tu disco. Una regla de ignore puede dejar fuera un archivo que cita un listado, y la auditoría local sigue pasando.

```bash
git add manuals/<id>
STAGED=$(mktemp -d)
git checkout-index -a --prefix="$STAGED/" && (cd "$STAGED" && node scripts/audit_manuals.js --manual <id>)
```

Dentro del repositorio, haz también esto antes del primer push:

- Comprueba que `.gitignore` conserva los archivos `.log` grabados de tu carpeta de captura. Añade una excepción cuando no lo haga.
- Añade el manual a un tema de `cheatsheets/topics.yaml` y después ejecuta `node scripts/cheatsheets/generate.js --stamp <topic id>`.
- Previsualiza con `node site/build-manuals.js --drafts` y sirve `site/` con un servidor estático.

## Reglas de commit

- Dimensiona los commits por criterio. Una sección con sus figuras y las capturas que añade es una buena unidad. Un arreglo pequeño repartido por secciones puede ser un solo commit.
- Usa el mensaje `feat(manual/<id>): <section slug>`.
- Nunca confirmes salida generada. Dentro del repositorio, eso es `site/manual-<id>.html`, `site/manuals.html` y `site/manuals-data.js`.
- Mantén `status` en `draft` hasta que el manual esté completo. Un manual `ready` necesita un `README.md`.
- Actualiza las fuentes incluidas solo junto con la `pin` de `manual.json`.

## Comprueba antes de terminar

- [ ] `manual.json` valida, y `pin` tiene subject, version, source, commit, date y verified.
- [ ] Cada título de sección nombra una cosa que la especificación define.
- [ ] Cada sección tiene una tesis, una frase de resultado en sus dos primeros párrafos, un bloque de conclusiones y una línea `Sources:`.
- [ ] Cada bloque `json`, `jsonl`, `http` y `sse` es un `listing` con un origen de captura.
- [ ] La comprobación de captura corre sin conexión y no informa de deriva.
- [ ] Cada cita de 24 caracteres o más se encuentra palabra por palabra en su archivo incluido.
- [ ] Cada conflicto tiene un id de registro, y cada sección que lo encuentra enlaza ese id.
- [ ] Cada figura SVG la usa un documento y coincide con su script de origen.
- [ ] Cada figura se miró como imagen renderizada, y cada gráfico traza sus ejecuciones.
- [ ] La cubierta y las figuras de arquitectura usan formas que dicen qué es cada objeto, con marcas tomadas del arte oficial.
- [ ] Cada frase «we did not test» que el laboratorio pueda responder se sustituye por un resultado.
- [ ] La parte de construcción tiene demostraciones con sus fuentes y una ejecución grabada de cada una.
- [ ] Cada párrafo medido nombra su máquina y su recuento, y ninguna comparación mezcla dos máquinas.
- [ ] Se ejecutaron dos auditorías independientes, y cada hallazgo se aplicó, se saltó o se aplicó en parte con un motivo.
- [ ] La auditoría imprime `TOTAL 0` sobre el árbol preparado.
- [ ] El manual está en un tema de la hoja de referencia, y las grabaciones no guardan ningún secreto, nombre de host ni dirección.
- [ ] Los commits están dimensionados por criterio, con mensajes como `feat(manual/<id>): <section slug>`.

## Archivos

- [references/manual-json.md](references/manual-json.md): cada campo de `manual.json`, con un archivo de inicio.
- [references/section-template.md](references/section-template.md): un esqueleto de sección con cada tipo de cerco.
- [references/research-and-sources.md](references/research-and-sources.md): el resumen de hechos, la inclusión de fuentes, las citas y el registro de conflictos.
- [references/capture-kit.md](references/capture-kit.md): cómo grabar capturas deterministas y comprobarlas en busca de deriva.
- [references/prose-rules.md](references/prose-rules.md): los límites y la lista completa de palabras prohibidas.
- [references/audit.md](references/audit.md): cada regla de auditoría, y cómo reproducir la auditoría fuera del repositorio.
- Dentro del repositorio AI Engineering from Scratch, mira también `manuals/AUTHORING.md`, `manuals/manual.schema.json` y `manuals/a2a-101/`.
