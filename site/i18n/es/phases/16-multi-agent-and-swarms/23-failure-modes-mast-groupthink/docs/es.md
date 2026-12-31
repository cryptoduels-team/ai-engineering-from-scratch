# Modos de fallo — MAST, Groupthink, monocultivo, errores en cascada

> La taxonomía de referencia para 2026 es **MAST** (Cemri et al., NeurIPS 2025, arXiv:2503.13657), derivada de 1642 trazas de ejecución de 7 MAS de código abierto de vanguardia que muestran una **tasa de fallo del 41–86.7%**. Tres categorías raíz: **Problemas de especificación** (41.77%) — ambigüedad de roles, definiciones de tarea poco claras; **Fallos de coordinación** (36.94%) — rupturas de comunicación, desincronización de estado; **Brechas de verificación** (21.30%) — validación faltante, controles de calidad ausentes. La familia **Groupthink** (arXiv:2508.05687) añade: colapso por monocultivo (mismo modelo base → fallos correlacionados), sesgo de conformidad (los agentes refuerzan los errores de los demás), teoría de la mente deficiente, dinámicas de motivaciones mixtas, fallos de fiabilidad en cascada. Ejemplo de cascada: tormentas de reintentos donde un fallo de pago desencadena reintentos de pedidos, que desencadenan reintentos de inventario, que saturan el servicio de inventario (carga 10x en segundos — se necesitan circuit breakers). Envenenamiento de memoria: la alucinación de un agente entra en la memoria compartida, los agentes aguas abajo la tratan como un hecho; la precisión decae gradualmente, lo que hace doloroso el diagnóstico de causa raíz. **STRATUS** (NeurIPS 2025) reporta una mejora de 1.5x en el éxito de mitigación mediante agentes especializados de detección / diagnóstico / validación. Esta lección trata los modos de fallo como objetivos de ingeniería de primera clase.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 16 · 13 (Memoria compartida), Fase 16 · 14 (Consenso y BFT), Fase 16 · 15 (Topología de votación y debate)
**Tiempo:** ~75 minutos

## Problema

Los sistemas multiagente fallan el 41-86.7% del tiempo en tareas reales (Cemri et al. 2025 lo midieron en 7 MAS de código abierto). Eso no se depura «solo añadiendo más agentes». Los fallos tienen causas estructurales. La taxonomía MAST te da las categorías. Esta lección mapea cada categoría a un patrón concreto de detección, diagnóstico y mitigación para que las cifras dejen de parecer arbitrarias.

La práctica de producción en 2026 es tratar los modos de fallo como entradas de diseño. Tu arquitectura no es «suficientemente buena» hasta que puedas señalar cada categoría de MAST y nombrar la mitigación que desplegaste.

## Concepto

### Categorías de MAST

**Problemas de especificación (41.77% de los fallos).** La tarea del agente no quedó definida con suficiente precisión. Ejemplos:

- Ambigüedad de rol: dos agentes creen ambos que son el revisor.
- Tarea subespecificada: «resume esto» cuando el usuario quería un ángulo específico.
- Criterios de éxito implícitos: el agente no puede saber si tuvo éxito.

Mitigaciones:
- Escribe contratos de rol explícitos. El prompt de cada agente declara lo que hace *y lo que no hace*.
- Pruebas de aceptación por tarea. Antes de que el agente empiece, define «hecho se ve como X».
- Verificación previa de la especificación (pre-flight): un agente separado revisa la definición de la tarea antes de despacharla.

**Fallos de coordinación (36.94%).** Rupturas de comunicación o de estado.

Ejemplos:
- Dos agentes actualizan el estado compartido sin sincronización.
- Mensaje perdido entre agentes (fallo de cola, timeout).
- Deriva de estado: el agente A cree que la tarea terminó; el agente B sigue ejecutando.

Mitigaciones:
- Estado compartido versionado con concurrencia optimista.
- Acuse de recibo explícito para mensajes críticos (reintentar hasta recibir el ack).
- Puntos de control periódicos de sincronización de estado; detecta la deriva a tiempo.

**Brechas de verificación (21.30%).** No hay verificación independiente de los resultados.

Ejemplos:
- Un agente afirma que tuvo éxito; nadie lo verifica.
- Cadena de agentes donde cada uno confía en la salida del anterior.
- Falta cobertura de pruebas sobre el comportamiento compuesto emergente.

Mitigaciones:
- Agente verificador independiente (Lección 13). Solo lectura, acceso independiente a las fuentes.
- Contrato de traspaso explícito: «la salida de A debe pasar el verificador C antes de que B empiece».
- Registro de resultados para análisis a posteriori.

### Familia Groupthink (arXiv:2508.05687)

Cinco fallos relacionados cuando los agentes se homogeneizan o se imitan entre sí:

**Colapso por monocultivo.** Mismo modelo base o mismos datos de entrenamiento → errores correlacionados. Cuando tres agentes comparten un LLM, comparten sus alucinaciones.

