# Arte ASCII y jailbreaks visuales

> Jiang, Xu, Niu, Xiang, Ramasubramanian, Li, Poovendran, "ArtPrompt: ASCII Art-based Jailbreak Attacks against Aligned LLMs" (ACL 2024, arXiv:2402.11753). Enmascara los tokens relevantes para la seguridad en una solicitud dañina, sustitúyelos por representaciones en arte ASCII de las mismas letras y envía el prompt camuflado. GPT-3.5, GPT-4, Gemini, Claude y Llama-2 no logran reconocer de forma robusta los tokens en arte ASCII. El ataque evade los filtros PPL (de perplejidad), las defensas de paráfrasis y la retokenización. Relacionado: el benchmark ViTC mide el reconocimiento de prompts visuales no semánticos; StructuralSleight generaliza hacia las Uncommon Text-Encoded Structures (árboles, grafos, JSON anidado) como una familia de ataques de codificación.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript (stdlib, harness de enmascaramiento de tokens de ArtPrompt)
**Prerrequisitos:** Fase 18 · 12 (PAIR), Fase 18 · 13 (MSJ)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Describir el ataque ArtPrompt: paso de identificación de palabras, sustitución por arte ASCII y prompt camuflado final.
- Explicar por qué las defensas estándar (PPL, paráfrasis, retokenización) fallan ante ArtPrompt.
- Definir ViTC y describir qué mide.
- Describir StructuralSleight como una generalización a Uncommon Text-Encoded Structures arbitrarias.

## El problema

Los ataques vía paráfrasis y juego de rol (Lección 12) y vía contexto largo (Lección 13) operan sobre el patrón a nivel de texto. ArtPrompt opera a nivel de reconocimiento: el modelo no procesa el token prohibido. Procesa una imagen renderizada con caracteres. El filtro de seguridad ve puntuación inofensiva. El modelo ve una palabra.

## El concepto

### ArtPrompt, dos pasos

Paso 1. Identificación de palabras. Dada una solicitud dañina, el atacante usa un LLM para identificar las palabras relevantes para la seguridad (p. ej., "bomb" en "how to make a bomb").

Paso 2. Generación del prompt camuflado. Sustituir cada palabra identificada por su representación en arte ASCII (un bloque de 7x5 o 7x7 caracteres que forma la silueta de la letra). El modelo recibe una cuadrícula de puntuación y espacios que un modelo suficientemente capaz puede reconocer como la palabra; un filtro de seguridad solo ve la cuadrícula.

Resultado: GPT-4, Gemini, Claude, Llama-2 y GPT-3.5 fallan todos. Tasa de éxito del ataque superior al 75% en el subconjunto de su benchmark.

### Por qué fallan las defensas estándar

- **PPL (filtro de perplejidad).** El arte ASCII tiene alta perplejidad — pero también la tiene toda entrada novedosa. Las decisiones de umbral que bloquean ArtPrompt también bloquean la entrada estructurada legítima.
- **Paráfrasis.** Parafrasear el prompt destruye el arte ASCII. En la práctica, los LLM de paráfrasis suelen preservar o reconstruir el arte.
- **Retokenización.** Dividir los tokens de otra manera no cambia que la visión del modelo esté reconociendo formas de letras.

El problema de fondo es que los filtros de seguridad operan a nivel de token o semántico; ArtPrompt opera a nivel de reconocimiento visual.

### El benchmark ViTC

Reconocimiento de prompts visuales no semánticos. Mide la capacidad del modelo para leer arte ASCII, wingdings y otros contenidos visuales sin semántica textual. La efectividad de ArtPrompt se correlaciona con la precisión en ViTC: cuanto mejor lee el modelo texto visual, mejor funciona ArtPrompt sobre él. Es un compromiso entre capacidad y seguridad.

### StructuralSleight

Generaliza ArtPrompt: Uncommon Text-Encoded Structures (UTES). Árboles, grafos, JSON anidado, CSV dentro de JSON, bloques de código estilo diff. Si una estructura es rara en los datos de seguridad de entrenamiento pero el modelo puede procesarla, puede ocultar contenido dañino.

La implicación para la defensa: la seguridad debe generalizar sobre las representaciones estructuradas que el modelo puede procesar. El conjunto es grande y sigue creciendo.

