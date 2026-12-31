# Economías de agentes, incentivos por tokens, reputación

> Los agentes autónomos de horizonte largo (curva de trabajo de 1 a 8 horas de METR) necesitan agencia económica. El **stack de 5 capas** emergente es: **DePIN** (cómputo físico) → **Identidad** (DIDs de W3C + capital de reputación) → **Cognición** (RAG + MCP) → **Liquidación** (abstracción de cuentas) → **Gobernanza** (DAOs agénticos). Redes de incentivos para agentes en producción incluyen **Bittensor** (las subnets TAO recompensan modelos específicos por tarea), **Fetch.ai / ASI Alliance** (LLM ASI-1 Mini + token FET) y **Gonka** (PoW basado en transformers que reasigna el cómputo a tareas de IA productivas). Trabajo académico: la LaMAS descentralizada de AAMAS 2025 usa **atribución de crédito por valor de Shapley** para recompensar de forma justa a los agentes contribuyentes; Google Research en "Mechanism design for large language models" propone **subastas de tokens** con pago de segundo precio bajo agregación monótona. Esta lección construye un mercado de agentes minimalista, aplica la atribución de crédito por valor de Shapley a un pipeline multiagente y ejecuta una subasta de tokens de segundo precio para que la maquinaria de teoría de juegos aterrice de forma concreta.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 16 · 16 (Negociación y regateo), Fase 16 · 09 (Redes de enjambre paralelas)
**Tiempo:** ~75 minutos

## Problema

Los sistemas multiagente se complican cuando los agentes producen valor de forma conjunta pero necesitan ser recompensados individualmente. Los mecanismos clásicos — reparto equitativo, el último contribuyente se lo lleva todo — son injustos o manipulables. La recompensa basada en coaliciones mediante valores de Shapley es justa por construcción, pero costosa de calcular. La literatura de 2025-2026 impulsa aproximaciones útiles: muestreo de Shapley, subastas con agregación monótona y reputación en cadena que se acumula a partir de contribuciones confirmadas.

Más allá de la atribución de crédito, el campo se ha volcado en agentes económicos reales: Bittensor TAO recompensa el cómputo de minería dedicado a ajuste fino de modelos específicos por subnet, Fetch.ai/ASI recompensa el uso del LLM ASI-1 Mini con tokens FET, y Gonka reasigna el proof-of-work de transformers hacia tareas de IA productivas. Los agentes que transaccionan de forma autónoma ya existen hoy; la pregunta es cómo alinear los incentivos.

Esta lección trata las economías de agentes como una familia específica de problemas — atribución de crédito, diseño de mecanismos y reputación — y construye cada una con la matemática mínima para que las ideas perduren.

## Concepto

### El stack de 5 capas de la economía de agentes

1. **DePIN (cómputo físico).** Infraestructura descentralizada que alquila GPU, almacenamiento y ancho de banda. Subnets de Bittensor, Render Network, Akash. No es específica de agentes; los agentes la usan.
2. **Identidad.** Los Identificadores Descentralizados (DIDs) de W3C dan a cada agente un ID duradero independiente de cualquier plataforma. La reputación se acumula al DID. El Agent Network Protocol (ANP) usa DID como capa de descubrimiento.
3. **Cognición.** El bucle de razonamiento del agente: LLM + RAG + MCP. Esto es lo que construyen las otras fases.
4. **Liquidación.** La abstracción de cuentas (ERC-4337) permite a los agentes pagar el gas desde sus propios saldos sin retener ETH. Los agentes pueden pagar por servicios, entre ellos o por cómputo.
5. **Gobernanza.** DAOs agénticos: estructuras de gobernanza donde humanos *y* agentes votan cambios de protocolo, con poder de voto ligado a la reputación.

No todo sistema en producción usa las cinco. Bittensor usa 1, 2, parcialmente 3, parcialmente 4, ninguna de la 5. Los agentes de OpenAI usan ninguna excepto la 3. El stack es un mapa de referencia, no un requisito.

### Bittensor, Fetch.ai, Gonka — qué corre

**Bittensor (TAO).** Las subnets son tareas especializadas (modelado de lenguaje, generación de imágenes, pronóstico). Los mineros envían salidas de modelos. Los validadores las clasifican; la puntuación ponderada por stake distribuye las recompensas en TAO. Cada subnet tiene su propia evaluación. La lección económica: pagar por la calidad de la salida específica de la tarea, no por el cómputo usado.

**Fetch.ai / ASI Alliance.** El LLM ASI-1 Mini corre en la red de Fetch.ai; los usuarios pagan con tokens FET por la inferencia. La narrativa de agentes como pares es más fuerte aquí: un agente en Fetch puede llamar a otro para una tarea y pagar en FET.

**Gonka.** Proof-of-work de transformers: el "trabajo" son pasadas hacia adelante (forward passes) de un transformer. Los mineros ganan ejecutando tareas de inferencia que tienen salidas correctas conocidas (de los datos de entrenamiento). PoW productivo en recursos en lugar de PoW basado en hashes.

