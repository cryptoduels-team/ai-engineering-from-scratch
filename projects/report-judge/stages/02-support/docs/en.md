# Comprueba la evidencia antes de promediar puntuaciones

**Etapa 2 de 4.** Python. Calcula unas 2 horas.

Trata la evidencia ausente como un fallo categórico antes de calcular el solapamiento. Las comprobaciones de números y negación detectan casos en los que el solapamiento de palabras premiaría una afirmación contradictoria. La puntuación de solapamiento es una heurística inspeccionable; no es un detector de verdad y puede rechazar buenas paráfrasis.

```figure
pj-report-judge-2
```

## Alcance de la implementación

```python
def support(claim, source):
    raise NotImplementedError("Implement the stage contract")
```

Referencia principal: [Reference 1](https://www.rfc-editor.org/rfc/rfc8259).

## Caso resuelto de Orchard

Antes de programar, repasa las [estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y la [generación aumentada por recuperación](../../../../../phases/11-llm-engineering/06-rag/docs/en.md). Completa primero la [etapa 1](../../01-claims/docs/en.md).

El solapamiento de palabras pierde las relaciones. La afirmación "Bob defeated Alice" comparte todas las palabras con "Alice defeated Bob" pero invierte quién hizo qué. Rechaza la discordancia de orden para revisión humana; no etiquetes esta comprobación como comprensión semántica.

```text
source: Alice defeated Bob
claim: Bob defeated Alice
word overlap=1; order check=false
result: order_requires_review
```

## Construye y revisa el resultado

Compara los tokens de contenido ordenados solo después de las protecciones de negación y números. Esta regla conservadora puede rechazar paráfrasis válidas, así que mantén visible el motivo.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py report-judge --stage 2 --path learning-artifacts/report-judge
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

Escribe una paráfrasis verdadera que tu regla léxica rechace. ¿Qué evidencia necesitaría una persona para resolverla?
