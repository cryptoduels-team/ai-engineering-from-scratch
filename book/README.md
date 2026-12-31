# Pipeline del libro

El curso se compila en una serie de libros de seis volúmenes. El libro es un complemento, no un reemplazo: las figuras interactivas, los cuestionarios calificados y el código ejecutable siguen en el sitio web y en este repositorio, y cada capítulo termina con los enlaces que llevan al lector hasta allí.

## Volúmenes

Definidos en `volumes.json`. Cada volumen se corresponde con una banda de fases:

| Vol | Título | Fases |
|-----|-------|--------|
| 1 | Fundamentos | 00-02 |
| 2 | Aprendizaje profundo | 03, 04, 06 |
| 3 | Lenguaje | 05, 07 |
| 4 | Grandes modelos de lenguaje | 08-11 |
| 5 | Agentes | 12-16 |
| 6 | Producción | 17-19 |

## Cómo se construye

```bash
python3 scripts/build_book.py                  # all volumes, EPUB
python3 scripts/build_book.py --volume language
python3 scripts/build_book.py --pdf            # adds PDF (needs xelatex + DejaVu fonts)
```

Requiere pandoc. Opcional: `@mermaid-js/mermaid-cli` (mmdc) para renderizar los diagramas mermaid como imágenes; sin él se convierten en punteros a la edición web. La salida queda en `dist/book/`.

La CI (`.github/workflows/build-book.yml`) construye los EPUB en cada push que toca `phases/`, y construye EPUB + PDF en los releases, adjuntando ambos al release.

## Qué hace el ensamblador con cada lección

- El `# title` de la lección se convierte en un capítulo; las fases pasan a ser páginas de parte sin numerar.
- Los bloques `figure` (widgets interactivos en JS) se convierten en recuadros con un puntero a la edición web de la lección.
- Los bloques Mermaid se renderizan a SVG cuando mmdc está disponible; si no, pasan a ser punteros web.
- Las secciones `## Ship It` se reemplazan por un puntero al artefacto del repositorio.
- `## Exercises` gana un enlace al código inicial en el directorio `code/` de la lección.
- Cada capítulo termina con un recuadro Continue Online: edición web, código y cuestionario.
- Las rutas de las imágenes de assets se reescriben para que pandoc incruste los SVG de la lección.

El índice legible por máquinas que los agentes usan para navegar el curso (`site/llms.txt`, que genera `site/build.js` al desplegar) enlaza el markdown en bruto de cada lección, y la portada del libro «Learning with an AI» explica a los lectores cómo apuntar su asistente a ese índice.
