# Arnés de evaluación de modelos locales

Un artefacto reproducible de grabación y comparación de modelos locales con cobertura visible y error de confianza.

Python 3.10+; JSON, razones, ordenación, percentiles y HTTP básico. Un grabador en vivo además necesita un servidor de modelo local compatible con OpenAI que ya esté en ejecución. El núcleo usa la biblioteca estándar. El calificador revisa el espacio de trabajo que elijas; nunca completa el comportamiento que falta a partir de la solución de referencia.

## Construye y ejecuta tu versión

Desde la raíz del repositorio, inicializa una sola vez. Un espacio de trabajo nuevo falla a propósito.

```bash
python3 scripts/project_test.py local-model-eval-harness --init learning-artifacts/local-model-eval-harness
python3 scripts/project_test.py local-model-eval-harness --stage 1 --path learning-artifacts/local-model-eval-harness --strict
```

Implementa cada etapa y después ejecuta el calificador acumulativo y el controlador de entrada incluido:

```bash
python3 scripts/project_test.py local-model-eval-harness --all --path learning-artifacts/local-model-eval-harness --strict
cd learning-artifacts/local-model-eval-harness
python3 cli.py samples/input.json --output scorecard.json --html reliability.html
```

El controlador y las muestras sin conexión son andamiaje ya provisto. Sus importaciones resuelven contra tu implementación. Los tipos públicos de entrada y las firmas de las funciones viven en el espacio de trabajo inicial y en el [contrato de API](API.md).

## Inspecciona la referencia por separado

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py local-model-eval-harness --all --solution --strict
cd projects/local-model-eval-harness/solution
python3 cli.py samples/input.json --output scorecard.json --html reliability.html
```

## Observa el cambio

Las tres predicciones provistas obtienen 2/3 de exactitud con cobertura completa. Su p95 es de 200 ms a partir de una grabación explícitamente sintética. record.py mide el tiempo transcurrido de llamadas reales de loopback y captura el manifiesto de ejecución.

Edita una copia de la muestra y vuelve a ejecutar el comando. Conserva la entrada junto a la salida para que otra persona pueda reproducir el resultado; las muestras provistas son datos didácticos creados para este proyecto.

## Integración y límites

record.py escribe el mismo contrato {manifest,source,labels,records} que consume cli.py. --baseline compara solo huellas de etiquetas idénticas; --min-accuracy suministra una puerta local de CI.

La confianza informada es autoinforme del modelo salvo que tu adaptador defina otro método. El ECE varía con los bins y el número de muestras. Ningún modelo se descarga ni se inicia, y la muestra no es una referencia de hardware.

Para grabar un servidor local que ya está en ejecución, ejecuta desde el espacio de trabajo terminado:

```bash
python3 record.py samples/cases.json --endpoint http://127.0.0.1:11434/v1/chat/completions --model YOUR_INSTALLED_MODEL --revision YOUR_MODEL_REVISION --hardware YOUR_HARDWARE --output measured.json
python3 cli.py measured.json --baseline samples/input.json --output compared.json
```

El comando de comparación rechaza a propósito etiquetas de conjunto de datos distintas. Compara contra una grabación previa de los mismos casos al evaluar un cambio de modelo.

## Etapas

1. [Valida los registros de predicciones](stages/01-validate-predictions/docs/en.md)
2. [Mide la exactitud normalizada por respuesta exacta](stages/02-measure-accuracy/docs/en.md)
3. [Mide la calibración de la confianza](stages/03-measure-calibration/docs/en.md)
4. [Publica exactitud y latencia juntas](stages/04-publish-scorecard/docs/en.md)


## Referencias principales

[Referencia del mecanismo y de la API](https://docs.python.org/3/library/statistics.html)

## Lee grabaciones portables

Usa `--predictions predictions.jsonl --labels labels.jsonl --manifest manifest.json` en lugar del archivo de entrada único. Las filas de predicción contienen id, answer, confidence y latency_ms. Las filas de etiqueta contienen id y expected; el manifiesto contiene model, model_revision, prompt_revision, hardware y confidence_method.

Añade `--dataset-audit /path/split-audit.json` para exigir el recibo usable del Auditor de particiones de conjuntos de datos y los ids de prueba coincidentes. El dataset_audit_sha256 devuelto registra qué auditoría se consumió. Las etiquetas y las predicciones pueden cambiar de forma independiente, así que ambas comprobaciones importan.
