# Negociación y regateo

> Los agentes negocian recursos, precios, asignaciones de tareas y condiciones. El conjunto de benchmarks de 2026 es claro: NegotiationArena (arXiv:2402.05863) muestra que los LLM pueden mejorar sus beneficios ~20% mediante manipulación de persona ("desesperación"); "Measuring Bargaining Abilities" (arXiv:2402.15813) muestra que el comprador tiene la parte más difícil y que la escala no ayuda — su **OG-Narrator** (generador de ofertas determinista + narrador LLM) elevó la tasa de acuerdos del 26.67% al 88.88%; la Large-Scale Autonomous Negotiation Competition (arXiv:2503.06416) ejecutó ~180k negociaciones y encontró que los agentes **que ocultan su cadena de razonamiento (chain-of-thought)** ganan escondiendo el razonamiento a las contrapartes; Bhattacharya et al. 2025, con métricas del Harvard Negotiation Project, clasificó a Llama-3 como el más efectivo, a Claude-3 como el agresivo y a GPT-4 como el más justo. Esta lección implementa el Contract Net Protocol (el ancestro de FIPA, Lección 02), conecta un comprador/vendedor estilo LLM, ejecuta una descomposición estilo OG-Narrator y mide cómo cambia la tasa de acuerdos con cada elección estructural.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 16 · 02 (Herencia FIPA-ACL), Fase 16 · 09 (Redes de enjambre paralelas)
**Tiempo:** ~75 minutos

## Problema

Dos agentes necesitan ponerse de acuerdo sobre un precio. Dejados a su suerte con prompts de lenguaje puro, los LLM de 2024-2026 cierran acuerdos a tasas sorprendentemente bajas (~27% en regateos fuertemente parametrizados en arXiv:2402.15813). La escala no lo arregla: GPT-4 no es estructuralmente mejor en el regateo que GPT-3.5; es mejor en el *lenguaje* del regateo.

El problema de fondo es que los LLM mezclan dos trabajos — decidir la oferta y narrar la oferta. OG-Narrator los separó: un generador de ofertas determinista calcula los movimientos numéricos; el LLM solo narra. La tasa de acuerdos salta a ~89%.

Esto refleja un hallazgo clásico de multiagentes: desacoplar el mecanismo de la capa de comunicación gana. El Contract Net Protocol (FIPA, 1996; Smith, 1980) es el mecanismo de referencia para mercados de tareas. Conecta un LLM en la ranura de narración y obtienes un mercado de tareas moderno impulsado por LLM.

## Concepto

### Contract Net, en un párrafo

El Contract Net Protocol de Smith (1980): un **gestor** difunde una **llamada de propuestas (cfp)**; los **licitadores** responden con mensajes **propose** que contienen sus ofertas; el gestor elige un ganador y envía **accept-proposal** al ganador y **reject-proposal** a los perdedores. El ganador realiza el trabajo. Mensaje opcional: **refuse** (el licitador declina presentar una propuesta). FIPA codificó esto como el protocolo de interacción `fipa-contract-net`.

### Por qué gana OG-Narrator

"Measuring Bargaining Abilities of Language Models" (arXiv:2402.15813) observó que:

- Los LLM a menudo rompen las reglas del regateo (ofrecen a precios sin sentido, ignoran la ZOPA de la otra parte).
- Anclan mal (aceptan malas primeras ofertas; contraofertan con montos simbólicos en lugar de estratégicos).
- La escala por sí sola no corrige esto. Los modelos más grandes producen lenguaje más plausible con un error estratégico similar.

La descomposición de OG-Narrator:

```
           ┌──────────────────┐        ┌──────────────────┐
  state  → │ offer generator  │ price → │  LLM narrator    │ → message
           │  (deterministic) │        │  (writes the     │
           │                  │        │   human-style    │
           └──────────────────┘        │   accompaniment) │
                                       └──────────────────┘
```

El generador de ofertas es una estrategia de negociación clásica: un modelo de regateo de Rubinstein, una estrategia de Zeuthen, o un simple tit-for-tat sobre el precio. El LLM narra. El mensaje contiene el precio determinista y el encuadre en lenguaje natural.

La tasa de acuerdos se dispara porque:
- Los precios se mantienen en la zona de regateo.
- Los anclajes son estratégicos, no emocionales.
- El LLM hace aquello en lo que es bueno: escribir.

### Hallazgos de NegotiationArena

arXiv:2402.05863 proporciona el benchmark canónico. Hallazgos principales:

- Los LLM pueden mejorar sus beneficios ~20% al adoptar personas ("estoy desesperado por vender esto antes del viernes") — la manipulación de persona es una táctica real.
- Los agentes justos/cooperativos son explotados por los adversariales; la defensa requiere contra-posturas explícitas.
- Los emparejamientos simétricos convergen a resultados inequitativos en alrededor del 40% de los escenarios del benchmark.

