# Empareja frases conservando los tramos originales

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 2 de 4
**Tiempo:** ~2 horas, después de los requisitos previos enlazados
**Requisitos previos:** La etapa anterior y las lecciones de [entorno de desarrollo](../../../../../phases/00-setup-and-tooling/01-dev-environment/docs/en.md), [gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md).

## Qué vas a construir

Esta etapa contribuye a Feedback Theme Board: agrupar comentarios de producto con evidencia de frases inspeccionable, contar fuentes distintas y exportar borradores locales de incidencias.

Tu contrato público es `findEvidence(row, phrase)`. La CLI y los archivos de muestra suministrados viven en tu espacio de trabajo; implementa las funciones del dominio en `main.ts`. Conserva sus firmas para que otra aplicación pueda llamar al mismo límite.

## Analiza el mecanismo paso a paso

Tokeniza el texto original conservando el inicio y el fin de cada token. Normaliza los valores de los tokens para el emparejamiento, pero deriva la cita de la cadena original. La comparación de tokens consecutivos evita errores de subcadena, como encontrar slow dentro de slowdown.

Esta etapa establece por qué coincidió una regla; no establece que el comentario sea correcto ni que su sentimiento sea negativo. Una oración negada puede seguir conteniendo la frase. Esa limitación debe seguir visible para que quienes usen el tablero después revisen la evidencia en lugar de confiar a ciegas en una etiqueta de categoría.

| Texto | Frase | Resultado |
|---|---|---|
| Search results show old pages. | old pages | Cita exacta del origen |
| The old homepage changed. | old pages | Sin coincidencia |
| No more old pages appear. | old pages | Coincidencia que requiere interpretación |

## Anticipa el resultado antes de ejecutar el código

Añade un emoji antes de la frase que coincide. Verifica que el slice de JavaScript sigue reproduciendo la cita con desplazamientos UTF-16.

```figure
pj-feedback-theme-board-2
```

Cambia la entrada de la figura y comprueba los valores calculados. Relaciona un resultado modificado con una línea de tu implementación; la figura es un modelo explicativo, no un sustituto del programa real.

## Construye y verifica

Desde la raíz del repositorio, inicializa una vez. Esto copia tipos públicos, esqueletos de funciones, un envoltorio de comandos real y datos de entrada originales. Una primera ejecución de la etapa 1 debe fallar porque las funciones del dominio no están implementadas.

```bash
python3 scripts/project_test.py feedback-theme-board --init my-feedback-theme-board
python3 scripts/project_test.py feedback-theme-board --stage 2 --path my-feedback-theme-board --strict
```

Implementa el contrato con la biblioteca estándar. Recorre antes el ejemplo resuelto a mano. Mantén intactas las entradas del llamador y rechaza los datos mal formados con un error que indique qué hacer. Las pruebas importan tu espacio de trabajo, nunca la solución de referencia.

## Pistas progresivas

1. Conserva match.index para cada token original.
2. Compara los valores de token normalizados, no los desplazamientos del texto completo normalizado.
3. Devuelve el tramo coincidente más pequeño.

## Resultado esperado

En esta etapa, el calificador informa pruebas reales superadas de la etapa 1 a la 2. Después de completar las cuatro etapas, ejecuta la herramienta provista con la muestra suministrada y luego sustituye por tu propia entrada:

```bash
cd my-feedback-theme-board
node cli.ts sample.jsonl themes.json output
```

El artefacto final es un tablero de evidencia portable, un resumen JSON y borradores de investigación en Markdown sin enviar. Abre el HTML e inspecciona el JSON que lo acompaña en lugar de confiar solo en un código de salida. Cambia una entrada y explica exactamente qué resultado debe cambiar.

## Amplía la solución

Añade un indicador de revisión para la negación como heurística aparte y mide sus falsos positivos.

Alcance: la línea base busca frases de palabras explícitas, no sentimiento semántico ni veracidad. Las etiquetas de fuente distintas no son personas verificadas ni tamaño de mercado. Las sugerencias opcionales de un modelo producen una configuración propuesta aparte que debe revisarse antes de usarse; nada se publica en un gestor de incidencias.

Referencia principal: [intercambio de texto JSON, RFC 8259](https://www.rfc-editor.org/rfc/rfc8259). La implementación y los datos del ejercicio son ejemplos didácticos originales.
