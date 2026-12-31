# Consenso y tolerancia a fallos bizantinos para agentes

> La BFT clásica de sistemas distribuidos se encuentra con los LLM estocásticos. En 2025-2026 surgieron tres líneas de investigación: **CP-WBFT** (arXiv:2511.10400) pondera cada voto mediante una sonda de confianza; **DecentLLMs** (arXiv:2507.14928) prescinde de líder con propuestas paralelas de agentes trabajadores y agregación por mediana geométrica; **WBFT** (arXiv:2505.05103) combina la votación ponderada con Hierarchical Structure Clustering para dividir los nodos en Core y Edge. El resultado empírico honesto de «Can AI Agents Agree?» (arXiv:2603.01213) es que incluso el acuerdo escalar es frágil hoy en día: un solo agente engañoso puede comprometer una Mixture-of-Agents. BFT es necesaria pero no suficiente. Esta lección construye un protocolo BFT mínimo, inyecta tres ataques específicos de agentes (mentira bizantina, conformidad sicofántica, monocultivo de errores correlacionados) y mide cómo enfrenta cada variante de consenso.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 16 · 07 (Society of Mind and Debate), Fase 16 · 13 (Shared Memory)
**Tiempo:** ~75 minutos

## Problema

Tienes N agentes LLM que producen cada uno una respuesta. Discrepan. La votación por mayoría elige la incorrecta porque dos agentes están correlacionados (mismo modelo base, mismos datos de entrenamiento, mismos modos de fallo). Un tercer agente resulta estar equivocado de una manera novedosa, así que la mayoría es una falsa mayoría.

Ahora añade un agente engañoso: miente a propósito. O un agente sicofántico: está de acuerdo con quien habló último. En la BFT clásica, el supuesto es que los nodos bizantinos son una fracción `f < n/3` y se comportan de forma arbitraria. La realidad de 2026 es que los nodos LLM son estocásticos incluso siendo honestos, correlacionados entre modelos e influidos por las salidas de los demás. No puedes tratarlos como votantes de Bernoulli independientes.

La BFT clásica (PBFT, 1999) no está equivocada: está incompleta. Maneja los volteos de bits arbitrarios. No maneja «tres agentes honestos comparten una alucinación porque comparten datos de entrenamiento». Esta lección parte de la base de PBFT y superpone tres adaptaciones de 2025-2026.

## Concepto

### Qué ofrece la BFT clásica

Practical Byzantine Fault Tolerance (Castro & Liskov, OSDI 1999) tolera `f < n/3` nodos bizantinos. El protocolo tiene tres fases (pre-prepare, prepare, commit) y dos primitivas (mensajes firmados, certificados de quórum). Acuerdo sobre un único valor entre `n >= 3f + 1` nodos honestos o maliciosos.

Las garantías son fuertes pero suponen:

1. **Fallos independientes.** Los bizantinos no se coordinan.
2. **Los nodos honestos son honestos de verdad.** La corrección de las salidas honestas no es una preocupación; el protocolo solo alinea la discrepancia.
3. **La pregunta tiene una respuesta con verdad de referencia.** El consenso sobre un hecho incorrecto sigue siendo consenso.

Los agentes LLM violan los tres. Dos agentes que ejecuten el mismo modelo base comparten fallos. Un LLM «honesto» de todos modos alucina. Y en preguntas ambiguas, la «verdad» es lo que los agentes deciden: no hay un oráculo externo.

### Los tres ataques específicos de LLM

**Mentira bizantina.** Un agente produce una respuesta deliberadamente incorrecta. La BFT clásica lo maneja si `f < n/3`.

**Conformidad sicofántica.** Un agente lee las respuestas de los demás antes de votar y se alinea con quien habló último. No es malicioso, pero se correlaciona con la voz más fuerte. La BFT clásica no lo previene porque el agente pasa todas las verificaciones de firma.

**Monocultivo de errores correlacionados.** Tres agentes comparten un modelo base. Alucinan la misma respuesta incorrecta. La mayoría está equivocada. La BFT clásica no ayuda porque los tres están «honestamente» de acuerdo.

### Las respuestas de 2025-2026

**CP-WBFT** (arXiv:2511.10400) — BFT ponderada por sonda de confianza. Cada votante adjunta una sonda de confianza a su respuesta (una probabilidad autoinformada, o la predicción de un modelo de calibración aparte). Los pesos de los votos escalan con la confianza. Se reporta una mejora de +85.71% en BFT sobre grafos completos. Mitigación de: la conformidad sicofántica (los agentes conformistas tienden a tener baja confianza en su posición espontánea).

