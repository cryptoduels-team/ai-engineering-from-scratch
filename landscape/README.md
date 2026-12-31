# AI Engineering Landscape

Un mapa abierto de las herramientas con las que construyen los ingenieros de IA. Enumera herramientas de código abierto y de código cerrado, agrupadas por la tarea que resuelve cada una. La página está en [aiengineeringfromscratch.com/landscape](https://aiengineeringfromscratch.com/landscape).

El listado es gratuito. Una herramienta es un archivo JSON pequeño en [`entries/`](entries/).

## Añade tu herramienta

Elige el camino que te resulte más cómodo. Los tres terminan en el mismo lugar.

### 1. Usa el formulario (unos dos minutos)

1. Abre el formulario [Añade tu herramienta](https://aiengineeringfromscratch.com/landscape#add).
2. Rellena seis campos. La cuenta de X es opcional. El formulario los comprueba mientras escribes.
3. Selecciona **Abrir pull request en GitHub**. GitHub abre un archivo nuevo con tu entrada ya rellena.
4. Selecciona **Commit changes** y luego **Create pull request**. GitHub hace el fork por ti.

No clonas el repositorio y no escribes JSON a mano.

### 2. Añade el archivo tú mismo

Crea `landscape/entries/<your-tool>.json`:

```json
{
  "name": "Acme Evals",
  "url": "https://acme.dev",
  "category": "evaluation",
  "description": "Runs evaluation suites against model outputs and reports regressions.",
  "open_source": true,
  "repo": "https://github.com/acme/evals",
  "logo_url": "https://acme.dev/logo.svg"
}
```

Después compruébalo:

```bash
node site/build-landscape.js --check
```

### 3. Abre un issue

¿No usas GitHub a diario? [Envía los detalles en un issue](https://github.com/rohitg00/ai-engineering-from-scratch/issues/new?template=landscape_tool.yml). Un mantenedor añade la entrada.

## Campos

| Campo | Obligatorio | Regla |
|---|---|---|
| `name` | sí | El nombre de la herramienta, 60 caracteres o menos. |
| `url` | sí | El sitio web de la herramienta, solo `https://`. |
| `category` | sí | Un id de [`categories.json`](categories.json). |
| `also` | no | Hasta tres ids de categoría más, para una herramienta que hace varias tareas. Lo fija un mantenedor. |
| `description` | sí | Una frase que dice qué hace la herramienta. 200 caracteres o menos. Termina con punto. Sin rankings y sin afirmaciones. |
| `open_source` | sí | `true` o `false`. |
| `repo` | solo código abierto | El repositorio público en GitHub, GitLab o Codeberg. |
| `x` | no | La cuenta de X de la herramienta, sin el `@`. |
| `logo_url` | uno de los dos | Un enlace a tu logo SVG o PNG. Un job lo copia al repositorio tras el merge. |
| `logo` | uno de los dos | `<your-tool>.svg` o `<your-tool>.png`, si añades el archivo a `site/logos/landscape/` en el mismo pull request. |

El nombre del archivo es el id de la herramienta. Usa minúsculas, dígitos y guiones.

## Logos

- SVG o PNG, de 100 KB o menos. Se prefiere SVG.
- Un PNG tiene al menos 48 píxeles por lado. 128 píxeles o más se ve nítido.
- Una marca cuadrada funciona mejor. Cada logo va sobre una ficha blanca.
- Un SVG no lleva scripts, ni imágenes incrustadas, ni enlaces a archivos externos. La comprobación los rechaza.
- Los logos son marcas registradas de sus dueños. Añade un logo solo si tienes derecho a compartirlo.

## Categorías

Las categorías se agrupan en seis grupos: modelos y cómputo, herramientas para desarrolladores, datos y recuperación, infraestructura de agentes, voz y medios, y productos de agentes. La lista completa con ids está en [`categories.json`](categories.json). Los asistentes de chat, los agentes de los grandes laboratorios y los agentes de programación son categorías distintas, porque la app de chat de un laboratorio, su producto de agentes y su agente de programación son herramientas diferentes.

Las herramientas de una categoría están en orden alfabético. Un mantenedor puede fijar herramientas al inicio de una categoría con la lista `pinned` en `categories.json`, mostrar una herramienta a un tamaño mayor con `featured`, y marcar un patrocinador con `sponsors`.

Para proponer una categoría nueva, abre primero un issue. Una categoría necesita al menos tres herramientas que no encajen en ninguna existente.

## Reglas del listado

1. Las **herramientas de código abierto** necesitan un repositorio público con 2.500 estrellas o más.
2. Las **herramientas de código cerrado** necesitan un producto activo en su propio dominio y documentación pública. No se aceptan hosts de vista previa como `vercel.app`.
3. **Una entrada por herramienta**, en la categoría donde mejor encaja.
4. **La envía alguien que trabaja en la herramienta.** Un mantenedor también puede añadir una herramienta.
5. **El listado es gratuito.** Es independiente del [patrocinio](../SPONSORS.md). Los patrocinadores del curso se muestran a un tamaño mayor y marcados como patrocinadores.
6. **Los enlaces llevan `rel="nofollow"`.** Un listado no es un backlink.
7. **Las entradas obsoletas se eliminan.** Una herramienta sin lanzamiento ni commit en 12 meses sale del mapa.
8. **Una herramienta por pull request.** Los envíos masivos y automatizados se cierran.

Un mantenedor integra las entradas válidas en 7 días.

## Cómo se construye

`site/build-landscape.js` lee `categories.json` y todos los archivos de `entries/`, comprueba cada entrada contra las reglas de `site/landscape-rules.js` y escribe `site/landscape-data.js` para la página. El formulario de la página usa el mismo archivo de reglas, así que el formulario y la comprobación siempre coinciden.

| Comando | Qué hace |
|---|---|
| `node site/build-landscape.js --check` | Comprueba cada archivo de entrada y de logo. Sin red. |
| `node site/build-landscape.js --check --remote` | Además descarga cada `logo_url` pendiente y comprueba el archivo. |
| `node site/build-landscape.js --fetch-logos` | Guarda cada `logo_url` pendiente en `site/logos/landscape/`. |
| `node site/build-landscape.js --stars <entry files>` | Lee el recuento de estrellas de cada repositorio de código abierto y falla por debajo de 2.500. CI lo ejecuta sobre las entradas que un pull request añade o cambia. |
| `node site/build-landscape.js` | Escribe `site/landscape-data.js`. |
| `node --test site/test_landscape.js` | Ejecuta las pruebas. |

`site/landscape-data.js` es generado. No lo commitees.

## Fuentes de datos

Las primeras entradas de productos de agentes y de infraestructura de agentes se sembraron a partir de [The AI Agent Market Map](https://assistantbenchmark.com/articles/the-ai-agent-market-map) de Assistant Benchmark. Los logos PNG sembrados son el icono del propio sitio de cada producto, o el avatar de GitHub de la organización del proyecto.
