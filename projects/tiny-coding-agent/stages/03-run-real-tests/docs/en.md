# Ejecuta pruebas reales mediante un único comando permitido

**Etapa 3 de 4.** Python. Planifica unas 2 horas.

La herramienta de pruebas es dueña de su `argv`. El texto del modelo nunca se convierte en un comando de shell. Ejecuta el intérprete actual de Python con descubrimiento de `unittest`, desactiva la entrada estándar interactiva, captura la salida y aplica un tiempo límite.

Una ejecución con cero pruebas o una suite con pruebas omitidas es un fallo aunque `unittest` termine con código cero. Lee el resumen final de `unittest` en la salida de error; el texto que un fixture imprime en la salida estándar no es evidencia del ejecutor. La herramienta ejecuta Python confiable, así que el confinamiento de rutas por sí solo no es una frontera de seguridad del sistema operativo.

```figure
pj-tiny-coding-agent-3
```

Referencia principal: [Referencia técnica principal](https://docs.python.org/3/library/subprocess.html).

## Caso Orchard resuelto

Antes de programar, repasa [Estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y [El bucle del agente](../../../../../phases/14-agent-engineering/01-the-agent-loop/docs/en.md). Completa primero la [etapa 2](../../02-apply-exact-patches/docs/en.md).

Ejecuta la suite real de `unittest` antes de afirmar una reparación. En el ejemplo original del cesto, `total(7,3)` devuelve 10 en lugar de 21; `total(7,0)` devuelve 7 en lugar de 0. Ambos fallos deberían desaparecer después del parche.

```text
before: 2 failed assertions
after: 2 executed tests, OK
zero tests or skipped tests -> not success
```

## Construye e inspecciona

Lee el resumen final de `unittest` en la salida de error y exige un conteo positivo de pruebas ejecutadas. En POSIX, detén el grupo de procesos cuando vence el plazo de la prueba.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py tiny-coding-agent --stage 3 --path learning-artifacts/tiny-coding-agent
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Investiga a continuación

¿Por qué una línea impresa `Ran 999 tests` no debe contar como evidencia de pruebas?
