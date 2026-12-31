# Ejecuta la consulta propuesta en modo de solo lectura

**Tipo:** Construcción
**Lenguaje:** Python
**Etapa:** 3 de 4
**Tiempo:** ~2 horas, después de los requisitos previos enlazados
**Requisitos previos:** La etapa anterior y las lecciones de [entorno de desarrollo](../../../../../phases/00-setup-and-tooling/01-dev-environment/docs/en.md), [gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md).

## Qué vas a construir

Esta etapa contribuye a CSV Question Workbench: pregunta a un CSV, inspecciona el SQL ejecutado y conserva un recibo de respuesta reproducible y de solo lectura.

Tu contrato público es `run_query(data, sql, max_rows=100, max_steps=100000)`. La CLI y los archivos de muestra suministrados viven en tu espacio de trabajo; implementa las funciones de dominio en `main.py`. Conserva sus firmas para que otra aplicación pueda llamar al mismo límite.

## Analiza el mecanismo paso a paso

Comprobar si una cadena empieza por SELECT no basta: el SQL puede llamar a funciones, inspeccionar tablas internas u ocultar trabajo costoso dentro de una consulta. Construye una tabla aislada en memoria e instala después el autorizador de SQLite antes de compilar la sentencia no confiable. Permite leer esa tabla y un conjunto pequeño de funciones; rechaza las demás acciones.

Dos presupuestos responden a preguntas distintas. Obtener como máximo limit más una fila revela el truncamiento. Una retrollamada de instrucciones interrumpe el cálculo excesivo antes de que exista un resultado enorme. El CSV original nunca se abre para escritura. Esto acota una base de datos didáctica; no es un servicio de base de datos multiinquilino.

| Propuesta | Resultado |
|---|---|
| SELECT SUM(units) FROM data | Devuelve 40 |
| DELETE FROM data | Denegado antes de tener efecto |
| SELECT * FROM data con limit 2 | Dos filas y truncated=true |

## Anticipa el resultado antes de ejecutar el código

Explica por qué un límite de filas por sí solo no puede detener una combinación costosa que calcula antes de devolver su primera fila.

```figure
pj-csv-sql-question-workbench-3
```

Cambia la entrada de la figura y comprueba los valores calculados. Relaciona un resultado modificado con una línea de tu implementación; la figura es un modelo explicativo, no un reemplazo del programa real.

## Construye y verifica

Desde la raíz del repositorio, inicializa una vez. Esto copia tipos públicos, esqueletos de funciones, un envoltorio de comandos real y datos de entrada originales. Una primera ejecución de la etapa 1 debe fallar porque las funciones del dominio no están implementadas.

```bash
python3 scripts/project_test.py csv-sql-question-workbench --init my-csv-sql-question-workbench
python3 scripts/project_test.py csv-sql-question-workbench --stage 3 --path my-csv-sql-question-workbench --strict
```

Implementa el contrato con la biblioteca estándar. Recorre antes el ejemplo resuelto a mano. Mantén intactas las entradas del llamador y rechaza los datos mal formados con un error que indique qué hacer. Las pruebas importan tu espacio de trabajo, nunca la solución de referencia.

## Pistas progresivas

1. Crea y puebla la base de datos antes de instalar el autorizador.
2. Mantén activa la retrollamada durante la ejecución y la obtención de resultados.
3. Devuelve el truncamiento como metadato en lugar de afirmar en silencio que el resultado está completo.

## Resultado esperado

En esta etapa, el calificador informa pruebas reales superadas de la etapa 1 a la 3. Después de completar las cuatro etapas, ejecuta la herramienta provista con la muestra suministrada y luego sustituye por tu propia entrada:

```bash
cd my-csv-sql-question-workbench
python3 cli.py sample.csv --question "sum units by region" --output output/report.html
```

El artefacto final es una tabla de resultados HTML autocontenida y un recibo JSON con el SQL exacto y la huella de la fuente. Abre el HTML e inspecciona el JSON que lo acompaña en lugar de confiar solo en un código de salida. Cambia una entrada y explica exactamente qué resultado debe cambiar.

## Amplía la solución

Usa una lectura deliberadamente costosa y demuestra que el presupuesto de instrucciones la interrumpe.

Alcance: el planificador sin conexión acepta una gramática de preguntas pequeña y explícita. El modelo real opcional propone SQL, pero recibe solo el esquema y la pregunta. La autorización de SQLite sigue controlando la ejecución. La procedencia a nivel de fuente no implica linaje inferido por fila de resultado.

Referencia principal: [callbacks de autorización de SQLite](https://www.sqlite.org/c3ref/set_authorizer.html). La implementación y los datos del ejercicio son ejemplos didácticos originales.