Los tres están en grado de producción a fecha de abril de 2026. La distribución de pagos difiere. Bittensor recompensa la calidad relativa a los validadores de la subnet; Fetch recompensa la utilidad medida por los usuarios que pagan; Gonka recompensa trabajo de inferencia verificable.

### Atribución de crédito por valor de Shapley

Tres agentes colaboran en una tarea. La salida puntúa 0.8. ¿Quién contribuyó con qué?

Valor de Shapley: la única asignación de crédito que satisface cuatro axiomas (eficiencia, simetría, linealidad, nulidad). Para el agente `i`:

```
shapley(i) = (1/N!) * suma sobre todas las ordenaciones O de (v(S_i_O ∪ {i}) - v(S_i_O))
```

donde `S_i_O` es el conjunto de agentes anteriores a `i` en el ordenamiento `O`. En la práctica: enumerar todas las permutaciones, registrar la contribución marginal de cada agente en cada permutación y promediar.

Para N=3 agentes hay 6 permutaciones. Para N=10, 3.6 millones — así que en la práctica se muestrean ordenamientos en lugar de enumerarlos.

### Subasta de segundo precio para agregación

Google Research ("Mechanism design for large language models") propone subastas de tokens de segundo precio para agregar salidas de LLMs. Configuración: N agentes proponen cada uno una completion; cada uno tiene un valor privado por ser seleccionado. El subastador elige la propuesta de mayor valor y paga el valor de *segundo más alto*. Bajo agregación monótona (el valor depende de qué propuesta se elige, no de cuántas se pujaron), esto es veraz — los agentes pujan su valor verdadero.

Por qué importa para sistemas LLM: puedes externalizar tareas de completion a múltiples agentes con precios distintos; la subasta elige la mejor + paga de forma justa, y los agentes no tienen incentivo a falsear información.

### Capital de reputación

Una puntuación de reputación ligada al DID se acumula a partir de contribuciones confirmadas. Una regla de actualización simple:

```math
\text{rep}(i, t+1) = \alpha \cdot \text{rep}(i, t) + (1 - \alpha) \cdot \text{calidad de la contribución}(i, t)
```

Con factor de decaimiento `alpha` cercano a 1. La reputación:

- Es barata de leer para decisiones de enrutamiento ("envía tareas difíciles a agentes de alta reputación").
- Es costosa de falsificar (se acumula con el tiempo, ligada al DID).
- Puede someterse a slashing: las contribuciones que fallan la verificación restan.

### LaMAS descentralizada de AAMAS 2025

La propuesta de LaMAS (AAMAS 2025) combina: identidad DID, atribución de crédito por valor de Shapley y un mecanismo de subasta simple. La afirmación clave: descentralizar el paso de atribución de crédito hace el sistema auditable e inmune a la manipulación de punto único.

### Dónde falla la economía

- **Manipulación del oráculo de precios.** Si la función de crédito es explotable, los agentes la explotarán. Todo mecanismo necesita una prueba adversaria.
- **Ataques Sybil.** Un operador levanta N agentes falsos para inflar su propia contribución. Los DIDs frenan pero no detienen esto; el coste de falsificación de la reputación es la mitigación.
- **Coste de verificación.** La atribución de crédito es tan justa como el verificador. Si la verificación es barata (LLM pequeño), se puede explotar; si es cara (panel humano), el sistema no escala.
- **Incertidumbre regulatoria.** Las economías de agentes se cruzan con la regulación financiera. Bittensor, Fetch y Gonka operan todos en zonas grises legales en algunas jurisdicciones a fecha de 2026.

### Cuándo tienen sentido las economías de agentes

- **Redes abiertas con operadores heterogéneos.** Ningún equipo único controla todos los agentes.
- **Salidas verificables.** Sin verificación, la atribución de crédito es una suposición.
- **Flujos de trabajo de horizonte largo.** Las tareas de una sola ejecución no se benefician de la acumulación de reputación.
- **Los pagos tokenizados son legalmente viables** en tu jurisdicción.

En sistemas corporativos cerrados, la economía cede ante una asignación más simple (los gerentes asignan el trabajo, las métricas son internas). La literatura económica aplica sobre todo a redes abiertas.

```figure
swarm-auction
```

## Constrúyelo

`code/main.py` implementa:

- `shapley(value_fn, agents)` — cálculo exacto de Shapley por enumeración para N pequeños.
- `second_price_auction(bids)` — mecanismo veraz; el ganador paga el segundo precio más alto.
- `Reputation` — reputación ligada al DID con decaimiento exponencial y slashing.
- Demo 1: tres agentes colaboran, el Shapley exacto atribuye el crédito.
- Demo 2: cinco agentes pujan por un hueco de tarea; la subasta de segundo precio elige ganador + pago.
- Demo 3: 100 rondas de asignación de tareas a agentes con reputación heterogénea; el enrutamiento ponderado por reputación supera al aleatorio.