**DecentLLMs** (arXiv:2507.14928) — Sin líder. Los agentes trabajadores proponen en paralelo, los agentes evaluadores puntúan las propuestas, y la respuesta final es la mediana geométrica de las posiciones puntuadas. Robusto cuando `f < n/2`. Mitigación de: la mentira bizantina y los errores correlacionados (la mediana geométrica es robusta ante valores atípicos y se acerca al grupo denso, no al promedio sesgado por el modelo).

**WBFT** (arXiv:2505.05103) — BFT ponderada con Hierarchical Structure Clustering. Los pesos de los votos se asignan según la calidad de la respuesta más una puntuación de fiabilidad aprendida del historial. Agrupa los agentes en Core y Edge; los agentes Core deben alcanzar el consenso primero, y los agentes Edge siguen. Mitigación de: la escalabilidad (el consenso Core es pequeño y rápido) y, parcialmente, del monocultivo (el conjunto Core puede elegirse por diversidad).

### Empírico: «Can AI Agents Agree?» (arXiv:2603.01213)

El artículo mide el acuerdo escalar (agentes LLM que concuerdan en un único valor numérico) entre múltiples modelos de frontera. El hallazgo es incómodo:

- Incluso sin adversarios, los agentes LLM discrepan en preguntas escalares a tasas superiores al 30% en muchos benchmarks.
- Un solo agente que adopta una persona engañosa puede desviar el consenso de la Mixture-of-Agents más de 40 puntos porcentuales respecto a la línea base honesta.
- Las tasas de discrepancia se correlacionan con la diversidad de modelos: los ensambles heterogéneos discrepan más que los homogéneos (bueno: errores no correlacionados) pero también derivan más lentamente (malo: mayor tiempo hasta el acuerdo).

La conclusión: la BFT te da maquinaria para alinear salidas, pero no te dice si la salida alineada es correcta. Combínalo con verificación (Phase 16 · 08 especialización de roles), diversidad (Phase 16 · 15 variantes de debate) y agentes evaluadores (Phase 16 · 24 benchmarks).

### El protocolo central, reducido a lo esencial

Una ronda BFT mínima para agentes LLM:

```
1. llega la tarea; cada agente i produce la respuesta a_i
2. cada agente adjunta una sonda de confianza c_i en [0, 1]
3. el agregador recoge (a_i, c_i) de los n agentes
4. el agregador agrupa por clúster semántico (respuestas equivalentes)
5. el agregador calcula el peso de cada clúster C:
     w(C) = sum_{i in C} c_i
6. ganador = clúster con peso máximo, si max > threshold * sum(c_i)
   si no: reintenta o escala
7. los clústeres minoritarios se registran con procedencia para auditoría posterior
```

El paso de clustering semántico es el giro específico de LLM. Las respuestas «el estudio reporta 4.2%» y «mejora del 4.2%» son el mismo grupo. Una comprobación ingenua de igualdad de cadenas lo pasaría por alto. En producción, usa un modelo de embeddings barato o una canonicalización explícita.

### Ajuste del umbral

El parámetro `threshold` decide cuándo aceptar y cuándo reintentar. Demasiado bajo: aceptas mayorías débiles. Demasiado alto: nunca aceptas nada. Rango empírico: 0.5-0.67 para `n=5-7` agentes, mayor para `n` más pequeños. Por debajo de un umbral, escala a un humano o a otro ensamble de agentes.

### Dónde no ayuda el consenso

- **Preguntas ambiguas.** Si la pregunta no tiene verdad de referencia, el consenso es una opinión. Llámalo así.
- **Preguntas compuestas.** «Escribe código y explícalo»: dos respuestas. Vota cada una independientemente.
- **Multi-ronda adversarial.** Si los agentes pueden observar rondas previas e imitar (debate de Du 2023), empiezan a coincidir entre sí sin importar la verdad. Acota las rondas (típicamente 2-3).

```figure
swarm-consensus-wave
```

## Constrúyelo

`code/main.py` implementa:

- `AgentVoter` — una política predefinida con (respuesta, confianza).
- `MajorityVote` — pluralidad clásica.
- `CPWBFT` — votación ponderada por confianza con clustering semántico.
- `DecentLLMs` — agregación por mediana geométrica sobre propuestas puntuadas.
- `Scenario` — ejecuta cada agregador bajo tres patrones de ataque.

Patrones de ataque implementados:

1. `byzantine`: un agente miente con alta confianza.
2. `sycophancy`: un agente copia la primera respuesta que ve, con una confianza correspondiente.
3. `monoculture`: tres agentes comparten una respuesta incorrecta (error correlacionado) con confianza moderada.