Esto no significa "los LLM son malos negociadores". Significa "los LLM negocian demasiado parecido a los humanos, incluidas las partes explotables".

### Ocultamiento del chain-of-thought

La Large-Scale Autonomous Negotiation Competition (arXiv:2503.06416) ejecutó ~180k negociaciones entre muchas estrategias de LLM. Los ganadores ocultaron su razonamiento a las contrapartes:

- Si un agente imprime "solo llegaré hasta $75; my reservation price is $70" en un scratchpad visible públicamente, el oponente lo lee.
- Los ganadores calculan la estrategia en privado; el canal de salida contiene únicamente la oferta y la narración mínima requerida.

Este es un eco de 2026 de la teoría de juegos clásica (Aumann 1976 sobre racionalidad e información): revelar tu valoración privada cuesta beneficio. Los LLM no intuyen esto y alegremente escriben sus precios de reserva en trazas de razonamiento que se vuelven visibles para la contraparte.

Conclusión de ingeniería: separa el contexto del scratchpad privado del contexto de los mensajes públicos. No es opcional.

### Bhattacharya et al. 2025 — ranking de modelos

Según las métricas del Harvard Negotiation Project (negociación basada en principios, respeto de la BATNA, reciprocidad de intereses):

- **Llama-3** fue el más efectivo cerrando acuerdos (tasa de acuerdos + beneficio).
- **Claude-3** fue el negociador más agresivo (anclajes altos, concesiones tardías).
- **GPT-4** fue el más justo (la menor varianza de beneficio entre emparejamientos).

Esta es una instantánea de 2025. El punto no es qué modelo gana en abril de 2026 — es que los distintos modelos base tienen estilos de negociación persistentes. Los ensambles heterogéneos (Lección 15) incluyen esto como una fuente de diversidad.

### Asignación de tareas mediante Contract Net + LLM

El reuso moderno de Contract Net para multiagentes con LLM:

1. El agente gestor descompone una tarea en unidades.
2. Difunde `cfp` con la descripción de la tarea a los agentes trabajadores.
3. Cada trabajador devuelve una oferta: `(price, eta, confidence)` donde el precio puede ser tokens, unidades de cómputo o dólares.
4. El gestor elige ganadores (uno o varios, según la tarea) y adjudica.
5. Los trabajadores rechazados quedan libres para pujar por otras tareas.

Esto escala bien más allá de 100 trabajadores porque la coordinación es difusión-y-respuesta, no chat síncrono. Usado en producción: los patrones de orquestación de Microsoft Agent Framework, algunas implementaciones de LangGraph.

### LLM-Stakeholders Interactive Negotiation

