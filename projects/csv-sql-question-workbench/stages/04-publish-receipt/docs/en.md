# Publica una respuesta que otros desarrolladores puedan reproducir

**Tipo:** Construcción
**Lenguaje:** Python
**Etapa:** 4 de 4
**Tiempo:** ~2 horas, después de los requisitos previos enlazados
**Requisitos previos:** La etapa anterior y las lecciones de [entorno de desarrollo](../../../../../phases/00-setup-and-tooling/01-dev-environment/docs/en.md), [gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md).

## Qué vas a construir

Esta etapa contribuye a CSV Question Workbench: pregunta a un CSV, inspecciona el SQL ejecutado y conserva un recibo de respuesta reproducible y de solo lectura.

Tu contrato público es `render_report(report)`. La CLI y los archivos de muestra suministrados viven en tu espacio de trabajo; implementa las funciones de dominio en `main.py`. Conserva sus firmas para que otra aplicación pueda llamar al mismo límite.

## Analiza el mecanismo paso a paso

Una respuesta de datos útil lleva su consulta y la identidad de la entrada. Renderiza el SQL ejecutado encima de la tabla y conserva el recibo legible por máquina junto al HTML. El informe debe declarar el truncamiento y el alcance de la procedencia. Un resultado de base de datos es evidencia sobre este archivo con esta consulta, no evidencia de que el archivo sea exacto.

Trata cada celda y cada encabezado de columna como texto no confiable al producir HTML. El navegador debe mostrar una celda que contenga una etiqueta de script, nunca ejecutarla. El mismo recibo JSON permite que un cuaderno, una verificación de CI u otro agente consuman la respuesta sin raspar el informe visual.

| Región | SUM(units) |
|---|---|
| East | 10 |
| South | 9 |
| West | 21 |

## Anticipa el resultado antes de ejecutar el código

Cambia una entrada de West de 4 a 6. Predice el agregado y la huella modificados y después compara ambos recibos.

```figure
pj-csv-sql-question-workbench-4
```

Cambia la entrada de la figura y comprueba los valores calculados. Relaciona un resultado modificado con una línea de tu implementación; la figura es un modelo explicativo, no un reemplazo del programa real.

## Construye y verifica

Desde la raíz del repositorio, inicializa una vez. Esto copia tipos públicos, esqueletos de funciones, un envoltorio de comandos real y datos de entrada originales. Una primera ejecución de la etapa 1 debe fallar porque las funciones del dominio no están implementadas.

```bash
python3 scripts/project_test.py csv-sql-question-workbench --init my-csv-sql-question-workbench
python3 scripts/project_test.py csv-sql-question-workbench --stage 4 --path my-csv-sql-question-workbench --strict
```

Implementa el contrato con la biblioteca estándar. Recorre antes el ejemplo resuelto a mano. Mantén intactas las entradas del llamador y rechaza los datos mal formados con un error que indique qué hacer. Las pruebas importan tu espacio de trabajo, nunca la solución de referencia.

## Pistas progresivas

1. Usa html.escape para los datos que se insertan en el marcado.
2. Muestra el SQL que se ejecutó realmente, no solo la pregunta original.
3. Mantén el JSON y el HTML derivados del mismo objeto de informe.

## Resultado esperado

En esta etapa, el calificador informa pruebas reales superadas de la etapa 1 a la 4. Después de completar las cuatro etapas, ejecuta la herramienta provista con la muestra suministrada y luego sustituye por tu propia entrada:

```bash
cd my-csv-sql-question-workbench
python3 cli.py sample.csv --question "sum units by region" --output output/report.html
```

El artefacto final es una tabla de resultados HTML autocontenida y un recibo JSON con el SQL exacto y la huella de la fuente. Abre el HTML e inspecciona el JSON que lo acompaña en lugar de confiar solo en un código de salida. Cambia una entrada y explica exactamente qué resultado debe cambiar.

## Amplía la solución

Integra el recibo JSON en una comprobación de regresión sencilla que compare un agregado conocido.

Alcance: el planificador sin conexión acepta una gramática de preguntas pequeña y explícita. El modelo real opcional propone SQL, pero recibe solo el esquema y la pregunta. La autorización de SQLite sigue controlando la ejecución. La procedencia a nivel de fuente no implica linaje inferido por fila de resultado.

Referencia principal: [callbacks de autorización de SQLite](https://www.sqlite.org/c3ref/set_authorizer.html). La implementación y los datos del ejercicio son ejemplos didácticos originales.
