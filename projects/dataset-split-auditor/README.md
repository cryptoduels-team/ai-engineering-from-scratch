# Auditor de particiones de conjuntos de datos

Una puerta de conjunto de datos que nombra los registros responsables de fuga de contenido y de incidentes.

Python 3.10+; listas, conjuntos, diccionarios, normalización Unicode y funciones de hash. El núcleo usa la biblioteca estándar. El calificador revisa el espacio de trabajo que elijas; nunca completa el comportamiento que falta a partir de la solución de referencia.

## Construye y ejecuta tu versión

Desde la raíz del repositorio, inicializa una sola vez. Un espacio de trabajo nuevo falla a propósito.

```bash
python3 scripts/project_test.py dataset-split-auditor --init learning-artifacts/dataset-split-auditor
python3 scripts/project_test.py dataset-split-auditor --stage 1 --path learning-artifacts/dataset-split-auditor --strict
```

Implementa cada etapa y después ejecuta el calificador acumulativo y el controlador de entrada incluido:

```bash
python3 scripts/project_test.py dataset-split-auditor --all --path learning-artifacts/dataset-split-auditor --strict
cd learning-artifacts/dataset-split-auditor
python3 cli.py samples/input.json --output split-audit.json --html split-audit.html
```

El controlador y las muestras sin conexión son andamiaje ya provisto. Sus importaciones resuelven contra tu implementación. Los tipos públicos de entrada y las firmas de las funciones viven en el espacio de trabajo inicial y en el [contrato de API](API.md).

## Inspecciona la referencia por separado

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py dataset-split-auditor --all --solution --strict
cd projects/dataset-split-auditor/solution
python3 cli.py samples/input.json --output split-audit.json --html split-audit.html
```

## Observa el cambio

La muestra sucia identifica train-a y test-a como el solapamiento de contenido normalizado, y luego identifica train-a y test-b como el incidente compartido. Su indicador de usabilidad es falso.

Edita una copia de la muestra y vuelve a ejecutar el comando. Conserva la entrada junto a la salida para que otra persona pueda reproducir el resultado; las muestras provistas son datos didácticos creados para este proyecto.

## Integración y límites

Pasa los registros `{train,test}` a la CLI, o `{records}` con `--split 0.25 --seed experiment-1`. Agrega `--check` en CI para devolver el código de salida 2 cuando la partición no sea usable.

La normalización encuentra copias normalizadas exactas, no paráfrasis. El hash estable de grupos no garantiza clases balanceadas ni una evaluación respetuosa del tiempo. El texto fuente permanece presente en las particiones exportadas.

## Etapas

1. [Huella registros normalizados](stages/01-fingerprint-records/docs/en.md)
2. [Audita duplicados y fuga de grupos](stages/02-audit-leakage/docs/en.md)
3. [Divide grupos con hash estable](stages/03-split-groups/docs/en.md)
4. [Informa el tamaño de la partición y la fuga juntos](stages/04-report-distribution/docs/en.md)


## Referencias principales

[Referencia del mecanismo y de la API](https://scikit-learn.org/stable/common_pitfalls.html)

## Únete al flujo de evaluación

La entrada JSONL está disponible como `python3 cli.py --train train.jsonl --test test.jsonl --check --output split-audit.json`. Cada fila requiere `id`, `group` y `text`; los campos extra `label` y `source` sobreviven en `partitions.train`/`partitions.test`. La evidencia de colisión incluye los ids de registro emparejados y cualquier localizador de fuente suministrado.

El Arnés de Evaluación de Modelos Locales acepta `--dataset-audit split-audit.json`. Exige un recibo usable con `schema_version` 1 y acuerdo exacto entre los ids de etiqueta y la partición de prueba auditada. Una partición limpia es evidencia necesaria, no prueba de que las etiquetas de evaluación sean buenas.
