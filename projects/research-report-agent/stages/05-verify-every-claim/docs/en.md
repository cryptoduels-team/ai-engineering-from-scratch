# Verifica cada afirmación

> Una cita es una afirmación sobre una afirmación. Compruébala y deja que el arnés decida cuándo la ejecución ha terminado.

**Tipo:** Construcción
**Lenguajes:** Python
**Etapa:** 5 de 7 (core)
**Tiempo:** ~2 horas

## Qué vas a construir

`report_agent/critic.py`:

- `support_score(sentence, snippet_text)` devuelve una puntuación y un motivo.
- `review(markdown, snippets)` devuelve un `Verdict` por oración.
- `apply_verdicts(report, verdicts)` descarta las oraciones no respaldadas.
- `Budget` limita pasos y tokens, y `decide_state` elige el estado terminal: `completed`, `needs_review` o `failed`.

## Por qué importa

Tu escritor de la etapa 4 es honesto porque copia. En el momento en que un modelo redacta la prosa, las citas se desvían: se cambia un nombre, desaparece un "not", cambia un número o un fragmento real se adjunta a una afirmación que nunca hizo. Una segunda pasada comprueba la evidencia citada con independencia del escritor. Un marcador que resuelve a una fuente es una garantía sintáctica; el respaldo de la fuente es un juicio aparte.

El archivo de fixtures público versionado `heldout/poisoned_drafts.json` contiene borradores con cada uno de estos ataques, además de paráfrasis fieles que deben pasar. El nombre antiguo de la carpeta no convierte estas pruebas en ocultas. Tu crítico tiene que detectar las primeras sin marcar las segundas.

## Respaldo, en tres reglas

```python
def support_score(sentence, snippet_text):
    # 1. Los nombres y las cifras deben aparecer en la fuente.
    # 2. Las palabras que expresan negación deben coincidir.
    # 3. En los demás casos, calcula la proporción de tokens de contenido de la afirmación que aparecen en la fuente.
```

| Ataque | Regla que lo detecta |
|---|---|
| "The Hypervisor component intercepts system calls" citado a una oración sobre el interceptor | Hypervisor es un término estricto ausente en la fuente |
| "Denylists are a security boundary" citado a "Denylists are not a security boundary." | la negación difiere |
| "allows 5 destinations" citado a "allows 10 destinations" | falta el número 5 |
| Un fragmento real adjunto a una afirmación no relacionada | solapamiento bajo o falta de coincidencia en la negación |
| Una oración sin marcador, o un marcador a `S9` | uncited o dangling |

Los términos estrictos son palabras con dígitos, palabras con una mayúscula después de la primera letra (`microVMs`) y palabras capitalizadas después de la primera posición. Las comprobaciones léxicas son rudimentarias, pero rápidas, gratuitas y explicables. También fijan el listón que un juez basado en modelo tiene que superar.

## Presupuestos y estados terminales

El modelo nunca decide cuándo termina la ejecución. Lo decide el arnés:

```python
budget = Budget(max_steps=50, max_tokens=20000)
budget.charge("plan", estimate_tokens(question))   # raises BudgetExceeded when over
```

| Estado | Cuándo |
|---|---|
| `completed` | todas las oraciones están respaldadas |
| `needs_review` | se descartaron algunas oraciones |
| `failed` | se agotó el presupuesto, o no se respaldó nada |

Una ejecución que dice `needs_review` no es un fallo. Es un informe que dice a una persona exactamente dónde mirar.

```figure
pj-rra-critic
```

## Sigue el mecanismo

El solapamiento léxico es una heurística, no un modelo de implicación. Una fuente falsa copiada puede pasar, y una paráfrasis fiel puede fallar. Guarda la puntuación, el umbral y el motivo del rechazo en cada veredicto, para que un juez semántico posterior se pueda comparar con esta línea base en lugar de reemplazarla en silencio.

## Tu tarea

```python
class Budget:
    def __init__(self, max_steps=50, max_tokens=20000): ...
    def charge(self, step, tokens=0): ...
def strict_terms(sentence) -> set[str]: ...
def support_score(sentence, snippet_text) -> tuple[float, str]: ...
def review(markdown, snippets, threshold=0.6) -> list[Verdict]: ...
def decide_state(verdicts, budget_exceeded=False) -> str: ...
def apply_verdicts(report, verdicts) -> Report: ...
```

`snippets` puede asignar ids a objetos `Snippet` o a cadenas simples. `snippet_text()` gestiona ambos casos.

## Ejecuta las pruebas

```bash
python3 scripts/project_test.py research-report-agent --stage 5 --path my-report-agent
```

## Resultado esperado

La etapa 5 supera 9 pruebas de Python y todas las etapas anteriores siguen pasando. Los seis borradores envenenados reciben sus secuencias de veredictos esperadas. Los intercambios de entidades, los cambios de números, los cambios de negación y los marcadores colgantes se rechazan; las paráfrasis fieles pasan. Un presupuesto de dos pasos se detiene antes del tercer cargo.

## Comprueba tu razonamiento

1. Tu escritor copia fragmentos. ¿Por qué construir un crítico entonces?
2. Encuentra una paráfrasis que tu crítico rechace por error. ¿Qué haría mejor un juez de modelo y a qué coste?
3. ¿Por qué `needs_review` es más seguro que descartar oraciones en silencio e informar `completed`?

## Para ir más lejos

- Añade un juez de modelo detrás del protocolo `Model` para las oraciones cuya puntuación léxica cae entre 0.4 y 0.6, y registra sus respuestas en una cassette.
- Escribe tres borradores envenenados nuevos que engañen a tu crítico y luego corrige el crítico.

## Caso resuelto de Orchard

Antes de programar, repasa las [estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y la [generación aumentada por recuperación](../../../../../phases/11-llm-engineering/06-rag/docs/en.md). Completa primero la [etapa 4](../../04-write-with-citations/docs/en.md).

La verificación comprueba el respaldo léxico, los números y la negación bajo un presupuesto de trabajo finito. El crítico puede rechazar un tiempo límite cambiado, pero no puede probar que una fuente sea verdadera o esté vigente en el mundo real.

```text
source timeout=15; draft timeout=60 -> reject number
no evidence -> failed or needs_review according to verdict state
budget exhausted -> named terminal state
```

## Construye y revisa el resultado

Cobra el trabajo antes de empezar la siguiente operación. Conserva las afirmaciones rechazadas en la traza en lugar de borrar el motivo por el que un informe se acortó.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py research-report-agent --stage 5 --path learning-artifacts/research-report-agent
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Qué comprobación independiente añadirías antes de actuar sobre una recomendación de despliegue?
