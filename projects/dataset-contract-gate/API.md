# Contrato de API pública

Define un contrato de datos pequeño y versionado, comprueba los tipos y los límites de los campos, encuentra todas las filas de cada grupo duplicado y exporta los registros aceptados por separado de la cuarentena. Un código de salida de la CLI controla la ingestión mientras un informe por línea de origen explica los fallos.

## Validar un contrato de calidad explícito

```text
validate_contract(contract) -> dict
```

Exige version=1 y un objeto de campos no vacío. Cada campo declara un tipo string, integer, number o boolean; el campo opcional required es booleano. Los valores numéricos min y max deben ser finitos y estar ordenados. enum es una lista no vacía del tipo declarado. unique contiene nombres de campo declarados y distintos. min_rows y max_rows son enteros no negativos. Las reglas desconocidas fallan cerradas.

Rechaza versiones no admitidas, claves desconocidas, campos ausentes, límites invertidos, enumeraciones incompatibles y reglas de unicidad dirigidas a columnas inexistentes.

## Comprobar cada registro sin coerción

```text
row_issues(row, contract) -> list[dict]
```

Consume un contrato validado. Devuelve diccionarios {field,rule} en orden. Los campos obligatorios ausentes producen required; los tipos escalares incorrectos producen type; las violaciones numéricas producen min o max; los valores de enum no permitidos producen enum. Los campos desconocidos producen extra salvo que allow_extra=true. Una fila que no es un objeto produce {field:"",rule:"object"}.

El booleano true falla en los campos integer y number. Los flotantes no finitos fallan en los campos number. El contrato conserva los registros originales y nunca inventa valores faltantes.

## Encontrar todas las filas de un grupo duplicado

```text
duplicate_rows(rows, contract) -> list[dict]
```

Para cada columna única, indexa los valores válidos y tipados con los números de fila de entrada empezando en uno. Emite {field,rows} solo para los grupos que contienen al menos dos filas. Los campos ausentes y los valores de tipo incorrecto quedan para la validación de filas. Informa cada miembro en colisión, incluida la primera aparición.

No intentes calcular el hash de arreglos u objetos inválidos. Dos valores opcionales ausentes no son evidencia de claves duplicadas. Las reglas elegidas son por columna, no de unicidad compuesta.

## Exportar particiones y aplicar la puerta del conjunto de datos

```text
evaluate(rows, contract) -> dict; render_html(report) -> str
```

Devuelve schema_version=1, passed, counts, dataset_issues, duplicates, accepted y quarantine. Los registros en cuarentena llevan row_number, record e issues. Agrega un issue único a cada fila de un grupo duplicado. Un conjunto de datos se aprueba solo si no hay filas en cuarentena ni problemas de todo el conjunto. El argumento --check de la CLI usa el código de salida 1 para un fallo de reglas y el 2 para una entrada inválida.

Las particiones de salida son evidencia, no permiso para descartar registros automáticamente. Varios archivos de salida independientes no forman una transacción atómica; los consumidores deben esperar a que el comando termine con éxito antes de cargarlos.

## Límites

El contrato versión 1 es un formato didáctico original, no JSON Schema ni el Open Data Contract Standard. Admite objetos JSON planos, cuatro tipos escalares, campos obligatorios, límites numéricos, enumeraciones, unicidad de una sola columna y límites sobre el número de filas. Los campos únicos opcionales ausentes no colisionan. La detección de duplicados usa memoria proporcional al lote; la API limita la entrada a cien mil filas. No comprueba la verdad semántica ni claves foráneas entre tablas. La cuarentena contiene registros originales y debe permanecer en una ubicación local adecuada.
