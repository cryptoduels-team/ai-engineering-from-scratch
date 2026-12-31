# Manuales

Un manual toma un tema en una versión exacta y lo explica desde su propósito hasta cada petición y cada respuesta. Las lecciones enseñan un concepto y siguen adelante. Un manual se queda con un sistema hasta que puedes predecir lo que hará en un caso que el manual nunca mostró.

Todos los manuales siguen las mismas reglas:

- La portada fija la versión, el commit de la fuente y la fecha en que se verificaron los hechos.
- Cada registro que ves proviene de una ejecución. Un kit de captura en cada manual maneja el tema sin conexión, sin red y sin claves, y cada listado nombra el archivo del que se cortó.
- Cada afirmación se rastrea hasta una fuente ordenada por autoridad, y cada sección termina con los archivos con los que se escribió.
- Las figuras usan un solo código de color y una sola gramática de flechas, así que un color o una línea discontinua significa lo mismo en todas las páginas.

Cada manual tiene una edición web en `aiengineeringfromscratch.com/manual-<id>.html` y un PDF adjunto a cada release como `aiefs-manual-<id>.pdf`.

## Escribir un manual

Lee primero [AUTHORING.md](AUTHORING.md). Ahí se define la forma de un manual y de una sección, el subconjunto de Markdown, los tipos y colores de figura, el kit de captura y los límites de prosa que impone la auditoría.

```bash
node --test site/test_manuals.js
node site/build-manuals.js
node scripts/audit_manuals.js --manual <id>
```
