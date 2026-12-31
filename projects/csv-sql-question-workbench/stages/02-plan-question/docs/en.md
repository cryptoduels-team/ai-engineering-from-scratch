# Traduce una pregunta pequeña a un plan inspeccionable

**Tipo:** Construcción
**Lenguaje:** Python
**Etapa:** 2 de 4
**Tiempo:** ~2 horas, después de los requisitos previos enlazados
**Requisitos previos:** La etapa anterior y las lecciones de [entorno de desarrollo](../../../../../phases/00-setup-and-tooling/01-dev-environment/docs/en.md), [gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md).

## Qué vas a construir

Esta etapa contribuye a CSV Question Workbench: pregunta a un CSV, inspecciona el SQL ejecutado y conserva un recibo de respuesta reproducible y de solo lectura.

Tu contrato público es `plan_question(question, data)`. La CLI y los archivos de muestra suministrados viven en tu espacio de trabajo; implementa las funciones de dominio en `main.py`. Conserva sus firmas para que otra aplicación pueda llamar al mismo límite.

## Analiza el mecanismo paso a paso

Un planificador de preguntas propone una consulta. No la ejecuta. La línea base entiende de forma intencional count rows, show rows y agregados agrupados como sum units by region. Una pregunta no admitida falla con ejemplos en lugar de producir una respuesta inventada que parezca plausible.

Resuelve los nombres de campo contra el esquema importado y entrecomilla los identificadores resueltos. No insertes una subcadena arbitraria del usuario en el SQL. Para un modelo opcional, mantén la misma separación entre propuesta y ejecución: la respuesta de un modelo es texto no confiable hasta que la etapa siguiente la autorice.

| Parte de la pregunta | Significado resuelto |
|---|---|
| sum | Agregado SQL SUM |
| units | Columna numérica existente |
| by region | GROUP BY sobre la columna region existente |

## Anticipa el resultado antes de ejecutar el código

Predice el SQL de count by product. Después prueba sum region by product y explica el rechazo de tipos antes de la ejecución.

```figure
pj-csv-sql-question-workbench-2
```

Cambia la entrada de la figura y comprueba los valores calculados. Relaciona un resultado modificado con una línea de tu implementación; la figura es un modelo explicativo, no un reemplazo del programa real.

## Construye y verifica

Desde la raíz del repositorio, inicializa una vez. Esto copia tipos públicos, esqueletos de funciones, un envoltorio de comandos real y datos de entrada originales. Una primera ejecución de la etapa 1 debe fallar porque las funciones del dominio no están implementadas.

```bash
python3 scripts/project_test.py csv-sql-question-workbench --init my-csv-sql-question-workbench
python3 scripts/project_test.py csv-sql-question-workbench --stage 2 --path my-csv-sql-question-workbench --strict
```

Implementa el contrato con la biblioteca estándar. Recorre antes el ejemplo resuelto a mano. Mantén intactas las entradas del llamador y rechaza los datos mal formados con un error que indique qué hacer. Las pruebas importan tu espacio de trabajo, nunca la solución de referencia.

## Pistas progresivas

1. Normaliza solo la gramática de la pregunta.
2. Asigna los tokens de campo aceptados a los nombres reales de las columnas.
3. Mantén pura la generación de consultas para que las pruebas no necesiten ninguna base de datos.

## Resultado esperado

En esta etapa, el calificador informa pruebas reales superadas de la etapa 1 a la 2. Después de completar las cuatro etapas, ejecuta la herramienta provista con la muestra suministrada y luego sustituye por tu propia entrada:

```bash
cd my-csv-sql-question-workbench
python3 cli.py sample.csv --question "sum units by region" --output output/report.html
```

El artefacto final es una tabla de resultados HTML autocontenida y un recibo JSON con el SQL exacto y la huella de la fuente. Abre el HTML e inspecciona el JSON que lo acompaña en lugar de confiar solo en un código de salida. Cambia una entrada y explica exactamente qué resultado debe cambiar.

## Amplía la solución

Añade una forma nueva de pregunta con una regla de ambigüedad explícita y sus pruebas.

Alcance: el planificador sin conexión acepta una gramática de preguntas pequeña y explícita. El modelo real opcional propone SQL, pero recibe solo el esquema y la pregunta. La autorización de SQLite sigue controlando la ejecución. La procedencia a nivel de fuente no implica linaje inferido por fila de resultado.

Referencia principal: [callbacks de autorización de SQLite](https://www.sqlite.org/c3ref/set_authorizer.html). La implementación y los datos del ejercicio son ejemplos didácticos originales.
