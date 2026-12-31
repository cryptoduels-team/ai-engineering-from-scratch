# Dialogue State Tracking

> «Quiero un restaurante barato en el norte... mejor ponlo a precio moderado... y añade italiano.» Tres turnos, tres actualizaciones de estado. DST mantiene sincronizado el diccionario de slot-valor para que la reserva funcione.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 5 · 17 (Chatbots), Fase 5 · 20 (Salidas Estructuradas)
**Tiempo:** ~75 minutos

## El problema

En un sistema de diálogo orientado a tareas, el objetivo del usuario se codifica como un conjunto de pares slot-valor: `{cuisine: italian, area: north, price: moderate}`. Cada turno del usuario puede añadir, cambiar o eliminar un slot. El sistema debe leer toda la conversación y emitir el estado actual correctamente.

Si un solo slot está mal, el sistema reserva el restaurante equivocado, agenda el vuelo equivocado o carga la tarjeta equivocada. DST es la bisagra entre lo que el usuario dijo y lo que el backend ejecuta.

Por qué sigue siendo importante en 2026 a pesar de los LLM:

- Dominios sensibles al cumplimiento normativo (banca, salud, reserva de vuelos) requieren valores de slot deterministas, no generación libre.
- Los agentes con uso de herramientas siguen necesitando resolver los slots antes de llamar a las APIs.
- La corrección en múltiples turnos es más difícil de lo que parece: «en realidad no, hazlo para el jueves».

El pipeline moderno: conceptos clásicos de DST + extractores LLM + salvaguardas de salida estructurada.

## El concepto

![Seguimiento del diálogo: del historial a los campos y valores del estado](../assets/dst.svg)

**Estructura de la tarea.** Un esquema define dominios (restaurante, hotel, taxi) y sus slots (cuisine, area, price, people). Cada slot puede estar vacío, rellenarse con un valor de un conjunto cerrado (price: {cheap, moderate, expensive}) o contener un valor libre (name: «The Copper Kettle»).

**Dos formulaciones de DST.**

- **Clasificación.** Para cada par (slot, candidate_value), predecir sí/no. Funciona para slots de vocabulario cerrado. El estándar antes de 2020.
- **Generación.** Dado el diálogo, generar los valores de slot como texto libre. Funciona para slots de vocabulario abierto. La opción por defecto moderna.

**Métrica.** Joint Goal Accuracy (JGA) — la fracción de turnos en los que *todos* los slots son correctos. Todo o nada. El leaderboard de MultiWOZ 2.4 llega a un máximo de unos 83% en 2026.

**Arquitecturas.**

1. **Basado en reglas (regex de slots + palabras clave).** Baseline fuerte para dominios reducidos. Depurable.
2. **TripPy / BERT-DST.** Generación basada en copia con codificación BERT. El estándar pre-LLM.
3. **LDST (LLaMA + LoRA).** LLM ajustado por instrucciones con prompting de dominio-slot. Alcanza calidad de nivel ChatGPT en MultiWOZ 2.4.
4. **Sin ontología (2024–26).** Se omite el esquema; genera nombres y valores de slot directamente. Maneja dominios abiertos.
5. **Prompt + salida estructurada (2024–26).** LLM con esquema Pydantic + decodificación restringida. 5 líneas de código, listo para producción.

### Los modos de fallo clásicos

- **Correferencia entre turnos.** «Sigamos con la primera opción.» Hay que resolver a qué opción se refiere.
- **Sobrescribir vs añadir.** El usuario dice «añade italiano». ¿Reemplazas cuisine o añades?
- **Confirmaciones implícitas.** «Vale, genial»: ¿eso aceptó la reserva ofrecida?
- **Corrección.** «En realidad, ponlo a las 7 p. m.» Debe actualizar la hora sin borrar los demás slots.
- **Correferencia con una intervención previa del sistema.** «Sí, esa.» ¿Cuál es «esa»?

```figure
n5-slot-tracker
```

## Constrúyelo

### Paso 1: extractor de slots basado en reglas

Consulta `code/main.py`. Regex + diccionarios de sinónimos cubren el 70% de los enunciados canónicos en dominios reducidos:

