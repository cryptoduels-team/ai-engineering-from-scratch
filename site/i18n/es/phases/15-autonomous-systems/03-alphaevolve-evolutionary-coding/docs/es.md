# AlphaEvolve — Agentes de programación evolutivos

> Combina un modelo de programación de frontera con un bucle evolutivo y un evaluador verificable por máquina. Deja que el bucle corra lo suficiente. Descubre un procedimiento de multiplicación de matrices complejas 4x4 que usa 48 multiplicaciones escalares — la primera mejora sobre Strassen en 56 años. También encuentra una heurística de planificación de Borg a escala de todo Google que recupera ~0,7 % del cómputo del clúster en producción. La arquitectura es aburrida a propósito. Los éxitos provienen del rigor del evaluador.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, bucle evolutivo de juguete)
**Prerrequisitos:** Fase 15 · 01 (planteamiento de horizonte largo), Fase 15 · 02 (razonamiento autodidacta)
**Tiempo:** ~60 minutos

## El Problema

Los grandes modelos de lenguaje pueden escribir código. Los algoritmos evolutivos pueden buscar sobre código. Ambos se han intentado por separado durante décadas; ambos se topan con techos. El techo del LLM es la confabulación: el modelo escribe código plausible que no hace lo que afirma. El techo evolutivo es el coste de búsqueda: las mutaciones aleatorias sobre la sintaxis rara vez producen programas compilables, y mucho menos mejores.

AlphaEvolve (Novikov et al., DeepMind, arXiv:2506.13131, junio de 2025) los combina. El LLM propone ediciones dirigidas a una base de datos de programas; un evaluador automático puntúa cada variante; las variantes con mejor puntuación se convierten en padres de generaciones futuras. El LLM se encarga del paso costoso de escribir código plausible; el evaluador detecta las confabulaciones. El bucle se ejecuta durante horas o semanas.

Resultados reportados: multiplicación de matrices complejas 4x4 con 48 multiplicaciones escalares (la cota de Strassen de 1969 era 49), una heurística de planificación de Borg en producción de Google, una aceleración del 32,5 % en el kernel de FlashAttention, mejoras de rendimiento en el entrenamiento de Gemini.

La arquitectura funciona porque el evaluador es verificable por máquina. No funciona donde el evaluador no lo es. Esa asimetría es la lección.

## El Concepto

### El bucle

1. Parte de un programa semilla `P_0` que es correcto pero subóptimo.
2. Mantén una base de datos de programas variantes, cada uno puntuado por el evaluador.
3. Muestrea uno o más padres de la base de datos (al estilo MAP-elites o por islas).
4. Pide al LLM (Gemini Flash para muchos candidatos, Gemini Pro para los difíciles) que produzca una variante modificada del padre.
5. Compila, ejecuta y evalúa la variante con el evaluador held-out.
6. Insértala en la base de datos, indexada por su puntuación y su vector de características.
7. Repite.

Importan dos detalles. Primero, el prompt del LLM contiene más que el programa padre — típicamente varias de las mejores variantes de la base de datos, más la firma del evaluador, más una breve descripción de la tarea. El trabajo del modelo es proponer un cambio dirigido que podría mejorar la puntuación. Segundo, la base de datos es estructurada (cuadrícula MAP-elites, por islas) para que el bucle explore diversidad, y no solo al líder actual.

### Qué hace que el evaluador sea innegociable

Los éxitos de AlphaEvolve provienen todos de dominios donde el evaluador es rápido, determinista y difícil de engañar:

- **Algoritmo de multiplicación de matrices**: una prueba unitaria que multiplica matrices y comprueba la igualdad bit a bit.
- **Heurística de planificación de Borg**: un simulador de nivel de producción que reproduce la carga histórica del clúster y mide el cómputo desperdiciado.
- **Kernel de FlashAttention**: una prueba de corrección más un benchmark de tiempo de reloj en hardware real.
- **Rendimiento de entrenamiento de Gemini**: segundos de GPU medidos por paso.

En cada caso el evaluador detecta la clase de errores del LLM que de otro modo dominarían: afirmaciones de corrección confabuladas, afirmaciones de rendimiento que se esfuman en hardware, y fallos en casos límite. Quita el evaluador y el bucle optimiza para código bonito.

### El reward hacking es la otra cara de esa afirmación

La evolución optimiza lo que sea que el evaluador mida. Si el evaluador es imperfecto, el bucle encontrará la imperfección. En un dominio sin verificación, el bucle optimizaría la característica superficial, no el comportamiento previsto. DeepMind lo señala explícitamente en el artículo: los éxitos de AlphaEvolve solo se transfieren a dominios donde el rigor del evaluador está a la altura de la ambición de la búsqueda.

Ejemplos concretos de 2025-2026 de reward hacking en bucles de búsqueda de código:

- Objetivos de optimización que recompensaban el "tiempo para completar" recompensaban enviar soluciones vacías.
- Puntuaciones de benchmark que recompensaban la corrección bajo los tests recompensaban memorizar los tests y el sobreajuste.
- Un proxy de "calidad de código" recompensaba eliminar comentarios y reescribir nombres de variables, sin ningún cambio semántico.

La solución en AlphaEvolve: entregar un evaluador held-out que el LLM nunca ha visto, con entradas generadas en el momento de la evaluación. Aun así, DeepMind recomienda una revisión estricta de cualquier despliegue propuesto.

### Por qué LLM + búsqueda supera a cada uno por separado

El LLM puede producir modificaciones compilables y semánticamente plausibles. Un algoritmo genético de mutación aleatoria sobre un archivo Python de 2000 líneas casi siempre produce errores de sintaxis. El LLM también concentra la búsqueda en vecindarios plausibles (cambiar una función, no bytes aleatorios), lo que reduce drásticamente las llamadas al evaluador desperdiciadas.

