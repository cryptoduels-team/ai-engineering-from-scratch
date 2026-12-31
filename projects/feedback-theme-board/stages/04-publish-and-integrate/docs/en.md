# Publica evidencia y borradores de investigación revisables

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 4 de 4
**Tiempo:** ~2 horas, después de los requisitos previos enlazados
**Requisitos previos:** La etapa anterior y las lecciones de [entorno de desarrollo](../../../../../phases/00-setup-and-tooling/01-dev-environment/docs/en.md), [gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md).

## Qué vas a construir

Esta etapa contribuye a Feedback Theme Board: agrupar comentarios de producto con evidencia de frases inspeccionable, contar fuentes distintas y exportar borradores locales de incidencias.

Tu contrato público es `draftIssue(theme); renderBoard(board)`. La CLI y los archivos de muestra suministrados viven en tu espacio de trabajo; implementa las funciones del dominio en `main.ts`. Conserva sus firmas para que otra aplicación pueda llamar al mismo límite.

## Analiza el mecanismo paso a paso

El tablero debe hacer que una cita de origen sea más fácil de inspeccionar que un recuento en titulares. Renderiza la evidencia, las etiquetas de fuente y los desplazamientos junto a cada tema; incluye los registros sin coincidencia y los recuentos de duplicados. Escapa todo el texto del usuario, incluidas las etiquetas de fuente.

Exporta un borrador local de investigación en Markdown por tema. Un borrador propone reproducir la fricción informada; no debe convertir una coincidencia de palabras clave en un defecto confirmado. Un modelo opcional puede sugerir reglas de tema mediante --suggest, pero su salida se guarda aparte y pasa la misma validación de esquema antes de que una persona la adopte.

| Artefacto | Acción siguiente |
|---|---|
| board.html | Revisar las citas exactas |
| board.json | Comparar ejecuciones en otra herramienta |
| first-run.md | Editar un borrador de investigación en local |
| themes.proposed.json | Revisar las sugerencias opcionales del modelo |

## Anticipa el resultado antes de ejecutar el código

Inspecciona el recuento de first-run junto a sus dos citas. Explica por qué el borrador habla de una etiqueta de fuente y no de dos clientes.

```figure
pj-feedback-theme-board-4
```

Cambia la entrada de la figura y comprueba los valores calculados. Relaciona un resultado modificado con una línea de tu implementación; la figura es un modelo explicativo, no un sustituto del programa real.

## Construye y verifica

Desde la raíz del repositorio, inicializa una vez. Esto copia tipos públicos, esqueletos de funciones, un envoltorio de comandos real y datos de entrada originales. Una primera ejecución de la etapa 1 debe fallar porque las funciones del dominio no están implementadas.

```bash
python3 scripts/project_test.py feedback-theme-board --init my-feedback-theme-board
python3 scripts/project_test.py feedback-theme-board --stage 4 --path my-feedback-theme-board --strict
```

Implementa el contrato con la biblioteca estándar. Recorre antes el ejemplo resuelto a mano. Mantén intactas las entradas del llamador y rechaza los datos mal formados con un error que indique qué hacer. Las pruebas importan tu espacio de trabajo, nunca la solución de referencia.

## Pistas progresivas

1. Renderiza desde el mismo objeto board que exportas como JSON.
2. Mantén local y explícita la redacción de incidencias.
3. Conserva la configuración sugerida por el modelo separada de la configuración aceptada.

## Resultado esperado

En esta etapa, el calificador informa pruebas reales superadas de la etapa 1 a la 4. Después de completar las cuatro etapas, ejecuta la herramienta provista con la muestra suministrada y luego sustituye por tu propia entrada:

```bash
cd my-feedback-theme-board
node cli.ts sample.jsonl themes.json output
```

El artefacto final es un tablero de evidencia portable, un resumen JSON y borradores de investigación en Markdown sin enviar. Abre el HTML e inspecciona el JSON que lo acompaña en lugar de confiar solo en un código de salida. Cambia una entrada y explica exactamente qué resultado debe cambiar.

## Amplía la solución

Alimenta a una herramienta de priorización con board.json y exige que conserve los enlaces originales de la evidencia.

Alcance: la línea base busca frases de palabras explícitas, no sentimiento semántico ni veracidad. Las etiquetas de fuente distintas no son personas verificadas ni tamaño de mercado. Las sugerencias opcionales de un modelo producen una configuración propuesta aparte que debe revisarse antes de usarse; nada se publica en un gestor de incidencias.

Referencia principal: [intercambio de texto JSON, RFC 8259](https://www.rfc-editor.org/rfc/rfc8259). La implementación y los datos del ejercicio son ejemplos didácticos originales.