Ejecuta:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida esperada: valores de Shapley para cada agente; resultado de la subasta mostrando el equilibrio de pujas veraces; enrutamiento ponderado por reputación mostrando una ganancia de calidad de 10-20% sobre el aleatorio tras el warmup.

## Úsalo

`outputs/skill-economy-designer.md` diseña una economía de agentes mínima: elección de la capa de identidad, mecanismo de atribución de crédito, mecanismo de pago, regla de reputación.

## Llévalo a producción

Ejecutar una economía de agentes en 2026:

- **Empieza con reputación, no con tokens.** La reputación es barata de implementar y valiosa por sí sola; los tokens añaden complejidad legal y económica.
- **Verifica antes de recompensar.** Nunca distribuyas crédito sin un paso de verificación independiente. La calidad autodeclarada propicia juegos Sybil.
- **Muestreo de Shapley, no Shapley exacto.** Muestrea de 100 a 1000 ordenamientos; la enumeración exacta no escala.
- **Acota el factor de decaimiento y fija un suelo a la reputación.** El decaimiento sin límites borra a contribuyentes legítimos; un decaimiento demasiado lento recompensa a agentes de alta reputación obsoletos.
- **Audita los mecanismos de forma adversaria.** Ejecuta escenarios de red team antes de abrir la red. Todo mecanismo tiene su teoría de juegos; quieres encontrar los agujeros tú, no los atacantes.

## Ejercicios

1. Ejecuta `code/main.py`. Confirma que los valores de Shapley suman el valor total (axioma de eficiencia). Cambia la función de valor; ¿cambian las asignaciones de Shapley en la dirección esperada?
2. Implementa el *muestreo* de Shapley (Monte Carlo sobre K ordenamientos). ¿Cómo afecta K a la precisión de la aproximación? Compáralo con el exacto para N=4.
3. Implementa un paso de formación de coaliciones antes de la subasta: los agentes pueden fusionarse en equipos y pujar como unidad. ¿Qué coaliciones se forman? ¿Es el resultado superior en sentido de Pareto al de la puja individual?
4. Lee la publicación de Google Research sobre diseño de mecanismos. Identifica un supuesto que, si se viola, rompe la veracidad. ¿Qué aspecto tiene ese modo de fallo en un entorno LLM?
5. Lee el artículo de LaMAS descentralizada de AAMAS 2025. Implementa su paso de Shapley sobre 10 agentes en una tarea sintética. ¿Cuánto tarda el cálculo exacto? ¿De qué cerca queda el muestreo con 100 muestras?

## Términos clave

| Término | Lo que dice la gente | Lo que significa realmente |
|------|----------------|------------------------|
| DePIN | "Infraestructura física descentralizada" | Cómputo/almacenamiento/ancho de banda incentivado con tokens. Bittensor, Akash, Render. |
| DID | "Identificador descentralizado" | Especificación W3C para IDs portables. La reputación del agente se liga al DID, no a una plataforma. |
| ERC-4337 | "Abstracción de cuentas" | Cuentas de contrato que pueden patrocinar gas, habilitando pagos de agentes. |
| Valor de Shapley | "Atribución de crédito justa" | Asignación única que satisface eficiencia, simetría, linealidad y nulidad. |
| Subasta de segundo precio | "Subasta de Vickrey" | Mecanismo veraz: el ganador paga la segunda puja más alta. Compatible con agregación monótona. |
| Capital de reputación | "Puntuación de calidad acumulada" | Puntuación ligada al DID derivada de contribuciones confirmadas; decae con el tiempo. |
| DAO agéntico | "Agentes + humanos gobiernan" | DAO con votantes agentes como ciudadanos de primera clase, poder de voto ligado a la reputación. |
| TAO / FET / créditos GPU | "Denominaciones de tokens" | TAO de Bittensor, FET de Fetch.ai, varios tokens DePIN. |

## Lecturas adicionales

- [The Agent Economy](https://arxiv.org/abs/2602.14219) — estudio de 2026 del stack de 5 capas de la economía de agentes
- [Google Research — Mechanism design for large language models](https://research.google/blog/mechanism-design-for-large-language-models/) — subastas de tokens con agregación monótona
- [AAMAS 2025 — decentralized LaMAS](https://www.ifaamas.org/Proceedings/aamas2025/pdfs/p2896.pdf) — atribución de crédito por valor de Shapley
- [Bittensor TAO documentation](https://docs.bittensor.com/) — estructura de subnets y distribución de recompensas
- [Fetch.ai / ASI Alliance](https://fetch.ai/) — LLM ASI-1 Mini y token FET
- [W3C Decentralized Identifiers (DIDs) spec](https://www.w3.org/TR/did-core/) — fundamento de identidad