**Sesgo de conformidad.** Los agentes se ajustan hacia el par más ruidoso o con más confianza, incluso cuando está equivocado.

**ToM deficiente.** Los agentes no logran modelar las creencias de los demás; la coordinación se desmorona (Lección 18).

**Dinámicas de motivaciones mixtas.** Agentes con incentivos parcialmente alineados derivan hacia un punto intermedio de compromiso que no satisface a nadie.

**Fallos de fiabilidad en cascada.** El patrón de errores de un componente desencadena patrones de errores en componentes dependientes.

### Ejemplo en cascada — la tormenta de reintentos

Un patrón de incidente clásico de 2026:

```
el servicio de pagos falla en el 10% de las solicitudes
   ↓
el agente de pedidos reintenta el pago (backoff exponencial pero ingenuo)
   ↓
cada reintento es una nueva verificación de pedido-inventario
   ↓
el servicio de inventario ve una carga 2x de la normal
   ↓
el servicio de inventario empieza a agotar sus tiempos de espera
   ↓
cada pedido reintenta la verificación de inventario
   ↓
el servicio de inventario ve una carga 10x de la normal
   ↓
el clúster cae
```

La solución es la clásica: **circuit breakers**. Cuando la tasa de error aguas abajo supera el umbral, se cortocircuita con resultados en caché o por defecto. Además, presupuestos de reintentos con tope por petición.

Los circuit breakers son una de las pocas mitigaciones de fallos multiagente que se toman prestadas directamente de los sistemas distribuidos sin modificaciones.

### Envenenamiento de memoria (revisitado)

De la Lección 13: la alucinación de un agente se convierte en un hecho de la memoria compartida; los agentes aguas abajo razonan sobre el hecho envenenado. En términos de MAST, es una brecha de verificación en la capa de memoria compartida.

El síntoma es el decaimiento gradual de la precisión. No obtienes un crash; obtienes una deriva lenta difícil de atribuir a una causa raíz.

Mitigación: registro append-only, procedencia, verificador no escribible. Ya se cubrió en la Lección 13.

### STRATUS — agentes especializados para la detección de fallos

STRATUS (NeurIPS 2025) reporta una mejora de 1.5x en el éxito de las mitigaciones cuando despliegas:

- **Agente de detección.** Vigila patrones de síntomas (desacuerdo alto, picos de reintentos, deriva de precisión).
- **Agente de diagnóstico.** Dados los síntomas, infiere la causa raíz probable a partir de la taxonomía MAST.
- **Agente de validación.** Después de aplicar una mitigación, comprueba que los síntomas desaparecen.

Es una respuesta a incidentes al estilo SRE, aplicada a sistemas de agentes. Los tres roles pueden ser agentes LLM con prompts especializados.

### La auditoría de modos de fallo

Una buena práctica de 2026 es una auditoría de modos de fallo trimestral (y por cada versión mayor):

1. **Muestra de trazas.** Recopila ~1000 trazas de ejecución reales.
2. **Categoriza.** Para los fallos de cada traza, asígnalos a las categorías MAST + Groupthink.
3. **Calcula la tasa de fallo por categoría.** ¿Qué categorías dominan tu sistema?
4. **Prioriza mitigaciones.** ¿Qué corrección eliminaría la mayor cantidad de fallos?
5. **Elige 2-3 mitigaciones.** Impléntalas; reaudita el próximo trimestre.

La disciplina importa más que las decisiones específicas. Sin auditorías, los fallos se mezclan con el ruido y nunca se abordan de forma sistemática.

### Cuando los sistemas fallan en silencio

La categoría de fallo más peligrosa es el fallo silencioso de corrección. Un sistema que falla de forma ruidosa (crash, excepción, alerta) puede monitorearse. Un sistema que produce resultados plausibles pero incorrectos no puede detectarse mediante logs de excepciones. Por eso las brechas de verificación son la categoría más costosa por fallo, aunque en conteo sean solo el 21.30%.

Invierte en:
- Revisión humana por muestreo.
- Pruebas de regresión sobre golden datasets.
- Contraste cruzado entre agentes en las salidas importantes.

### Fallo inmediato vs. fallo lento

Algunos fallos son inmediatos; otros son lentos. Los fallos inmediatos (timeout, mismatch de esquema, error de autenticación) son baratos de detectar. Los fallos lentos (envenenamiento de memoria, deriva por monocultivo, ambigüedad de rol) son costosos de detectar y prevenir.

El movimiento de ingeniería de 2026: instrumentar proxies de fallo lento para poder detectar la deriva antes de que se convierta en un error visible. La tasa de acuerdo, la tasa de reintentos, la distribución de la longitud de las salidas y la distancia de edición entre versiones consecutivas de agentes son todos proxies útiles.

```figure
a5-retry-cascade
```

## Constrúyelo

`code/main.py` implementa:

