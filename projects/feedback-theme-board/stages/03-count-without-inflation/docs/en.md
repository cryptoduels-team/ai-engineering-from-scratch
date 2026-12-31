# Cuenta las pruebas sin sobrestimar el número de fuentes que las respaldan

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 3 de 4
**Tiempo:** ~2 horas, después de los requisitos previos enlazados
**Requisitos previos:** La etapa anterior y las lecciones de [entorno de desarrollo](../../../../../phases/00-setup-and-tooling/01-dev-environment/docs/en.md), [gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md).

## Qué vas a construir

Esta etapa contribuye a Feedback Theme Board: agrupar comentarios de producto con evidencia de frases inspeccionable, contar fuentes distintas y exportar borradores locales de incidencias.

Tu contrato público es `buildBoard(rows, themes)`. La CLI y los archivos de muestra suministrados viven en tu espacio de trabajo; implementa las funciones del dominio en `main.ts`. Conserva sus firmas para que otra aplicación pueda llamar al mismo límite.

## Analiza el mecanismo paso a paso

Los registros repetidos y las fuentes repetidas provocan errores de recuento distintos. Deduplica el mismo texto normalizado de la misma fuente y conserva la relación de duplicado para inspeccionarla. Luego cuenta etiquetas de fuente únicas dentro de cada tema. Dos registros distintos de interview-a siguen aportando una sola etiqueta de fuente distinta.

Un registro puede coincidir con varios temas. Por tanto, los totales de los temas no tienen que sumar el número de registros de entrada. Mantén los comentarios sin coincidencia en una cola visible; descartarlos sesgaría el tablero hacia las categorías que ya esperabas encontrar.

| Tema de muestra | Registros coincidentes | Etiquetas de fuente distintas |
|---|---|---|
| First useful run | 2 | 1 |
| Stale search | 2 | 2 |
| Search latency | 1 | 1 |

## Anticipa el resultado antes de ejecutar el código

Copia f-1 con un ID nuevo y la misma fuente, y luego con una fuente distinta. Explica cómo deben cambiar ambos contadores.

```figure
pj-feedback-theme-board-3
```

Cambia la entrada de la figura y comprueba los valores calculados. Relaciona un resultado modificado con una línea de tu implementación; la figura es un modelo explicativo, no un sustituto del programa real.

## Construye y verifica

Desde la raíz del repositorio, inicializa una vez. Esto copia tipos públicos, esqueletos de funciones, un envoltorio de comandos real y datos de entrada originales. Una primera ejecución de la etapa 1 debe fallar porque las funciones del dominio no están implementadas.

```bash
python3 scripts/project_test.py feedback-theme-board --init my-feedback-theme-board
python3 scripts/project_test.py feedback-theme-board --stage 3 --path my-feedback-theme-board --strict
```

Implementa el contrato con la biblioteca estándar. Recorre antes el ejemplo resuelto a mano. Mantén intactas las entradas del llamador y rechaza los datos mal formados con un error que indique qué hacer. Las pruebas importan tu espacio de trabajo, nunca la solución de referencia.

## Pistas progresivas

1. Usa una huella de fuente más texto normalizado para detectar duplicados.
2. Usa un conjunto de etiquetas de fuente para cada tema.
3. Conserva los registros sin coincidencia y los duplicados en el resultado.

## Resultado esperado

En esta etapa, el calificador informa pruebas reales superadas de la etapa 1 a la 3. Después de completar las cuatro etapas, ejecuta la herramienta provista con la muestra suministrada y luego sustituye por tu propia entrada:

```bash
cd my-feedback-theme-board
node cli.ts sample.jsonl themes.json output
```

El artefacto final es un tablero de evidencia portable, un resumen JSON y borradores de investigación en Markdown sin enviar. Abre el HTML e inspecciona el JSON que lo acompaña en lugar de confiar solo en un código de salida. Cambia una entrada y explica exactamente qué resultado debe cambiar.

## Amplía la solución

Compara dos configuraciones de temas e informa qué registros cambiaron de pertenencia.

Alcance: la línea base busca frases de palabras explícitas, no sentimiento semántico ni veracidad. Las etiquetas de fuente distintas no son personas verificadas ni tamaño de mercado. Las sugerencias opcionales de un modelo producen una configuración propuesta aparte que debe revisarse antes de usarse; nada se publica en un gestor de incidencias.

Referencia principal: [intercambio de texto JSON, RFC 8259](https://www.rfc-editor.org/rfc/rfc8259). La implementación y los datos del ejercicio son ejemplos didácticos originales.
