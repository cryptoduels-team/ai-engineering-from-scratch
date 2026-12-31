# Importa una tabla sin ocultar errores

**Tipo:** Construcción
**Lenguaje:** Python
**Etapa:** 1 de 4
**Tiempo:** ~2 horas, después de los requisitos previos enlazados
**Requisitos previos:** [entorno de desarrollo](../../../../../phases/00-setup-and-tooling/01-dev-environment/docs/en.md), [gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md).

## Qué vas a construir

Esta etapa contribuye a CSV Question Workbench: pregunta a un CSV, inspecciona el SQL ejecutado y conserva un recibo de respuesta reproducible y de solo lectura.

Tu contrato público es `load_csv(text, max_rows=10000)`. La CLI y los archivos de muestra suministrados viven en tu espacio de trabajo; implementa las funciones de dominio en `main.py`. Conserva sus firmas para que otra aplicación pueda llamar al mismo límite.

## Analiza el mecanismo paso a paso

Empieza por el límite del archivo. Un lector CSV maneja comas entrecomilladas y saltos de línea; dividir cada línea por comas no puede. Mantén la huella de los bytes originales separada de las filas analizadas para que la respuesta pueda identificar el archivo suministrado exacto.

Una columna es numérica solo cuando cada celda no vacía es un valor decimal finito dentro de la magnitud de entero seguro de binary64, sin subdesbordamiento a cero. Conserva como TEXT los valores con aspecto de entero y ceros iniciales. Los valores mayores que 9007199254740991 también permanecen como TEXT, para que identificadores distintos no colapsen en el mismo número de coma flotante. La aritmética decimal sigue siendo aproximada para columnas REAL; usa un esquema explícito de números exactos para esa extensión. Las celdas vacías se convierten en SQL NULL más adelante. Esta regla conservadora mantiene como texto una columna mixta de identificadores. Rechaza encabezados duplicados sin distinguir mayúsculas, porque SQLite considera equivalentes esos nombres. Rechaza registros irregulares antes de crear una base de datos.

| Columna de entrada | Valores no vacíos | Tipo inferido |
|---|---|---|
| region | West, East | TEXT |
| units | 12, 7 | REAL |
| ticket | 001, 002 | TEXT |
| item_id | 9007199254740992, 9007199254740993 | TEXT |

## Anticipa el resultado antes de ejecutar el código

Sigue una celda entrecomillada que contiene una coma. Explica por qué cambiar un carácter de origen cambia la huella aunque un agregado posterior siga siendo igual.

```figure
pj-csv-sql-question-workbench-1
```

Cambia la entrada de la figura y comprueba los valores calculados. Relaciona un resultado modificado con una línea de tu implementación; la figura es un modelo explicativo, no un reemplazo del programa real.

## Construye y verifica

Desde la raíz del repositorio, inicializa una vez. Esto copia tipos públicos, esqueletos de funciones, un envoltorio de comandos real y datos de entrada originales. Una primera ejecución de la etapa 1 debe fallar porque las funciones del dominio no están implementadas.

```bash
python3 scripts/project_test.py csv-sql-question-workbench --init my-csv-sql-question-workbench
python3 scripts/project_test.py csv-sql-question-workbench --stage 1 --path my-csv-sql-question-workbench --strict
```

Implementa el contrato con la biblioteca estándar. Recorre antes el ejemplo resuelto a mano. Mantén intactas las entradas del llamador y rechaza los datos mal formados con un error que indique qué hacer. Las pruebas importan tu espacio de trabajo, nunca la solución de referencia.

## Pistas progresivas

1. Usa csv.reader con análisis estricto.
2. Infiere cada columna a partir de todos los valores no vacíos, no del primer registro.
3. Calcula el hash del texto de entrada antes de transformarlo.

## Resultado esperado

En esta etapa, el calificador informa pruebas reales superadas de la etapa 1 a la 1. Después de completar las cuatro etapas, ejecuta la herramienta provista con la muestra suministrada y luego sustituye por tu propia entrada:

```bash
cd my-csv-sql-question-workbench
python3 cli.py sample.csv --question "sum units by region" --output output/report.html
```

El artefacto final es una tabla de resultados HTML autocontenida y un recibo JSON con el SQL exacto y la huella de la fuente. Abre el HTML e inspecciona el JSON que lo acompaña en lugar de confiar solo en un código de salida. Cambia una entrada y explica exactamente qué resultado debe cambiar.

## Amplía la solución

Añade una columna mixta de números y texto y predice si SUM debería permitirse.

Alcance: el planificador sin conexión acepta una gramática de preguntas pequeña y explícita. El modelo real opcional propone SQL, pero recibe solo el esquema y la pregunta. La autorización de SQLite sigue controlando la ejecución. La procedencia a nivel de fuente no implica linaje inferido por fila de resultado.

Referencia principal: [callbacks de autorización de SQLite](https://www.sqlite.org/c3ref/set_authorizer.html). La implementación y los datos del ejercicio son ejemplos didácticos originales.