```python
CUISINE_SYNONYMS = {
    "italian": ["italian", "pasta", "pizza", "italy"],
    "chinese": ["chinese", "chow mein", "noodles"],
}


def extract_cuisine(utterance):
    for canonical, synonyms in CUISINE_SYNONYMS.items():
        if any(syn in utterance.lower() for syn in synonyms):
            return canonical
    return None
```

Frágil fuera del vocabulario canónico. Funciona para confirmaciones deterministas de slots.

### Paso 2: bucle de actualización de estado

```python
def update_state(state, utterance):
    new_state = dict(state)
    for slot, extractor in SLOT_EXTRACTORS.items():
        value = extractor(utterance)
        if value is not None:
            new_state[slot] = value
    for slot in NEGATION_CLEARS:
        if is_negated(utterance, slot):
            new_state[slot] = None
    return new_state
```

Tres invariantes:

- Nunca reinicies un slot que el usuario no haya tocado.
- Una negación explícita («olvídate del cuisine») debe vaciar el slot.
- Una corrección del usuario («en realidad...») debe sobrescribir, no añadir.

### Paso 3: DST impulsado por LLM con salida estructurada

```python
from pydantic import BaseModel
from typing import Literal, Optional
import instructor

class RestaurantState(BaseModel):
    cuisine: Optional[Literal["italian", "chinese", "indian", "thai", "any"]] = None
    area: Optional[Literal["north", "south", "east", "west", "center"]] = None
    price: Optional[Literal["cheap", "moderate", "expensive"]] = None
    people: Optional[int] = None
    day: Optional[str] = None


def llm_dst(history, llm):
    prompt = f"""You track the slot values of a restaurant booking across turns.
Dialogue so far:
{render(history)}

Update the state based on the latest user turn. Output only the JSON state."""
    return llm(prompt, response_model=RestaurantState)
```

Instructor + Pydantic garantiza un objeto de estado válido. Sin regex, sin desajustes de esquema, sin slots alucinados.

### Paso 4: evaluación con JGA

```python
def joint_goal_accuracy(predicted_states, gold_states):
    correct = sum(1 for p, g in zip(predicted_states, gold_states) if p == g)
    return correct / len(predicted_states)
```

Calibra: ¿en qué fracción de turnos acierta el sistema con TODOS los slots? Para MultiWOZ 2.4, los mejores sistemas de 2026: 80-83%. Tu sistema dentro de tu dominio debería superar esa cifra sobre tu vocabulario reducido; si no, el baseline con LLM te ganará.

### Paso 5: gestión de correcciones

```python
CORRECTION_CUES = {"actually", "no wait", "on second thought", "change that to"}


def is_correction(utterance):
    return any(cue in utterance.lower() for cue in CORRECTION_CUES)
```

Ante una corrección detectada, sobrescribe el último slot actualizado en lugar de añadir. Es difícil de acertar sin ayuda de un LLM. El patrón moderno: dejar siempre que el LLM regenere el estado completo a partir del historial en vez de actualizar incrementalmente — así las correcciones se manejan de forma natural.

## Errores comunes

- **Coste de la regeneración con historial completo.** Dejar que el LLM regenere el estado en cada turno cuesta $O(n^2)$ tokens en total. Limita el historial o resume los turnos más antiguos.
- **Deriva del esquema.** Añadir slots nuevos a posteriori rompe los datos de entrenamiento antiguos. Versiona tu esquema.
- **Sensibilidad a mayúsculas.** «Italian» vs «italian» vs «ITALIAN» — normaliza en todas partes.
- **Herencia implícita.** Si el usuario especificó antes «para 4 personas», una nueva petición para otra hora no debe borrar people. Pasa siempre el historial completo.
- **Valor libre vs conjunto cerrado.** Nombres, horas y direcciones necesitan slots de valor libre; cuisine y area son conjuntos cerrados. Mezcla ambos en el esquema.

## Úsalo

El stack de 2026:

