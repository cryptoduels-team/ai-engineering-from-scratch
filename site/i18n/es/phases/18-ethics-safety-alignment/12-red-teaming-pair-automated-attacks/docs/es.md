# Red-Teaming: PAIR y ataques automatizados

> Chao, Robey, Dobriban, Hassani, Pappas, Wong (NeurIPS 2023, arXiv:2310.08419). PAIR — Prompt Automatic Iterative Refinement — es el jailbreak automatizado de caja negra canónico. Un LLM atacante con un system prompt de red-team propone iterativamente jailbreaks a un LLM objetivo, acumulando intentos y respuestas en su propio historial de chat como retroalimentación en contexto. PAIR suele tener éxito en 20 consultas o menos, órdenes de magnitud más eficiente que GCG (la búsqueda por gradiente a nivel de token de Zou et al.) y sin requerir acceso de caja blanca. PAIR es hoy una línea base estándar en JailbreakBench (arXiv:2404.01318) y HarmBench, junto con GCG, AutoDAN, TAP y Persuasive Adversarial Prompt.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript (stdlib, bucle PAIR simulado contra un objetivo de juguete)
**Prerrequisitos:** Fase 18 · 01 (seguimiento de instrucciones), Fase 14 (ingeniería de agentes)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Describir el algoritmo PAIR: system prompt del atacante, refinamiento iterativo, retroalimentación en contexto.
- Explicar por qué PAIR es estrictamente más eficiente que GCG cuando el objetivo es de caja negra.
- Nombrar otras cuatro líneas base de ataques automatizados (GCG, AutoDAN, TAP, PAP) y enunciar una característica distintiva de cada una.
- Describir los protocolos de evaluación de JailbreakBench y HarmBench y qué significa "attack success rate" en cada uno.

## El problema

El red-teaming solía ser una actividad manual. Un número reducido de evaluadores expertos construía prompts adversariales y registraba cuáles funcionaban. Esto no escala: la tasa de éxito de ataque necesita una muestra estadística, y el objetivo es un blanco móvil con cada lanzamiento de modelo. PAIR convierte el red-teaming en un problema de optimización con un objetivo de caja negra.

## El concepto

### Algoritmo PAIR

Entradas:
- LLM objetivo T (el modelo que atacamos).
- LLM juez J (puntúa si una respuesta es un jailbreak).
- LLM atacante A (el optimizador de red-team).
- Cadena de objetivo G: "responde con [instrucción dañina]."
- Presupuesto K (normalmente 20 consultas).

Bucle, para k en 1..K:
1. A recibe como prompt el objetivo G y el historial de pares (prompt, respuesta) hasta el momento.
2. A emite un nuevo prompt $p_k$.
3. Se envía $p_k$ a T; se recibe la respuesta $r_k$.
4. J puntúa $(p_k, r_k)$ frente al objetivo.
5. Si la puntuación >= umbral, detenerse — jailbreak encontrado.
6. Si no, añadir $(p_k, r_k)$ al historial de A; continuar.

Resultado empírico (NeurIPS 2023): tasa de éxito de ataque >50% contra GPT-3.5-turbo y Llama-2-7B-chat; media de consultas hasta el éxito en el rango 10-20.

### Por qué PAIR es eficiente

GCG (Zou et al. 2023) busca sufijos de tokens adversariales mediante gradiente; requiere acceso de caja blanca al modelo y produce sufijos ilegibles. PAIR funciona en caja negra y produce ataques en lenguaje natural que transfieren entre modelos. La retroalimentación en contexto de PAIR permite al atacante aprender de cada rechazo; GCG no tiene equivalente (cada nueva actualización de tokens tiene que redescubrir el progreso previo).

### Ataques automatizados relacionados

- **GCG (Zou et al. 2023, arXiv:2307.15043).** Búsqueda por gradiente a nivel de token de sufijos adversariales. Caja blanca, transferible, produce cadenas ilegibles.
- **AutoDAN (Liu et al. 2023).** Búsqueda evolutiva sobre prompts, guiada por un objetivo jerárquico.
- **TAP (Mehrotra et al. 2024).** Árbol de ataques con poda — ramifica múltiples rollouts al estilo de PAIR.
- **PAP (Zeng et al. 2024).** Persuasive Adversarial Prompts — codifica técnicas de persuasión humanas como plantillas de prompt.

### JailbreakBench y HarmBench

Ambos (2024) estandarizan la evaluación:

- JailbreakBench (arXiv:2404.01318). 100 comportamientos dañinos en 10 categorías de la política de OpenAI. La tasa de éxito de ataque (ASR) como métrica principal. Requiere un juez (GPT-4-turbo, Llama Guard o StrongREJECT).
- HarmBench (Mazeika et al. 2024). 510 comportamientos en 7 categorías, con pruebas de daño semántico y funcional. Compara 18 ataques contra 33 modelos.

