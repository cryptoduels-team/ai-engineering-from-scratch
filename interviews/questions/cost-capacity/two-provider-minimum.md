---
id: two-provider-minimum
title: Survive a provider outage without a redeploy
card: cost-capacity
kind: design
level: 4
roles: [applied-ai-engineer, forward-deployed-ai-engineer, inference-engineer]
rounds: [system-design, design-review]
tags: [failover, gateway, model-alias, lock-in]
minutes: 18
lessons: [phases/17-infrastructure-and-production/01-managed-llm-platforms, phases/13-tools-and-protocols/21-llm-routing-layer, phases/17-infrastructure-and-production/19-ai-gateways, phases/11-llm-engineering/15-prompt-caching]
manuals: []
practice: []
cheatsheet: [llm-routing-gateways, managed-llm-platforms]
related: [cost-capacity/gateway-latency-budget, cost-capacity/cache-break-even]
updated: 2026-11-03
---

El CTO quiere que toda llamada a modelo crítica del producto sobreviva una caída completa de un proveedor, sin redeploy y sin duplicar la factura. Diseña el setup: dónde se ubica el segundo proveedor, cómo se mueve una solicitud entre los dos, qué tiene que ser idéntico en ambos lados, y qué cuesta el diseño.

## Respuesta corta

Pon un gateway delante de la aplicación con un alias de modelo por caso de uso, una lista de prioridad de dos proveedores detrás de cada alias, y una regla de fallback sobre errores de servidor y rate limits con un presupuesto de reintento acotado. Mantén el layout del prefijo cacheable, el orden de las herramientas y el esquema de salida idénticos en ambos proveedores, para que una solicitud que hace failover pueda pegar en la caché del segundo proveedor una vez que ese prefijo esté almacenado en caché allí, y siga parseando. El uplift en estado estacionario es pequeño, porque el gateway manda tráfico al proveedor preferido la mayor parte del tiempo, y el precio real se paga en evals y tests de prompt que corren dos veces.

## Respuesta completa

### Por qué dos

La lección de plataformas managed argumenta que atarse a una plataforma te deja fuera de la mayor parte de la frontier, porque el modelo más fuerte se mueve entre vendors cada pocos meses, y que la caída regional de una sola plataforma es una caída del producto. Su política es un mínimo de dos proveedores para toda llamada crítica del producto. El uplift de costo es despreciable porque el gateway enruta a la mejor opción en la operación normal, y la ganancia de disponibilidad durante una caída es decisiva.

### El gateway delante

La lección de la capa de routing da la forma. Todos hablan un esquema de API, así que el gateway expone un punto de acceso y traduce detrás. Tu código nombra un alias como `our_smart_model`, y el gateway mapea el alias a un modelo concreto en un proveedor concreto. Detrás de cada alias hay una lista de prioridad: el primario, luego el segundo proveedor ante un error de servidor o un rate limit, luego rechazar. Los reintentos cuentan contra un presupuesto, para que un primario fallando no multiplique el costo. La lección de gateways agrega el resto de lo que la capa posee: rate limits por tenant, credenciales tomadas de un vault en runtime, observabilidad y guardrails.

### Lo que comparten los dos lados

1. **El layout del prefijo cacheable.** La regla para el mecanismo alternativo entre proveedores en la lección de prompt caching es mantener el layout idéntico, para que cualquier hit funcione en cualquiera de los dos lados. Partes estables primero, el mensaje del usuario al final.
2. **El orden de serialización de herramientas.** Una lista de herramientas reordenada rompe la caché en cada solicitud.
3. **El esquema de salida y el analizador.** Un failover que devuelve una forma que la aplicación no puede analizar sigue siendo una caída.
4. **El conjunto de evals.** Ambos proveedores corren la misma suite de regresión en cada cambio de prompt, o la ruta de fallback deriva sin que nadie lo note.

### Qué cuesta

- Dos sets de evals y regresiones de prompt por release.
- Caches frías en el segundo proveedor cuando comienza la caída. Las primeras requests pagan el sobrecosto de escritura, y el bloque cacheable mínimo tiene que cumplirse en ambos lados.
- La latencia propia del gateway, de unos cuantos a decenas de milisegundos, según su clase.
- Una línea de log por llamada que nombre al proveedor que la sirvió, para que la factura se separe y la tasa de failover sea visible.

### Pruébalo antes de la caída

Inyecta errores de rate limit desde el primario en staging y observa cómo se mueve el tráfico. Mide el tiempo hasta la primera respuesta exitosa en el segundo proveedor, y compara el tiempo de primer token y las lecturas de caché durante el failover con el estado estacionario.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué el segundo proveedor cuesta poco en estado estacionario? Esperado: el gateway manda la mayor parte del tráfico al proveedor preferido. El segundo solo carga tráfico durante fallas y drills.
- **Nivel 4:** ¿Qué se rompe primero en un failover sin el layout de prefijo idéntico? Esperado: la caché del segundo proveedor hace miss en cada solicitud, así que la hora de caída cuesta precio completo y el tiempo de primer token salta.
- **Nivel 4:** ¿Qué fallas disparan el failover, y cuáles no? Esperado: errores de servidor, rate limits y timeouts del primario. No un bloqueo de guardrail ni una respuesta malformada, que fallarían igual en el segundo proveedor.

## Respuestas equivocadas

- "Dos proveedores duplican la factura." El segundo proveedor carga tráfico solo durante fallas. El gateway enruta al preferido el resto del tiempo.
- "Ajusta un prompt separado por proveedor." Entonces cada cambio se lanza dos veces y la ruta de fallback deriva. Mantén un layout y un conjunto de evals para ambos.
- "Haz failover ante cualquier error." Un bloqueo de guardrail o un error de esquema se repite en el segundo proveedor y duplica el costo de una solicitud que debería fallar rápido.

## Enseñado en

La [lección de plataformas managed](../../../phases/17-infrastructure-and-production/01-managed-llm-platforms/) fija la política de dos proveedores, la [lección de la capa de routing](../../../phases/13-tools-and-protocols/21-llm-routing-layer/) da aliases y cadenas de fallback, la [lección de AI gateways](../../../phases/17-infrastructure-and-production/19-ai-gateways/) lista las features del gateway, y la [lección de prompt caching](../../../phases/11-llm-engineering/15-prompt-caching/) mantiene el layout cacheable idéntico entre proveedores.