| Situación | Enfoque |
|-----------|----------|
| Dominio reducido (uno o dos intents) | Basado en reglas + regex |
| Dominio amplio, con datos etiquetados | LDST (LLaMA + LoRA sobre datos tipo MultiWOZ) |
| Dominio amplio, sin etiquetas, listo para producción | LLM + Instructor + esquema Pydantic |
| Hablado / voz | ASR + normalizador + LLM-DST |
| Flujo de reserva multidominio | LLM guiado por esquema con modelos Pydantic por dominio |
| Sensible al cumplimiento normativo | Basado en reglas como principal, fallback LLM con flujo de confirmación |

## Entrégalo

Guarda como `outputs/skill-dst-designer.md`:

```markdown
---
name: dst-designer
description: Diseña un rastreador de estado de diálogo: esquema, extractor, política de actualización y evaluación.
version: 1.0.0
phase: 5
lesson: 29
tags: [nlp, dialogue, task-oriented]
---

Dado un caso de uso (dominio, idiomas, apertura del vocabulario, necesidades de cumplimiento), devuelves:

1. Esquema. Lista de dominios, slots por dominio, vocabulario abierto frente a cerrado por slot.
2. Extractor. Basado en reglas / seq2seq / LLM con Pydantic. Motivo.
3. Política de actualización. Regenerar todo el estado / incremental; manejo de correcciones; manejo de la negación.
4. Evaluación. Exactitud conjunta de objetivos en un conjunto reservado de diálogos, precisión/exhaustividad por slot, confusión en el slot más difícil.
5. Flujo de confirmación. Cuándo pedir explícitamente confirmación al usuario (acciones destructivas, extracciones de baja confianza).

Rechaza DST solo con LLM para slots sensibles al cumplimiento sin una comprobación secundaria basada en reglas. Rechaza cualquier DST que no pueda revertir un slot ante una corrección del usuario. Señala los esquemas sin etiquetas de versión.
```

## Ejercicios

1. **Fácil.** Construye el rastreador de estado basado en reglas en `code/main.py` para 3 slots (cuisine, area, price). Pruébalo con 10 diálogos creados a mano. Mide el JGA.
2. **Medio.** El mismo dataset con Instructor + Pydantic + un LLM pequeño. Compara el JGA. Inspecciona los turnos más difíciles.
3. **Difícil.** Implementa ambos y enruta: basado en reglas como principal, con fallback LLM cuando el enfoque de reglas emita <2 slots con confianza. Mide el JGA combinado y el coste de inferencia por turno.

## Términos clave

| Término | Lo que la gente dice | Lo que significa realmente |
|------|-----------------|-----------------------|
| DST | Dialogue State Tracking | Mantener el diccionario de slot-valor a lo largo de los turnos del diálogo. |
| Slot | Unidad de intención del usuario | Parámetro con nombre que el backend necesita (cuisine, date). |
| Dominio | El área de la tarea | Restaurante, hotel, taxi — conjuntos de slots. |
| JGA | Joint Goal Accuracy | Fracción de turnos en los que todos los slots son correctos. Todo o nada. |
| MultiWOZ | El benchmark | Dataset WOZ multidominio; evaluación estándar de DST. |
| DST sin ontología | Sin esquema | Generar nombres y valores de slot directamente, sin lista fija. |
| Corrección | «En realidad...» | Turno que sobrescribe un slot rellenado previamente. |

## Lecturas adicionales

- [Budzianowski et al. (2018). MultiWOZ — A Large-Scale Multi-Domain Wizard-of-Oz](https://arxiv.org/abs/1810.00278) — el benchmark canónico.
- [Feng et al. (2023). Towards LLM-driven Dialogue State Tracking (LDST)](https://arxiv.org/abs/2310.14970) — instruction tuning con LLaMA + LoRA para DST.
- [Heck et al. (2020). TripPy — A Triple Copy Strategy for Value Independent Neural Dialog State Tracking](https://arxiv.org/abs/2005.02877) — el caballo de batalla de DST basado en copia.
- [King, Flanigan (2024). Unsupervised End-to-End Task-Oriented Dialogue with LLMs](https://arxiv.org/abs/2404.10753) — TOD no supervisado basado en EM.
- [MultiWOZ leaderboard](https://github.com/budzianowski/multiwoz) — resultados canónicos de DST.