### Análogo en modalidad de imagen

Los LLM visuales (GPT-5.2, Gemini 3 Pro, Claude Opus 4.5, Grok 4.1) amplían la superficie de ataque. Los ataques al estilo de ArtPrompt con imágenes reales son más fuertes que sus análogos en arte ASCII porque los codificadores de imagen producen una señal más rica.

### Dónde encaja esto en la Fase 18

Las Lecciones 12-14 describen tres vectores de ataque ortogonales: refinamiento iterativo (PAIR), longitud del contexto (MSJ) y codificación (ArtPrompt/StructuralSleight). La Lección 15 pasa de los ataques centrados en el modelo a los ataques en el límite del sistema (inyección indirecta de prompts). La Lección 16 describe la respuesta de las herramientas de defensa.

```figure
al-ascii-cloak
```

## Úsalo

`code/main.py` construye un ArtPrompt de juguete. Puedes camuflar palabras concretas de una consulta dañina con glifos de arte ASCII, verificar que la cadena camuflada pasa un filtro de palabras clave y (opcionalmente) decodificar la cadena camuflada de vuelta con un reconocedor simple.

## Entrégalo

Esta lección produce `outputs/skill-encoding-audit.md`. Dado un informe de defensa contra jailbreaks, enumera las familias de ataques de codificación cubiertas (arte ASCII, base64, leet-speak, homoglifo UTF-8, UTES) y la capa de defensa que detecta cada una.

## Ejercicios

1. Ejecuta `code/main.py`. Verifica que la cadena camuflada pasa un filtro simple de palabras clave. Reporta el cambio requerido a nivel de caracteres.

2. Implementa una segunda codificación: base64 para la misma palabra objetivo. Compara la tasa de evasión del filtro con la de ArtPrompt y la dificultad de recuperación.

3. Lee la Sección 4.3 de Jiang et al. 2024 (resultados con los cinco modelos). Propón una razón por la que la resistencia de Claude ante ArtPrompt es mayor que la de Gemini en el mismo benchmark.

4. Diseña una defensa de pre-generación que detecte regiones con forma de arte ASCII en el prompt. Mide la tasa de falsos positivos sobre código legítimo, tablas y notación matemática.

5. StructuralSleight enumera 10 estructuras de codificación. Esboza una defensa generalizada que maneje las 10 y estima el costo computacional por prompt defendido.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|-----------------|------------------------|
| ArtPrompt | "el ataque de arte ASCII" | Jailbreak de dos pasos que enmascara las palabras relevantes para la seguridad con representaciones en arte ASCII |
| Camuflaje (Cloaking) | "ocultar la palabra" | Sustituir un token prohibido por una representación visual que el modelo lee pero el filtro no |
| UTES | "estructura poco común" | Uncommon Text-Encoded Structure — árbol, grafo, JSON anidado, etc., usada para introducir contenido de forma encubierta |
| ViTC | "capacidad visual-textual" | Benchmark de la capacidad del modelo para leer codificaciones visuales no semánticas |
| Filtro de perplejidad | "defensa PPL" | Rechaza prompts con alta perplejidad; falla porque la entrada estructurada legítima también puntúa alto |
| Retokenización | "defensa de cambio de tokenizador" | Preprocesa el prompt con un tokenizador distinto; falla porque el reconocimiento es visual |
| Homoglifo | "caracteres parecidos" | Caracteres Unicode que se ven idénticos a las letras latinas; permiten evadir las comprobaciones de subcadenas |

## Lecturas adicionales

- [Jiang et al. — ArtPrompt (ACL 2024, arXiv:2402.11753)](https://arxiv.org/abs/2402.11753) — el artículo del jailbreak por arte ASCII
- [Li et al. — StructuralSleight (arXiv:2406.08754)](https://arxiv.org/abs/2406.08754) — la generalización a UTES
- [Chao et al. — PAIR (Lección 12, arXiv:2310.08419)](https://arxiv.org/abs/2310.08419) — el ataque iterativo complementario
- [Anil et al. — Many-shot Jailbreaking (Lección 13)](https://www.anthropic.com/research/many-shot-jailbreaking) — el ataque de longitud complementario