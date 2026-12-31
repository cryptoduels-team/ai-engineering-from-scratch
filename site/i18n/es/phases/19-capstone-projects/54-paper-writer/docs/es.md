# Redactor de artículos

> Un esqueleto LaTeX es un contrato entre el investigador y el maquetador. Si el contrato se rompe, el documento no compila, y el fallo es ruidoso. Construye primero el esqueleto; luego rellénalo.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 19, lecciones 50-53
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Tratar un artículo de investigación como un artefacto estructurado con un grafo de secciones conocido, en lugar de un documento libre.
- Generar un esqueleto LaTeX que declare su resumen, sus secciones, sus ranuras de figuras y sus claves de bibliografía antes de escribir cualquier prosa.
- Inyectar figuras procedentes de las salidas de los experimentos (rutas y leyendas) en el esqueleto mediante un mecanismo determinista de ranuras.
- Conectar un generador de prosa simulado que rellene cada sección a partir de un esquema estructurado, de modo que se pueda probar el arnés sin un modelo.
- Emitir un único `paper.tex` junto con un `references.bib` y un manifiesto que enumere cada figura referenciada y cada cita utilizada.

```figure
ch-paper-skeleton
```

## Por qué primero un esqueleto

Un borrador que empieza como prosa acumula deuda estructural. La introducción crece tres párrafos que deberían estar en los trabajos relacionados. Una figura se referencia antes de estar definida. La bibliografía acaba con tres claves para el mismo artículo. Cuando el autor se percata, el coste de reescribir es mayor que el de escribir.

Un esqueleto invierte eso. La estructura se declara de antemano como datos. Las secciones son ranuras con nombre y orden. Las figuras son ranuras con ids y leyendas. Las claves de bibliografía se declaran al principio junto con las entradas a las que apuntan. La prosa se genera en esas ranuras de una en una. El arnés puede validar, antes de escribir cualquier prosa, que cada figura tiene una ranura, que cada cita tiene una entrada y que cada sección aparece en el índice.

Es la misma disciplina que las lecciones anteriores aplicaron a planes, llamadas a herramientas y trazas. La estructura es el contrato.

## La forma del Paper

```mermaid
flowchart TB
    Paper[Paper] --> Meta[metadatos]
    Paper --> Sections[lista de secciones]
    Paper --> Figures[lista de figuras]
    Paper --> Bib[lista de bibliografía]
    Meta --> Title[título]
    Meta --> Authors[autores]
    Meta --> Abstract[resumen]
    Sections --> Sec1[Sección: id, title, body, cites]
    Figures --> Fig1[Figura: id, path, caption, label]
    Bib --> Entry1[BibEntry: key, fields]
```

Cada campo es datos planos de Python. El renderizador es una función pura de `Paper` a una cadena LaTeX. El arnés puede introspeccionar el artículo antes de renderizarlo: contar secciones, listar los archivos de figuras que faltan, comprobar que cada `\cite{key}` tiene un `BibEntry` correspondiente.

## El contrato de renderizado

El renderizador garantiza tres propiedades. Primera, cada ranura de figura del esqueleto emite un bloque `\begin{figure}` con una etiqueta estable de la forma `fig:<id>`. Segunda, cada sección emite un `\section{}` con una etiqueta estable de la forma `sec:<id>` para que funcionen las referencias cruzadas. Tercera, la bibliografía emite un bloque `\bibliography` cuyo `references.bib` contiene exactamente las entradas declaradas en el artículo, ni más ni menos.

Violar cualquiera de estas propiedades es un error de renderizado, no una advertencia. El esqueleto es el contrato; un renderizado que descarta una figura en silencio es una ruptura del contrato.

## Inyección de figuras desde los experimentos

Las lecciones anteriores de esta línea produjeron las salidas de los experimentos como manifiestos JSON. Cada manifiesto lleva una lista de artefactos con rutas y leyendas cortas. El redactor de artículos lee ese manifiesto y produce registros `Figure`.