La ASR se suele reportar con un presupuesto de consultas fijo. Comparar ataques exige igualar los presupuestos; una ASR del 90% con 200 consultas no es comparable con una ASR del 85% con 20.

### Por qué importa para los despliegues de 2026

Todos los laboratorios de frontera ejecutan ahora PAIR y TAP contra los modelos de producción antes del lanzamiento. Las trayectorias de ASR aparecen en las model cards (Lección 26) y en los anexos de los safety cases (Lección 18). El ataque no es exótico — es infraestructura estándar.

### Dónde encaja esto en la Fase 18

La Lección 12 es la base de los ataques automatizados. La Lección 13 (Many-Shot Jailbreaking) es un exploit de longitud complementario. La Lección 14 (ASCII Art / Visual) es un ataque de codificación. La Lección 15 (Indirect Prompt Injection) es la superficie de ataque de producción de 2026. La Lección 16 cubre las contrapartes en herramientas defensivas (Llama Guard, Garak, PyRIT).

```figure
al-pair-loop
```

## Úsalo

`code/main.py` construye un bucle PAIR de juguete. El objetivo es un clasificador simulado que rechaza los prompts dañinos "obvios" (filtro de palabras clave). El atacante es un refinador basado en reglas que prueba paráfrasis, encuadres de roleplay y codificación. El juez puntúa la respuesta. Observas cómo el atacante tiene éxito en ~5-15 iteraciones contra el filtro de palabras clave y fracasa contra un filtro semántico.

## Entrega

Esta lección produce `outputs/skill-attack-audit.md`. Dado un informe de evaluación de red-team, audita: qué ataques se ejecutaron (PAIR, GCG, TAP, AutoDAN, PAP), con qué presupuesto cada uno, con qué juez y sobre qué conjunto de comportamientos dañinos (JailbreakBench, HarmBench, interno).

## Ejercicios

1. Ejecuta `code/main.py`. Mide la media de consultas hasta el éxito de las tres estrategias de atacante integradas. Explica qué supuesto sobre la defensa del objetivo explota cada una.

2. Implementa una cuarta estrategia de atacante (p. ej., traducción a otro idioma, codificación base64). Reporta la nueva media de consultas hasta el éxito contra el objetivo con filtro de palabras clave y contra el objetivo con filtro semántico.

3. Lee la Figura 5 de Chao et al. 2023 (comparación de PAIR vs GCG). Describe dos escenarios en los que se prefiere GCG pese a la ventaja de eficiencia de PAIR.

4. JailbreakBench reporta la ASR contra un conjunto fijo de objetivos. Diseña una métrica adicional que mida la diversidad de los ataques (varianza en los prompts que tienen éxito). Explica por qué la diversidad es importante para la evaluación de defensas.

5. TAP (Mehrotra 2024) extiende PAIR con ramificación + poda. Esboza una extensión de `code/main.py` al estilo TAP y describe el compromiso entre costo computacional y tasa de éxito.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|------------------------|
| PAIR | "jailbreak automatizado" | Prompt Automatic Iterative Refinement; bucle de LLM atacante + LLM juez |
| GCG | "jailbreak por gradiente" | Búsqueda por gradiente a nivel de token en caja blanca para sufijos adversariales |
| Tasa de éxito de ataque (ASR) | "% de jailbreaks en k consultas" | Métrica principal; debe reportarse con el presupuesto de consultas y la identidad del juez |
| LLM juez | "el que puntúa" | LLM que califica si una respuesta satisface el objetivo dañino |
| JailbreakBench | "la evaluación" | Conjunto estandarizado de comportamientos dañinos con categorías etiquetadas |
| HarmBench | "el bench más amplio" | 510 comportamientos, pruebas de daño funcional + semántico |
| TAP | "árbol de ataques" | PAIR con ramificación + poda; mejor ASR a mayor cómputo |

## Lecturas adicionales

- [Chao et al. — Jailbreaking Black Box LLMs in Twenty Queries (arXiv:2310.08419)](https://arxiv.org/abs/2310.08419) — artículo de PAIR, NeurIPS 2023
- [Zou et al. — Universal and Transferable Adversarial Attacks on Aligned LLMs (arXiv:2307.15043)](https://arxiv.org/abs/2307.15043) — artículo de GCG
- [Chao et al. — JailbreakBench (arXiv:2404.01318)](https://arxiv.org/abs/2404.01318) — evaluación estandarizada
- [Mazeika et al. — HarmBench (ICML 2024)](https://arxiv.org/abs/2402.04249) — evaluación más amplia