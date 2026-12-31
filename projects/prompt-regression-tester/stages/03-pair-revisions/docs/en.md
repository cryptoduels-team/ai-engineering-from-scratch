# Compara los mismos casos entre revisiones

**Etapa 3 de 4.** Python. Planifica unas 2 horas.

Un promedio puede ocultar una regresión grave. Empareja las revisiones por id de caso y etiqueta cada una como mejorado, con regresión, aprobado estable o fallido estable. Un nuevo éxito no debe cancelar un comportamiento requerido que se perdió.

Usa la misma lista de casos para ambas revisiones. Las claves extra de la casete se ignoran y las claves faltantes fallan. Esto te permite comparar revisiones aunque un trabajo de grabación esté incompleto sin fabricar un resultado.

```figure
pj-prompt-regression-tester-3
```

Referencia principal: [Referencia técnica principal](https://docs.python.org/3/library/difflib.html).

## Caso Orchard resuelto

Antes de programar, repasa [Estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y [Salidas estructuradas](../../../../../phases/11-llm-engineering/03-structured-outputs/docs/en.md). Completa primero la [etapa 2](../../02-score-recordings/docs/en.md).

La revisión candidata corrige la atribución de fuente pero reemplaza el JSON legible por máquina por prosa amigable. Empareja los ids de caso antes de calcular el promedio: una mejora no repara otra interfaz rota.

```text
format-json: pass -> fail = regressed
source-link: fail -> pass = improved
aggregate pass rate: unchanged
```

## Construye e inspecciona

Conserva el modelo, la configuración y el hash del caso junto a las respuestas. La CLI rechaza un modelo o configuración cambiados salvo que permitas explícitamente ese experimento.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py prompt-regression-tester --stage 3 --path learning-artifacts/prompt-regression-tester
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Investiga a continuación

¿Cómo explicarías una tasa de aprobación plana a quien consume el JSON?
