# Importa comentarios con identidades estables

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 1 de 4
**Tiempo:** ~2 horas, después de los requisitos previos enlazados
**Requisitos previos:** [entorno de desarrollo](../../../../../phases/00-setup-and-tooling/01-dev-environment/docs/en.md), [gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md).

## Qué vas a construir

Esta etapa contribuye a Feedback Theme Board: agrupar comentarios de producto con evidencia de frases inspeccionable, contar fuentes distintas y exportar borradores locales de incidencias.

Tu contrato público es `parseFeedback(text); validateThemes(value)`. La CLI y los archivos de muestra suministrados viven en tu espacio de trabajo; implementa las funciones del dominio en `main.ts`. Conserva sus firmas para que otra aplicación pueda llamar al mismo límite.

## Analiza el mecanismo paso a paso

Cada registro de comentario necesita un ID, el texto original y una etiqueta de fuente. El ID identifica al registro, mientras que la etiqueta de fuente identifica el origen declarado que se usa para contar. No son intercambiables: una misma fuente puede enviar varios registros.

Lee JSONL una línea física cada vez y conserva el número de línea para los errores, incluso cuando se saltan líneas en blanco. Valida la configuración de temas por separado. Un tema tiene un ID estable, un título visible y una lista pequeña de frases de palabras. Los tamaños de entrada acotados mantienen predecible el flujo didáctico.

| Registro | Fuente | Significado |
|---|---|---|
| f-1 | interview-a | Un registro de comentario |
| f-3 | interview-a | Otro registro, misma etiqueta de fuente |
| f-4 | interview-c | Etiqueta de fuente distinta |

## Anticipa el resultado antes de ejecutar el código

Inserta una línea en blanco antes de un JSON mal formado y predice la línea física informada. Luego duplica un ID y explica por qué debe fallar.

```figure
pj-feedback-theme-board-1
```

Cambia la entrada de la figura y comprueba los valores calculados. Relaciona un resultado modificado con una línea de tu implementación; la figura es un modelo explicativo, no un sustituto del programa real.

## Construye y verifica

Desde la raíz del repositorio, inicializa una vez. Esto copia tipos públicos, esqueletos de funciones, un envoltorio de comandos real y datos de entrada originales. Una primera ejecución de la etapa 1 debe fallar porque las funciones del dominio no están implementadas.

```bash
python3 scripts/project_test.py feedback-theme-board --init my-feedback-theme-board
python3 scripts/project_test.py feedback-theme-board --stage 1 --path my-feedback-theme-board --strict
```

Implementa el contrato con la biblioteca estándar. Recorre antes el ejemplo resuelto a mano. Mantén intactas las entradas del llamador y rechaza los datos mal formados con un error que indique qué hacer. Las pruebas importan tu espacio de trabajo, nunca la solución de referencia.

## Pistas progresivas

1. Cuenta las líneas antes de filtrar las vacías.
2. Rechaza los ID de registro duplicados.
3. Valida las frases acotadas antes de hacer coincidir cualquier comentario.

## Resultado esperado

En esta etapa, el calificador informa pruebas reales superadas de la etapa 1 a la 1. Después de completar las cuatro etapas, ejecuta la herramienta provista con la muestra suministrada y luego sustituye por tu propia entrada:

```bash
cd my-feedback-theme-board
node cli.ts sample.jsonl themes.json output
```

El artefacto final es un tablero de evidencia portable, un resumen JSON y borradores de investigación en Markdown sin enviar. Abre el HTML e inspecciona el JSON que lo acompaña en lugar de confiar solo en un código de salida. Cambia una entrada y explica exactamente qué resultado debe cambiar.

## Amplía la solución

Crea un cargador para un CSV de soporte exportado que produzca exactamente este contrato JSONL.

Alcance: la línea base busca frases de palabras explícitas, no sentimiento semántico ni veracidad. Las etiquetas de fuente distintas no son personas verificadas ni tamaño de mercado. Las sugerencias opcionales de un modelo producen una configuración propuesta aparte que debe revisarse antes de usarse; nada se publica en un gestor de incidencias.

Referencia principal: [intercambio de texto JSON, RFC 8259](https://www.rfc-editor.org/rfc/rfc8259). La implementación y los datos del ejercicio son ejemplos didácticos originales.