```mermaid
flowchart LR
    Exp[experiment.json] --> Reader[read_experiment_manifest]
    Reader --> Figs[Lista de figuras]
    Figs --> Paper[Paper.figures]
    Paper --> Render[render_latex]
    Render --> Out[paper.tex]
```

La inyección es determinista. Los ids de figura se derivan del nombre del experimento más un contador monótono. Las leyendas provienen del manifiesto. Las rutas se normalizan de forma relativa al directorio de salida del artículo, de modo que el LaTeX compila aunque las salidas de los experimentos estén en otro lugar del disco.

## El generador de prosa simulado

La lección no llama a un modelo. Un `MockProseGenerator` lee una forma de esquema y emite prosa de manera determinista. La forma del esquema es una cadena corta por sección. El generador expande esa cadena en dos párrafos cortos con el título de la sección entretejido. La prosa generada menciona figuras y citas exactamente cuando el esquema las declara.

Esto basta para probar todos los comportamientos del redactor. Una implementación real sustituiría el generador por una llamada a un modelo. El arnés que lo rodea no cambia. Ahí está el valor de declarar el generador de prosa como un callable: la prueba sustituye uno determinista, producción sustituye uno de modelo, y el resto del pipeline es idéntico.

## El manifiesto de salida

El redactor emite tres archivos en el directorio de salida.

```mermaid
flowchart TB
    Writer[PaperWriter.write] --> Tex[paper.tex]
    Writer --> Bib[references.bib]
    Writer --> Man[manifest.json]
    Man --> F[figuras referenciadas]
    Man --> C[citas usadas]
    Man --> S[secciones renderizadas]
```

El manifiesto es lo que lee un evaluador aguas abajo o un bucle de revisión crítica. No analiza el LaTeX; lee el manifiesto. La siguiente lección, el bucle de revisión crítica, toma este manifiesto como entrada y produce una lista de feedback. Por eso el manifiesto forma parte del contrato, y el LaTeX no.

## Compuertas de validación

El redactor ejecuta cuatro compuertas antes de escribir cualquier archivo.

1. Cada id de figura es único dentro del artículo.
2. El campo `cites` de cada sección referencia una clave de bibliografía declarada en el artículo.
3. El resumen no está vacío.
4. El título no está vacío.

Si una compuerta falla, se lanza `PaperValidationError` con un motivo preciso. El arnés expone ese motivo como modo de fallo. No hay escritura parcial: o se emiten los tres archivos, o no se emite ninguno.

## Cómo leer el código

`code/main.py` define `Paper`, `Section`, `Figure`, `BibEntry`, `PaperValidationError`, `MockProseGenerator`, `PaperWriter` y una función `render_latex`. El método `write` toma un directorio de salida y emite `paper.tex`, `references.bib` y `manifest.json`. La función auxiliar `read_experiment_manifest` convierte una lista de manifiestos de experimentos en registros `Figure`.

`code/tests/test_paper_writer.py` cubre: el renderizado del esqueleto sin secciones, el renderizado completo con dos secciones y dos figuras, la compuerta de citas faltantes, la compuerta de ids de figura duplicados, el contenido del manifiesto y el contrato de la cadena LaTeX (cada sección emite un `\section{}`, cada figura emite un `\begin{figure}`).

## Ir más allá

Dos extensiones que una implementación real querrá. Primera, el renderizado multiformato: la misma forma `Paper` compila a Markdown para entradas de blog y a HTML para vistas previas. El renderizador pasa a ser una estrategia sobre `Paper`. Segunda, el enriquecimiento de citas: el redactor obtiene entradas BibTeX a partir de una clave de cita, dada una caché local de DOIs. Ambas aportan valor y ambas pueden añadirse sin tocar el contrato del esqueleto.

El esqueleto es la apuesta. Secciones, figuras y citas declaradas como datos, prosa generada en las ranuras, manifiesto emitido junto al LaTeX. Toda otra mejora se compone encima.