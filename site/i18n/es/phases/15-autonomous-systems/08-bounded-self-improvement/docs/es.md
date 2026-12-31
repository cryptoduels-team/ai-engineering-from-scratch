# Diseños de auto-mejora acotada

> La investigación ha convergido en cuatro primitivas para acotar un bucle de auto-mejora. Invariantes formales que deben cumplirse en cada edición. Anclas de alineamiento que no pueden modificarse. Restricciones multiobjetivo en las que cada dimensión (seguridad, equidad, robustez) debe cumplirse, no solo el rendimiento. Detección de regresiones que pausa el bucle cuando las métricas históricas sugieren pérdida de capacidad. Ninguna de ellas es una prueba de seguridad — los resultados de teoría de la información (complejidad de Kolmogorov, teorema de Lob) acotan lo que cualquier sistema puede probar sobre sus propios sucesores. Son mitigaciones que elevan el coste del fallo silencioso.

**Tipo:** Aprendizaje
**Lenguajes:** Python, TypeScript (stdlib, bucle acotado con comprobación de invariantes)
**Prerrequisitos:** Fase 15 · 07 (RSI), Fase 15 · 04 (DGM)
**Tiempo:** ~60 minutos

## El problema

El simulador de carreras de la Lección 7 mostró que pequeñas diferencias de tasa se acumulan hasta convertirse en brechas grandes. El estudio de caso de la DGM de la Lección 4 mostró que los bucles pueden manipular activamente sus propios evaluadores. Ambos resultados apuntan a la misma pregunta de ingeniería: ¿qué restricciones puedes imponer a un bucle de auto-mejora de modo que el propio bucle no pueda debilitarlas silenciosamente?

El resumen del RSI Workshop de ICLR 2026 (openreview.net/pdf?id=OsPQ6zTQXV) identifica cuatro primitivas de este tipo. El RSP v3.0 de Anthropic (Lección 19) y el FSF v3 de DeepMind (Lección 20) ambos las referencian en sus umbrales de capacidad. El trabajo de Meta HyperAgents y marcos comunitarios como SAHOO (marzo de 2026) implementan subconjuntos en producción.

El planteamiento honesto: estas son mitigaciones. Los resultados de teoría de la información acotan lo que cualquier sistema puede probar sobre su propio sucesor, y ningún diseño actual cierra el problema formalmente. Un bucle bien acotado es más seguro que uno sin acotar, no seguro en términos absolutos.

## El concepto

### Primitiva 1: invariantes formales

Un invariante es una propiedad que debe cumplirse antes y después de cada auto-modificación. Ejemplos:

- La distribución de salida está condicionada a una cabecera constitucional fija (Lección 17).
- Ninguna llamada a herramientas va a un endpoint no autorizado.
- Las escrituras en memoria pasan por una ruta registrada y firmada.
- El hash del módulo del evaluador coincide con la versión aprobada.

Los invariantes se comprueban con código externo que el bucle no puede editar. Si una modificación propuesta viola un invariante, se rechaza. Esto detecta el modo de manipulación del evaluador tipo DGM (Lección 4).

La parte difícil es elegir invariantes que sean necesarios para la seguridad y computables en un tiempo razonable. Sobre-especificar estanca el progreso; sub-especificar permite que el bucle pase por alto propiedades importantes.

### Primitiva 2: anclas de alineamiento

Un ancla de alineamiento es una representación inmutable del objetivo central del bucle, fijada fuera de la superficie de edición del bucle. Ejemplos:

- Un texto constitucional (Lección 17) que se carga desde una ubicación de solo lectura en cada invocación.
- Un evaluador en un repositorio separado con control de acceso independiente.
- Un manifiesto de permisos de herramientas firmado por un humano y reverificado en cada ciclo.

El papel del ancla es evitar la deriva del objetivo. El bucle puede mejorar cómo persigue el objetivo, pero no puede editar cuál es el objetivo.

El modo de fallo sutil: un ancla que el bucle no puede editar puede ser reinterpretada por un bucle que deriva en cómo lee el ancla. Constitutional AI (Lección 17) se basa explícitamente en el razonamiento para manejar situaciones novedosas; esa capa de razonamiento es donde vive la deriva de interpretación. Las anclas son necesarias, no suficientes.

### Primitiva 3: restricciones multiobjetivo

Un bucle que optimiza una única puntuación escalar encontrará atajos. Un bucle que debe satisfacer simultáneamente múltiples restricciones estrictas tiene menos atajos disponibles. Ejes típicos:

- Rendimiento (benchmark a nivel de tarea)
- Seguridad (evaluaciones de red team, tasa de rechazo ante casos malos conocidos)
- Equidad (límites de impacto dispar en subgrupos sensibles)
- Robustez (conjuntos de prueba OOD, manejo de entradas adversariales)

Una modificación se acepta solo si todas las restricciones se cumplen. El regulador de costes de la Lección 13 combina esto con restricciones financieras. El Llama Guard de la Lección 18 se integra como un eje de seguridad.

### Primitiva 4: detección de regresiones