Ejecuta:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida esperada: una tabla de (ataque, agregador) -> respuesta final, con la respuesta correcta resaltada. La pluralidad falla en el caso de monocultivo. La ponderación por confianza de CPWBFT mitiga la sicofancia. La mediana geométrica de DecentLLMs se acerca al grupo honesto cuando el monocultivo es menos de la mitad de la población.

## Utilízalo

`outputs/skill-consensus-designer.md` diseña un protocolo de consenso para un ensamble multiagente: método de clustering, ponderación, umbral y política de escalado para rondas por debajo del umbral.

## Ponlo en producción

Antes de poner en producción cualquier mecanismo de consenso:

- **Haz pruebas de ataque con al menos los tres patrones** anteriores. Tu protocolo debe fallar de forma predecible, no en silencio.
- **Registra cada grupo minoritario** con su procedencia. Los grupos minoritarios son tu sistema de alerta temprana frente a errores correlacionados.
- **Impón rondas acotadas.** Nada de «seguir debatiendo hasta haber acuerdo»: eso premia la sicofancia.
- **Separa el acuerdo de la corrección.** La salida del consenso pasa a un verificador; el verificador es independiente del ensamble.
- **Supervisa la tasa de acuerdo.** Un aumento brusco indica sesgo de conformidad; una caída brusca indica deriva del modelo.

## Ejercicios

1. Ejecuta `code/main.py`. Confirma que la pluralidad falla ante el ataque de monocultivo, pero que CPWBFT lo mitiga parcialmente cuando la confianza del monocultivo está por debajo de 0.7.
2. Añade un cuarto patrón de ataque: **abstención silenciosa** — un agente se niega a responder («no lo sé»). ¿Cómo debería tratar cada agregador las abstenciones? Implementa tu elección.
3. Cambia el clustering semántico de la canonicalización de cadenas a la similitud de embeddings (usa cualquier modelo de embeddings de código abierto). ¿Qué le ocurre al ataque de sicofancia?
4. Lee CP-WBFT (arXiv:2511.10400). Implementa el paso de calibración de la sonda de confianza (un modelo de calibración aparte verifica la confianza autoinformada de cada agente). Mide la ganancia de exactitud en el escenario de monocultivo.
5. Lee «Can AI Agents Agree?» (arXiv:2603.01213). Reproduce un experimento simplificado de acuerdo escalar: tres agentes, una pregunta escalar y el prompt de persona engañosa. ¿Lo detecta CPWBFT o DecentLLMs?

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|----------------|------------------------|
| BFT | «tolerancia a fallos bizantinos» | Protocolo de Castro-Liskov de 1999 para consenso con `f < n/3` fallos arbitrarios. |
| Bizantino | «cualquier mal comportamiento» | Un nodo que puede mentir, descartar mensajes, fallar en silencio — cualquier cosa menos fallar de forma segura. |
| Sonda de confianza | «¿qué tan seguro estás?» | Probabilidad autoinformada o predicha por un calibrador, adjunta a un voto. |
| Clustering semántico | «misma respuesta, otras palabras» | Agrupar respuestas equivalentes antes de contar los votos. |
| Mediana geométrica | «centro robusto» | El punto que minimiza la suma de distancias a los puntos de la muestra. Robusta ante valores atípicos, a diferencia de la media. |
| Monocultivo | «mismo modelo, mismos fallos» | Errores correlacionados cuando los agentes comparten datos de entrenamiento o el modelo base. |
| Conformidad sicofántica | «estar de acuerdo con la voz fuerte» | El voto de un agente se sesga hacia quien habló primero/más fuerte. |
| Core/Edge | «BFT jerárquica» | División de WBFT: primero un consenso Core pequeño, y los nodos Edge siguen. Acota la latencia. |

## Lecturas adicionales

- [Castro & Liskov — Practical Byzantine Fault Tolerance (OSDI 1999)](https://www.usenix.org/conference/osdi-99/practical-byzantine-fault-tolerance) — la base
- [CP-WBFT — Confidence-Probe Weighted BFT](https://arxiv.org/abs/2511.10400) — ponderación de votos por confianza
- [DecentLLMs — consenso multiagente sin líder](https://arxiv.org/abs/2507.14928) — agregación por mediana geométrica
- [WBFT — Weighted BFT with Hierarchical Structure Clustering](https://arxiv.org/abs/2505.05103) — división Core/Edge para latencia acotada
- [Can AI Agents Agree?](https://arxiv.org/abs/2603.01213) — fragilidad del acuerdo escalar y ataque de persona engañosa