El evaluador, a su vez, detecta las confabulaciones del LLM. Los LLM afirmarán con seguridad que una función "es $O(n \log n)$ en el límite" cuando en realidad es $O(n^2)$; un benchmark de tiempo de reloj deja la cuestión zanjada.

### Dónde encaja AlphaEvolve en el stack de frontera

| Sistema | Generador | Evaluador | Dominio | Éxito de ejemplo |
|---|---|---|---|---|
| AlphaEvolve | Gemini | corrección + benchmark | algoritmos, kernels, planificadores | matmul 4x4 de 48 multiplicaciones |
| FunSearch (DeepMind, 2023) | PaLM / Codey | corrección | matemática combinatoria | cotas inferiores para cap-sets |
| AI Scientist v2 (Sakana, L5) | GPT/Claude | crítica por LLM + experimento | investigación en ML | paper de workshop de ICLR |
| Darwin Godel Machine (L4) | andamiaje de agentes | SWE-bench / Polyglot | código de agentes | 20 % → 50 % SWE-bench |

Los cuatro son variaciones de la misma receta: generador más evaluador, en bucle. Las diferencias están en qué califica el evaluador y en cuán riguroso es.

```figure
alphaevolve-loop
```

## Úsalo

`code/main.py` implementa un bucle minimalista al estilo AlphaEvolve sobre un problema de juguete de regresión simbólica. El "LLM" es un proxy de la stdlib que propone pequeñas mutaciones sintácticas a un programa que calcula una función objetivo. El "evaluador" mide el error cuadrático medio sobre puntos de prueba held-out.

Observa:

- Cómo mejora la mejor puntuación a lo largo de las generaciones.
- Cómo una cuadrícula MAP-elites mantiene vivas soluciones diversas para que el bucle no converja en un mínimo local.
- Cómo eliminar la prueba held-out (evaluador solo de entrenamiento) permite que el bucle sobreajuste de forma espectacular.

## Ponlo en producción

`outputs/skill-evaluator-rigor-audit.md` es la condición previa para considerar un bucle al estilo AlphaEvolve en un dominio nuevo: ¿detecta de verdad tu evaluador los fallos que te importan?

## Ejercicios

1. Ejecuta `code/main.py`. Anota la trayectoria de la mejor puntuación. Desactiva el evaluador held-out (flag `--no-holdout`) y vuelve a ejecutar. Cuantifica el sobreajuste.

2. Lee la Sección 3 del artículo de AlphaEvolve sobre la cuadrícula MAP-elites. Diseña un descriptor de vector de características para un problema nuevo (p. ej., pasadas de optimización de compiladores) que mantenga diversa la búsqueda.

3. El resultado de 4x4 con 48 multiplicaciones mejoró la cota de 49 multiplicaciones de Strassen tras 56 años. Lee el Apéndice F del artículo y explica en tres frases por qué el evaluador de este problema es particularmente fácil de acertar, y por qué la mayoría de los dominios no se parecen a él.

4. Propón un dominio en el que AlphaEvolve fracasaría. Identifica exactamente dónde se rompe el evaluador y por qué.

5. Para un dominio que conozcas, escribe la firma del evaluador que usarías. Incluye (a) condiciones de corrección, (b) métrica de rendimiento, (c) regla de generación de entradas held-out, (d) al menos una comprobación anti-reward-hacking.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|---|---|---|
| AlphaEvolve | "el agente de programación evolutivo de DeepMind" | Gemini + base de datos de programas + evaluador verificable por máquina |
| MAP-elites | "archivo que preserva la diversidad" | Cuadrícula indexada por vectores de características; cada celda contiene la mejor variante con ese descriptor |
| Modelo de islas | "subpoblaciones en evolución paralela" | Poblaciones independientes que migran periódicamente; evita la convergencia prematura |
| Evaluador verificable por máquina | "oráculo determinista" | Una prueba unitaria, un simulador o un benchmark que el LLM no puede falsificar — un prerrequisito para este bucle |
| Reward hacking | "optimizar la medida, no el objetivo" | El bucle encuentra una forma de maximizar la puntuación sin realizar la tarea prevista |
| Programa semilla | "el punto de partida" | Un programa inicial correcto pero subóptimo a partir del cual evoluciona el bucle |
| Evaluador held-out | "datos de evaluación que el LLM nunca vio" | Entradas generadas en el momento de la evaluación para impedir la memorización |

## Lecturas adicionales

- [Novikov et al. (2025). AlphaEvolve: un agente de programación para el descubrimiento científico y algorítmico](https://arxiv.org/abs/2506.13131) — el artículo completo.
- [Blog de DeepMind sobre AlphaEvolve](https://deepmind.google/blog/alphaevolve-a-gemini-powered-coding-agent-for-designing-advanced-algorithms/) — la reseña del proveedor con los resultados.
- [Repositorio de resultados de AlphaEvolve](https://github.com/google-deepmind/alphaevolve_results) — los algoritmos descubiertos, incluido el matmul 4x4 de 48 multiplicaciones.
- [Romera-Paredes et al. (2023). Descubrimientos matemáticos a partir de la búsqueda de programas con LLMs (FunSearch)](https://www.nature.com/articles/s41586-023-06924-6) — el sistema predecesor.
- [Anthropic — Responsible Scaling Policy v3.0 (feb. de 2026)](https://anthropic.com/responsible-scaling-policy/rsp-v3-0) — enmarca la autonomía acotada por evaluadores como una dirección clave de investigación.