- `FailureTaxonomy` — categoriza incidentes simulados en categorías MAST + Groupthink.
- `CircuitBreaker` — patrón clásico; se abre cuando la tasa de error supera el umbral.
- `RetryStormSimulator` — muestra el fallo en cascada; activa / desactiva el circuit breaker.
- `DetectionAgent` — comparador de síntomas al estilo STRATUS, preescrito (scripted).

Ejecuta:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida esperada:
- tormenta de reintentos sin circuit breaker: los errores de inventario se disparan (simulado).
- con circuit breaker: tope en el umbral; se sirven respuestas en modo degradado.
- el agente de detección señala el patrón y nombra la categoría MAST.

## Úsalo

`outputs/skill-mast-auditor.md` ejecuta una auditoría de modos de fallo al estilo MAST sobre un sistema multiagente. Trazas → categorización → ranking de mitigaciones.

## Ponlo en producción

Disciplina de modos de fallo en producción:

- **Auditoría MAST por trimestre.** No anual. Las categorías cambian a medida que tu sistema crece.
- **Circuit breakers en todas partes.** Cada llamada saliente a cualquier servicio dependiente. Umbral de apertura por defecto al 5-10% de tasa de error.
- **Golden datasets.** Pequeños, de alta calidad, auditados a mano. Ejecuta pruebas de regresión contra ellos cada semana.
- **Trío STRATUS.** Agentes de Detección + Diagnóstico + Validación monitoreando producción. Empieza solo con el agente de detección; añade el diagnóstico cuando los síntomas sean ruidosos.
- **Presupuesto de fallos.** SLO explícito para la tasa de fallo por categoría. Exceder el presupuesto dispara una conversación de stop-shipping (detener los envíos).

## Ejercicios

1. Ejecuta `code/main.py`. Confirma que el circuit breaker pone un tope a la tormenta de reintentos. Varía el umbral de fallo y observa el trade-off.
2. Implementa un **proxy de fallo lento**: tasa de acuerdo entre 3 agentes en paralelo. Cuando caiga bruscamente, dispara una alerta. Simula una deriva por monocultivo correlacionando gradualmente las salidas de los agentes.
3. Lee Cemri et al. (arXiv:2503.13657). Elige uno de sus 7 sistemas MAS y mapea sus 3 categorías de fallo principales. ¿Cómo se comparan con lo que MAST predice?
4. Lee el paper de Groupthink (arXiv:2508.05687). Identifica cuál de los cinco patrones es más difícil de detectar en producción. Propón una métrica proxy.
5. Diseña un trío detección-diagnóstico-validación al estilo STRATUS para un sistema multiagente específico que conozcas. ¿Qué síntomas vigila la detección? ¿Qué mitigaciones recomienda el diagnóstico? ¿Cómo confirma la validación que funcionan?

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|------------------------|
| MAST | "La taxonomía de 2026" | Cemri 2025; 3 categorías raíz + 14 subtipos de fallos. |
| Problema de especificación | "Ambigüedad de rol" | Tarea o rol definidos de forma insuficiente; los agentes no saben qué hacer. |
| Fallo de coordinación | "Deriva de estado" | Ruptura de comunicación o de sincronización entre agentes. |
| Brecha de verificación | "Nadie lo verificó" | Resultados aceptados sin validación independiente. |
| Familia Groupthink | "Fallos de homogeneidad" | Monocultivo, conformidad, ToM deficiente, motivaciones mixtas, cascada. |
| Colapso por monocultivo | "Mismo modelo, mismas alucinaciones" | Errores correlacionados por modelo base o datos de entrenamiento compartidos. |
| Tormenta de reintentos | "Amplificación de errores en cascada" | Un fallo desencadena reintentos que amplifican la carga aguas abajo. |
| Circuit breaker | "Fallo rápido ante la tasa de error" | Se abre cuando la tasa de error supera el umbral; cortocircuito con valor por defecto. |
| STRATUS | "Trío de respuesta a incidentes" | Agentes de detección + diagnóstico + validación. 1.5x de éxito en mitigaciones. |
| Envenenamiento de memoria | "Las alucinaciones se propagan" | Hecho de memoria compartida contaminado; los agentes aguas abajo razonan sobre el veneno. |

## Lecturas adicionales

- [Cemri et al. — Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657) — taxonomía MAST, NeurIPS 2025
- [Groupthink failures in multi-agent LLMs](https://arxiv.org/abs/2508.05687) — monocultivo, conformidad y la taxonomía de las cinco familias
- [STRATUS — specialized agents for MAS incident response](https://neurips.cc/) — entrada en las actas de NeurIPS 2025 (detección + diagnóstico + validación)
- [Release It! — patrones de estabilidad (Nygard)](https://pragprog.com/titles/mnee2/release-it-second-edition/) — la referencia canónica sobre circuit breakers
- [Anthropic — Multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system) — notas sobre modos de fallo en producción