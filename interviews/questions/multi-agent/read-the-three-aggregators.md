---
id: read-the-three-aggregators
title: Read the vote aggregators and find the blind spot
card: multi-agent
kind: code-reading
level: 3
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [coding, debugging]
tags: [consensus, plurality, semantic-clustering, code-reading, monoculture]
minutes: 12
lessons: [phases/16-multi-agent-and-swarms/14-consensus-and-bft, phases/16-multi-agent-and-swarms/13-shared-memory-blackboard]
manuals: []
practice: []
cheatsheet: [multi-agent]
related: [multi-agent/three-copies-of-one-model-voted]
updated: 2026-11-03
---

Lee el clustering y el agregador de pluralidad de la lección de consenso. Cinco agents votan un porcentaje de un estudio. Tres agents que comparten un base model responden `42%`, y dos agents responden `4.2%`. Cada uno de los dos es más confiado que cualquiera de los tres, pero los tres aun así llevan más confianza en total. Di qué regresa el plurality, qué regresa el agregador que pondera cada voto por su confianza, y qué hace la canonicalización con la respuesta `4.2 percent`.

```python
@dataclass
class Vote:
    agent: str
    answer: str
    confidence: float

    def canonical(self) -> str:
        return "".join(c for c in self.answer.lower().strip() if c.isalnum() or c == "." or c == "%")


def plurality(votes: list[Vote]) -> tuple[str, dict[str, int]]:
    counts: dict[str, int] = {}
    rep: dict[str, str] = {}
    for v in votes:
        key = v.canonical()
        counts[key] = counts.get(key, 0) + 1
        rep.setdefault(key, v.answer)
    winner_key = max(counts, key=counts.get)
    return rep[winner_key], counts
```

## Respuesta corta

Plurality cuenta tres votos por `42%` y dos por `4.2%` y regresa la respuesta equivocada, porque cuenta cabezas y el cluster equivocado tiene más cabezas. El agregador ponderado por confianza suma confianza por cluster y compara la porción del cluster top con un umbral. El cluster equivocado tiene la suma más grande, así que con un umbral de 0.5 también regresa `42%`, y con un umbral más alto puede no regresar ganador. La canonicalización conserva letras, dígitos, puntos y signos de porcentaje, así que `4.2 percent` se vuelve `4.2percent` y cae en un cluster distinto de `4.2%`, lo cual divide los votos de la respuesta correcta.

## Respuesta completa

### Qué hace el código

`canonical` pasa la respuesta a minúsculas, recorta los extremos, y conserva alfanuméricos, el punto y el signo de porcentaje. Es el clustering semántico aproximado de la lección. `plurality` arma un conteo por llave canónica, conserva la primera respuesta original por llave como su representante, y regresa la llave con más votos.

### El caso de monocultura

| Agregador | Regla | Resultado aquí |
|---|---|---|
| Plurality | Más votos | Equivocado, porque tres votos correlacionados le ganan a dos |
| Ponderado por confianza | Suma de confianza por cluster, el cluster top debe pasar una porción umbral | Equivocado, porque los tres votos llevan más confianza total, o ninguno cuando la porción está bajo el umbral |
| Estilo mediana geométrica | Pontúa cada cluster por su tamaño y qué tan ajustadas están sus confianzas | Equivocado, porque el cluster de tres es más grande y sus confianzas también están ajustadas |

El takeaway de la propia lección es el límite: ningún agregador resuelve un cluster equivocado que es a la vez más grande y más confiado que el correcto. Ese caso necesita diversidad de modelos o verificación, no un mejor voto.

### El punto ciego de la canonicalización

Dos agents que quieren el mismo valor pueden caer en dos clusters. `4.2%` y `4.2 percent` difieren tras la canonicalización, y `four point two percent` también. Cada división en el cluster correcto ayuda al equivocado. En producción, canonicaliza los números con sus unidades en una forma, o agrupa por similitud de embedding, y deja la llave canónica junto a la respuesta original en el log para que un revisor vea cuándo ocurrió una división.

### De dónde salen los dos porcentajes

Los valores del escenario son los números de memory poisoning de la lección de memoria compartida: una página dice 4.2 por ciento y un agent de retrieval escribe 42 por ciento. La lección de consenso los reutiliza para que el voto sea sobre un claim con fuente conocida, que es también lo que hace posible un verifier después del voto.

### Lo que el código de plurality no puede ver

No tiene idea de qué agents comparten un base model, ni confianza, ni fuente. Regresa la respuesta con más votos y no comprueba si los votantes son independientes o exactos. La independencia hace más probable una mayoría correcta pero no la garantiza, y los tres agents del enunciado comparten un base model, así que sus errores están correlacionados.

## Seguimientos

- **Nivel 3:** ¿Por qué `plurality` conserva `rep`? Esperado: para poder regresar el texto de la respuesta original para la llave ganadora, ya que la llave canónica es una forma de comparación y no una respuesta para mostrar.
- **Nivel 3:** Ningún cluster alcanza la porción umbral en el voto ponderado. ¿Cuál es el resultado? Esperado: ningún ganador, con los pesos, para que quien llama reintenta o escala en vez de aceptar una mayoría débil.
- **Nivel 4:** El caso de sicofancia: dos agents copian la primera respuesta que vieron con baja confianza. ¿Cuál agregador lo atrapa y por qué? Esperado: el ponderado por confianza, porque los copistas llevan poco peso, mientras que plurality los cuenta como votos completos.
- **Nivel 4:** ¿Cómo probarías un reemplazo de `canonical`? Esperado: una tabla de pares de respuestas que deben clusterizar juntas y pares que no, incluyendo variantes de unidades y números escritos con letras, corrida como test unitario.

## Respuestas incorrectas

- "Plurality está bien mientras haya al menos cinco agents." Tres agents sobre un modelo son una mayoría a cualquier tamaño mientras sean más de la mitad, y el conteo nunca ve la correlación.
- "La canonicalización es suficiente porque maneja mayúsculas y espacios." Divide `4.2%` de `4.2 percent`, y cada división en el cluster correcto es un voto para el equivocado.
- "Más confianza significa respuesta más correcta, así que pondera por eso y listo." Ponderar ayuda contra la conformidad de baja confianza y no hace nada cuando el cluster equivocado también es el confiado.

## Enseñado en

La [lección de consenso y tolerancia a fallos](../../../phases/16-multi-agent-and-swarms/14-consensus-and-bft/) envía estos agregadores, y la [lección de memoria compartida](../../../phases/16-multi-agent-and-swarms/13-shared-memory-blackboard/) es la fuente de ambos porcentajes.