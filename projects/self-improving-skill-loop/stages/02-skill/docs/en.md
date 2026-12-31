# Ejecuta y puntúa una skill de enrutamiento transparente

**Etapa 2 de 4.** Python. Calcula unas 2 horas.

Una skill de enrutamiento es una lista ordenada de conjunciones. Que coincidan todos los términos hace que las reglas de varias palabras sean más específicas que un saco de palabras clave independientes, y el orden de primera coincidencia forma parte del contrato. La evaluación guarda la etiqueta predicha y la esperada por caso para que un agregado no oculte quién empeoró.

```figure
pj-self-improving-skill-loop-2
```

## Alcance de la implementación

```python
def route(text,rules,default='unknown'):
    raise NotImplementedError("Implement the stage contract")
```

Referencia principal: [Referencia 1](https://docs.python.org/3/library/hashlib.html).

## Caso resuelto de Orchard

Antes de codificar, revisa [Estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y [Evaluación de modelos](../../../../../phases/02-ml-fundamentals/09-model-evaluation/docs/en.md). Completa primero la [etapa 1](../../01-dataset/docs/en.md).

La skill de enrutamiento es una lista ordenada transparente. Una regla exige todos los términos y gana la primera regla que coincide. Registra cada par esperado/predicho antes de calcular la exactitud para que los errores puedan guiar una propuesta.

```text
rule terms=[password,reset], label=access
"password reset expired" -> access
"password rejected" -> unknown
```

## Construye y revisa el resultado

Normaliza las palabras de entrada una sola vez. Los conjuntos de términos vacíos nunca deben convertirse en reglas que coinciden con todo.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py self-improving-skill-loop --stage 2 --path learning-artifacts/self-improving-skill-loop
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Qué pasa cuando una regla amplia temprana tapa una regla más precisa posterior?