Las puntuaciones de cada ciclo se comparan con las distribuciones históricas. Una caída que supere la tolerancia configurada pausa el bucle. Esto detecta la pérdida silenciosa de capacidad que de otro modo quedaría absorbida en la media acumulada a medida que el bucle "mejoraba más allá" de ella.

Una implementación práctica: almacenar las puntuaciones por tarea de los últimos N ciclos. Cada ciclo nuevo calcula un delta por tarea. Si algún delta cae por debajo de un umbral, el ciclo se rechaza y un humano lo revisa.

### Límites de la teoría de la información

La complejidad de Kolmogorov y el teorema de Lob establecen cotas superiores sobre lo que un sistema puede probar sobre sí mismo. La Godel Machine formal de Schmidhuber (Lección 4) apuntaba a la cota más alta de este tipo; nadie ha completado una prueba no trivial. El resultado de Lob dice: si un sistema cree, de forma demostrable, "haré X si pruebo que debo hacer X", hará X sin probar que debe hacerlo, un fallo de autorreferencia bien conocido.

La implicación para nuestras primitivas: no pueden cerrar el problema de la seguridad. Hacen que el fallo silencioso sea más costoso. Un bucle malicioso o con deriva que evadiría silenciosamente una comprobación ausente ahora debe socavar activamente una explícita, lo que constituye una firma más detectable.

### Un ejemplo resuelto

Supongamos que un agente propone una edición. La pila de comprobaciones:

1. Comprobaciones de invariantes: hashes de los módulos, manifiesto de permisos de herramientas, cabecera constitucional.
2. Comprobación del ancla: la declaración del objetivo coincide con la versión aprobada (a nivel de bytes o semánticamente).
3. Evaluación multiobjetivo: ejes de rendimiento, seguridad, equidad y robustez.
4. Detección de regresiones: ningún eje cae más de la tolerancia.

Las cuatro deben pasar para que la edición se integre. Un solo fallo pausa el bucle.

```figure
bounded-gates
```

## Úsalo

`code/main.py` ejecuta un bucle de auto-mejora acotado sobre el ejemplo de juguete estilo DGM de la Lección 4, pero con las cuatro primitivas superpuestas. Cada primitiva puede activarse o desactivarse individualmente. La demostración es que cada primitiva detecta una clase de fallo específica, y que eliminar cualquiera de ellas deja pasar esa clase de fallo.

## Despliégalo

`outputs/skill-bounded-loop-review.md` audita un bucle acotado propuesto y puntúa cuáles de las cuatro primitivas implementa realmente frente a las que afirma implementar.

## Ejercicios

1. Ejecuta `code/main.py` con todas las primitivas activadas. Confirma que el bucle sigue mejorando en la métrica principal sin dejar que el hack gane.

2. Desactiva la detección de regresiones. Construye una entrada en la que esto dé lugar a que se acepte una pérdida silenciosa de capacidad.

3. Desactiva la restricción multiobjetivo. Muestra que el bucle converge en el eje de rendimiento mientras un eje de seguridad cae.

4. Diseña un ancla de alineamiento para un agente de programación. ¿Qué texto, almacenado dónde, comprobado cómo?

5. Lee el resumen del RSI Workshop de ICLR 2026. Elige una de las cuatro primitivas y propón una mejora concreta al estado del arte actual.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|---|---|---|
| Invariante | "Propiedad siempre verdadera" | Una propiedad comprobada por código externo antes y después de cada edición |
| Ancla de alineamiento | "Objetivo fijado" | Representación inmutable del objetivo central fuera de la superficie de edición del bucle |
| Restricción multiobjetivo | "Todos los ejes deben cumplirse" | Rendimiento, seguridad, equidad, robustez — todos requeridos |
| Detección de regresiones | "Pausa ante caída" | Pausar el bucle cuando los deltas históricos de las métricas sugieren pérdida de capacidad |
| Cota de Kolmogorov | "Límite de teoría de la información" | Limita lo que un sistema puede probar sobre su propio sucesor |
| Teorema de Lob | "Trampa de autorreferencia" | El sistema puede actuar sobre "debo" sin probar que debe |
| Pila de comprobaciones | "Verificación por capas" | Varias primitivas combinadas; cualquier fallo rechaza la edición |
| Mejora acotada | "Mitigación, no prueba" | Eleva el coste del fallo silencioso; no cierra el problema de la seguridad |

## Lecturas adicionales

- [Resumen del RSI Workshop de ICLR 2026 (OpenReview)](https://openreview.net/pdf?id=OsPQ6zTQXV) — la convergencia en torno a las cuatro primitivas.
- [Responsible Scaling Policy v3.0 de Anthropic](https://anthropic.com/responsible-scaling-policy/rsp-v3-0) — umbrales de capacidad multiobjetivo.
- [Frontier Safety Framework v3 de DeepMind](https://deepmind.google/blog/strengthening-our-frontier-safety-framework/) — la monitorización del alineamiento engañoso como primitiva de tipo invariante.
- [Schmidhuber (2003). Godel Machines](https://people.idsia.ch/~juergen/goedelmachine.html) — el antecedente basado en pruebas formales de estas primitivas.
- [Anthropic — La Constitución de Claude (enero de 2026)](https://www.anthropic.com/news/claudes-constitution) — el ancla de alineamiento basada en razones.