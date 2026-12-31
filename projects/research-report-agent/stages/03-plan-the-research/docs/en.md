# Planifica la investigación

> Una pregunta esconde varias. Divídela antes de buscar y haz que el modelo sea opcional.

**Tipo:** Construcción
**Lenguajes:** Python
**Etapa:** 3 de 7 (core)
**Tiempo:** ~2 horas

## Qué vas a construir

- `report_agent/planner.py`: `plan_research(question, model=None)` devuelve un `Plan` con una lista de `Facet`. Cada facet tiene un id, una etiqueta para el encabezado del informe, una subpregunta y palabras clave.
- `report_agent/model.py`: un protocolo `Model`, un `ReplayModel` que responde desde una cassette grabada y un `LiveModel` que puedes apuntar a cualquier endpoint compatible con chat-completions cuando quieras.

## Por qué importa

"¿Por qué los contenedores son un aislamiento débil para el código de un agente?" son en realidad cuatro preguntas: qué es un contenedor, cómo funciona, dónde falla y cuándo usar otra cosa. Un plan nombra estos requisitos de cobertura separados antes de empezar la recuperación. Cada facet se convierte más adelante en una sección del informe, así que la traza puede revelar qué ángulo se quedó sin evidencia.

Planificar es también el primer lugar donde entra un modelo en este proyecto, lo que plantea dos problemas de ingeniería que encuentras en todo agente real:

1. **Las pruebas no deben llamar a un modelo en vivo.** Serían lentas, costarían dinero y darían respuestas distintas en cada ejecución.
2. **La salida del modelo es entrada no confiable.** Una respuesta puede ser charlatana, truncada o JSON inválido. El pipeline debe seguir funcionando.

## Primero el planificador de reglas

El planificador por defecto usa cuatro plantillas:

| Etiqueta | Subpregunta | Palabras clave extra |
|---|---|---|
| Visión general | ¿Qué es {subject}? | ninguna |
| Cómo funciona | ¿Cómo funciona {subject}? | works, uses, runs |
| Riesgos y límites | ¿Cuáles son los riesgos y límites de {subject}? | risk, attack, escape, weakness, cost |
| Cuándo usarlo | ¿Cuándo deberían los equipos usar {subject}? | use, teams, tradeoff, overhead |

El subject es la pregunta sin sus palabras interrogativas iniciales. Las palabras clave son los tokens de la pregunta más las extras. Es simple, determinista y te da una línea base que superar.

## Grabar y reproducir

Una cassette es un archivo JSON de llamadas grabadas:

```json
{"entries": [{"purpose": "plan", "prompt": "You plan research...", "response": "{\"facets\": [...]}"}]}
```

`ReplayModel` busca `prompt_key(purpose, prompt)`, un sha256 del prompt exacto. Si el prompt cambia en un solo carácter, la búsqueda falla y lanza `CassetteMiss`. Esa estrictez es lo importante: un prompt cambiado es un experimento cambiado, y debes volver a grabarlo a propósito.

## Respaldo ante una salida incorrecta

```python
try:
    raw = model.complete(build_planner_prompt(question), purpose="plan")
    return Plan(question, parse_model_facets(raw, max_facets), source="model")
except (KeyError, ValueError, TypeError, AttributeError) as error:
    return Plan(question, rule_plan(question), source="rules-fallback", notes=[...])
```

`plan.source` registra qué camino se ejecutó. La traza de la etapa 6 lo mostrará, así que puedes contar cuántas veces se rechazó el plan del modelo.

```figure
pj-rra-plan-facets
```

## Sigue el mecanismo

La clave de reproducción incluye el propósito y el hash exacto del prompt. Mantener el propósito separado evita que un mismo prompt coincida por accidente con otra operación. Un respaldo debe registrar también por qué ocurrió; de lo contrario, una ejecución verde puede dejar de ejercitar la planificación con modelo sin que nadie lo note.

## Tu tarea

```python
# model.py
class ReplayModel:
    def __init__(self, cassette_path): ...
    def complete(self, prompt, *, purpose) -> str: ...

# planner.py
class Facet:
    def query(self) -> str: ...
def subject_of(question) -> str: ...
def rule_plan(question, max_facets=4) -> list[Facet]: ...
def parse_model_facets(raw, max_facets) -> list[Facet]: ...
def plan_research(question, model=None, max_facets=4) -> Plan: ...
```

`build_planner_prompt` ya está escrito. No lo cambies, o la cassette grabada deja de coincidir.

## Ejecuta las pruebas

```bash
python3 scripts/project_test.py research-report-agent --stage 3 --path my-report-agent
```

La cassette en `fixtures/cassettes/planner.json` contiene un plan grabado bueno y una respuesta charlatana que no es JSON. Tu planificador debe usar el primero y recurrir al respaldo con la segunda.

## Resultado esperado

La etapa 3 supera 9 pruebas de Python y todas las etapas anteriores siguen pasando. La pregunta de la denylist grabada devuelve `source="model"` con 3 facets. Una respuesta charlatana y una cassette ausente producen ambas `source="rules-fallback"` con una nota que lo explica.

## Comprueba tu razonamiento

1. ¿Por qué indexar la cassette por un hash del prompt completo en lugar de por la pregunta?
2. ¿Qué debería ocurrir cuando el modelo devuelve JSON válido con una lista `facets` vacía?
3. ¿Dónde registrarías `plan.notes` en producción?

## Para ir más lejos

- Configura `RRA_LLM_BASE_URL`, `RRA_LLM_MODEL` y `RRA_LLM_API_KEY`, pasa `LiveModel()` a `plan_research` y compara sus facets con las del planificador de reglas.
- Escribe un `RecordingModel` que envuelva a `LiveModel` y añada cada llamada a una cassette, para que una ejecución en vivo se convierta en un fixture de prueba.

## Caso resuelto de Orchard

Antes de programar, repasa las [estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y la [generación aumentada por recuperación](../../../../../phases/11-llm-engineering/06-rag/docs/en.md). Completa primero la [etapa 2](../../02-extract-snippets/docs/en.md).

Elige explícitamente reglas, una cassette grabada o un planificador en vivo. Solo la planificación llama al modelo opcional; la escritura sigue organizando las oraciones recuperadas de la fuente. La traza registra si la planificación usó reglas, salida del modelo o el respaldo.

```text
--model rules -> deterministic facets
--model replay --cassette planner.json -> exact prompt lookup
invalid facet JSON -> rules-fallback
```

## Construye y revisa el resultado

Mantén juntos el resumen del prompt y el propósito en la búsqueda de la cassette. Valida la forma de la respuesta antes de construir los facets.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py research-report-agent --stage 3 --path learning-artifacts/research-report-agent
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Por qué un fallo de un modelo en vivo no debería etiquetarse mal como una ejecución offline verificada?