NeurIPS 2024 (https://proceedings.neurips.cc/paper_files/paper/2024/file/984dd3db213db2d1454a163b65b84d08-Paper-Datasets_and_Benchmarks_Track.pdf) introduce juegos puntuables de múltiples partes con **puntuaciones secretas** y **umbrales de aceptación mínima**. Cada parte interesada tiene utilidades privadas; el LLM debe inferirlas a partir de los mensajes. Esta es la generalización del regateo bilateral a la formación de coaliciones de N partes. Relevante para mercados de tareas en producción con capacidades de trabajadores heterogéneas.

### La regla narración-vs-mecanismo

A lo largo de todos los benchmarks de negociación de 2024-2026, la regla de ingeniería consistente es:

> Deja que el LLM narre. No dejes que el LLM calcule la oferta.

Si la oferta debe ser un número (precio, ETA, cantidad), genérala de forma determinista a partir del estado de la negociación y haz que el LLM produzca el encuadre. Si la oferta debe ser una estructura de propuesta (descomposición de tareas, asignación de roles), deja que el LLM la redacte, pero valídala contra un esquema y haz la verificación de restricciones antes de enviarla.

```figure
a5-og-narrator
```

## Constrúyelo

`code/main.py` implementa:

- `ContractNetManager`, `ContractNetTask`, `Bid` — gestor + licitadores, difusión del cfp, recolección de propuestas, adjudicación.
- `og_narrator_bargain(state, rng)` — comprador OG-Narrator: concesión determinista estilo Zeuthen hacia el punto medio.
- `seller_response(state, rng)` — política determinista de contraoferta del vendedor (el ground truth estructural para ambos estilos).
- `naive_llm_bargain(state, rng)` — simula un regateador puramente LLM: elige precios con alta varianza, a menudo fuera de la ZOPA.
- Medición: tasa de acuerdos a lo largo de 1000 pruebas con precios de reserva nuevos muestreados en cada prueba.

Ejecuta:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida esperada: tasa de acuerdos del LLM ingenuo de ~65-75%; tasa de acuerdos de OG-Narrator de ~85-95%; la brecha de 15-25 puntos es la ventaja estructural de separar la generación de ofertas de la narración. Además, un ejemplo de asignación de mercado de tareas con Contract Net con tres licitadores y una tarea.

## Úsalo

`outputs/skill-bargainer-designer.md` diseña un protocolo de regateo: quién genera las ofertas (determinista o LLM), quién narra, cómo se separan los scratchpads privados de los mensajes públicos y cómo se monitorea la tasa de acuerdos.

## Lánzalo

Lista de verificación de regateo para producción:

- **Scratchpad separado.** El estado privado nunca llega al contexto de la contraparte. Esto es innegociable.
- **Generación de ofertas determinista.** Precios, cantidades, ETAs: calcúlalos, no los pidas por prompt.
- **Valida todas las ofertas entrantes** contra un esquema. Rechaza las ofertas fuera de la ZOPA en el límite del protocolo.
- **Acota las rondas.** 3-5 rondas como máximo; escala a un mediador en caso de estancamiento.
- **Mide la tasa de acuerdos y la varianza de beneficios** continuamente. Una tasa de acuerdos en descenso es un síntoma — a menudo una deriva del prompt o un ataque del lado de la contraparte.
- **Registra todas las propuestas rechazadas** con la justificación determinista. Para los gestores de Contract Net, los licitadores perdedores necesitan entender por qué.

## Ejercicios

1. Ejecuta `code/main.py`. Confirma que OG-Narrator supera al LLM ingenuo en tasa de acuerdos. ¿Por cuánto?
2. Implementa la **mejora de beneficio basada en persona** (arXiv:2402.05863) — el comprador adopta una persona "desesperado por comprar esta semana" solo en la narración, el generador de ofertas sin cambios. ¿Cambia la tasa de acuerdos o el beneficio?
3. Implementa el **ocultamiento** del chain-of-thought: mantén un string de scratchpad privado que no se pasa a la contraparte. ¿Qué ocurre si lo filtras por accidente (simúlalo intercambiando los canales)?
4. Extiende Contract Net a una subasta de N licitadores con precio de reserva. Cuando todas las pujas superan la reserva, ¿cómo decide el gestor entre el precio más bajo y la calidad más alta? ¿Qué regla de adjudicación eliges y por qué?
5. Lee Bhattacharya et al. 2025 sobre las métricas del Harvard Negotiation Project. Implementa dos regateadores con estilos distintos (agresivo vs justo). Mide la varianza de beneficios bajo emparejamientos simétricos y asimétricos.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|------------------------|
| Contract Net | "Mercado de tareas" | Smith 1980, FIPA 1996. cfp + propose + accept/reject. El mercado de tareas canónico. |
| ZOPA | "Zona de posible acuerdo" | Solapamiento entre el máximo del comprador y el mínimo del vendedor. Las ofertas fuera de ella no pueden cerrar. |
| BATNA | "Mejor alternativa a un acuerdo negociado" | Tu alternativa de respaldo si este trato falla. Fija tu precio de reserva. |
| OG-Narrator | "Generador de ofertas + narrador" | Descomposición: oferta determinista, narración del LLM. |
| Estrategia de Zeuthen | "Concesión que minimiza el riesgo" | Generador de ofertas clásico que cede según límites de riesgo. |
| Regateo de Rubinstein | "Equilibrio de ofertas alternadas" | Modelo de teoría de juegos para el regateo de horizonte infinito con descuento. |
| Ocultamiento de CoT | "Oculta tu razonamiento" | Los ganadores en arXiv:2503.06416 mantuvieron scratchpads privados; el canal público muestra solo la oferta. |
| Manipulación de persona | "Postura emocional" | arXiv:2402.05863: ~20% de ganancia de beneficio con personas de desesperación/urgencia. |

## Lecturas adicionales

- [NegotiationArena](https://arxiv.org/abs/2402.05863) — el benchmark; hallazgos sobre manipulación de persona y explotación
- [Measuring Bargaining Abilities of Language Models](https://arxiv.org/abs/2402.15813) — OG-Narrator y el resultado de que el comprador es más difícil que el vendedor
- [Large-Scale Autonomous Negotiation Competition](https://arxiv.org/abs/2503.06416) — ~180k negociaciones; gana el ocultamiento del chain-of-thought
- [LLM-Stakeholders Interactive Negotiation (NeurIPS 2024)](https://proceedings.neurips.cc/paper_files/paper/2024/file/984dd3db213db2d1454a163b65b84d08-Paper-Datasets_and_Benchmarks_Track.pdf) — juegos puntuables de múltiples partes con utilidades secretas
- [Smith 1980 — The Contract Net Protocol](https://ieeexplore.ieee.org/document/1675516) — el mecanismo clásico, IEEE Transactions on Computers