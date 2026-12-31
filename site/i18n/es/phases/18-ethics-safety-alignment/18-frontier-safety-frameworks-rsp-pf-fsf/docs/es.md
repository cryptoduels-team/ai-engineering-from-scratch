# Marcos de seguridad de frontera — RSP, PF, FSF

> Tres marcos de los grandes laboratorios definen la gobernanza sectorial de la capacidad de frontera en 2026. La Responsible Scaling Policy v3.0 de Anthropic (febrero de 2026) introduce una escala de niveles de seguridad de IA (AI Safety Levels, ASL-1 a ASL-5+), modelada sobre los niveles de bioseguridad, con ASL-3 activado en mayo de 2025 para modelos relevantes a CBRN. El Preparedness Framework v2 de OpenAI (abril de 2025) define cinco criterios para las capacidades rastreadas y separa los Capabilities Reports de los Safeguards Reports. El Frontier Safety Framework v3.0 de DeepMind (septiembre de 2025) introduce los Critical Capability Levels (CCL), incluido un nuevo CCL de manipulación dañina (Harmful Manipulation). Los tres incluyen ahora cláusulas de ajuste por competencia que permiten aplazamientos si laboratorios pares lanzan sin salvaguardas comparables. La alineación entre laboratorios sigue siendo estructural, no terminológica: «Capability Thresholds», «High Capability thresholds» y «Critical Capability Levels» denotan construcciones análogas.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 18 · 17 (WMDP), Fase 18 · 07-09 (fallos de engaño)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Describe la estructura de niveles ASL de Anthropic y qué activó el ASL-3.
- Enuncia los cinco criterios del Preparedness Framework v2 de OpenAI para las capacidades rastreadas.
- Describe la estructura de Critical Capability Levels de DeepMind y el CCL de Harmful Manipulation.
- Explica las cláusulas de ajuste por competencia y por qué importan para la dinámica de carrera.
- Define un caso de seguridad (safety case) y describe la estructura de tres pilares (monitorización, ilegibilidad, incapacidad).

## El problema

Las lecciones 7-17 establecen que el engaño es posible, que existen capacidades de doble uso y que la evaluación tiene límites. Un laboratorio con un modelo de capacidad de frontera necesita una estructura de gobernanza interna que:
- Define umbrales para cuándo se requieren nuevas salvaguardas.
- Define las evaluaciones requeridas antes de escalar.
- Describa cómo es un caso de seguridad.
- Maneja el problema de la dinámica de carrera (si los competidores lanzan sin salvaguardas, ¿qué haces?).

Los tres marcos de 2025-2026 son el estado del arte — imperfectos, en evolución y lo bastante alineados entre laboratorios como para que la pregunta de gobernanza sea ya si los marcos son adecuados, no si existen.

## El concepto

### Anthropic Responsible Scaling Policy v3.0 (febrero de 2026)

Estructura ASL:
- ASL-1: no es un modelo de frontera (subsumido por una línea base más débil que la frontera).
- ASL-2: línea base de frontera actual; desplegado con las salvaguardas habituales.
- ASL-3: riesgo sustancialmente mayor de uso indebido catastrófico; capacidades relevantes a CBRN. Activado en mayo de 2025.
- ASL-4: cruce del umbral de AI R&D-2; modelos que pueden automatizar la investigación en IA de nivel inicial.
- ASL-5+: AI R&D avanzado; modelos que aceleran drásticamente el escalado efectivo.

Novedades en v3.0:
- Frontier Safety Roadmaps (públicos en versión censurada).
- Risk Reports (trimestrales, algunos revisados externamente).
- El AI R&D se desagrega en AI R&D-2 y AI R&D-4.
- Una vez cruzado el AI R&D-4, se requiere un caso de seguridad afirmativo que identifique los riesgos de desalineación derivados de modelos que persiguen objetivos desalineados.

### OpenAI Preparedness Framework v2 (15 de abril de 2025)

Cinco criterios para las capacidades rastreadas:
- **Plausible.** Existe un modelo de amenaza razonable.
- **Measurable.** Es posible una evaluación empírica.
- **Severe.** El daño es grande.
- **Net-new.** No es un riesgo preexistente escalado.
- **Instantaneous-or-irremediable.** El daño ocurre rápido o no puede deshacerse.

Las capacidades que cumplen los cinco quedan rastreadas. Las demás, no.

Resto de la estructura del PF v2:
- Separa los Capabilities Reports (qué puede hacer el modelo) de los Safeguards Reports (qué controles existen).
- Revisiones del Safety Advisory Group.
- El liderazgo aprueba; el Safety & Security Committee del consejo directivo supervisa.
- «Cláusula de ajuste» (adjustment clause): OpenAI puede reducir los requisitos si otro laboratorio lanza sin salvaguardas comparables.

### DeepMind Frontier Safety Framework v3.0 (septiembre de 2025)

Critical Capability Levels (CCL) por dominio:
- Bioweapon Uplift
- Cyber Uplift
- ML R&D Acceleration
- Harmful Manipulation (nuevo en v3.0): modelos que podrían cambiar sustancialmente creencias/comportamiento en contextos de alto riesgo.

La v2.0 (febrero de 2025) añadió una sección sobre alineación engañosa (Deceptive Alignment) y niveles de seguridad más altos para los CCL de ML R&D.

### Alineación entre laboratorios

- Anthropic «Capability Thresholds».
- DeepMind «Critical Capability Levels».
- OpenAI «High Capability thresholds».

No existe una terminología estándar del sector. Alineación estructural: cada uno de los tres marcos define umbrales escalonados de capacidad con criterios de evaluación publicados. Los tres incluyen cláusulas de ajuste por competencia (desde 2025 en adelante).

### Casos de seguridad

Un caso de seguridad es un argumento escrito de que un despliegue es aceptablemente seguro bajo supuestos de peor caso. La estructura estándar apunta a tres pilares:

- **Monitorización.** ¿Podemos detectar el mal comportamiento si ocurre?
- **Ilegibilidad.** ¿Carece el modelo de la capacidad de ejecutar un plan coherente para causar daño?
- **Incapacidad.** ¿Carece el modelo de la capacidad de causar el daño en cuestión?

Los distintos casos de seguridad apuntan a pilares distintos. Para un caso de ASL-3 CBRN, la incapacidad (vía unlearning) es el objetivo principal. Para la alineación engañosa, los objetivos son la monitorización y la ilegibilidad. Para el cyber uplift, los tres son relevantes.

### El problema de la dinámica de carrera

Las cláusulas de ajuste por competencia son controvertidas. Los críticos sostienen que crean una carrera hacia el fondo: si los tres laboratorios van a reducir los requisitos cuando un competidor deserte, el equilibrio se desplaza hacia la deserción. Los defensores sostienen que la alternativa (salvaguardas unilaterales) produce peores resultados si el laboratorio que deserta es menos consciente de la seguridad.

La AISI del Reino Unido, la CAISI de EE. UU. y la AI Office de la UE (Lección 24) son las contrapartes externas de gobernanza. Los marcos de los laboratorios son voluntarios; los marcos regulatorios están emergiendo.

### Dónde encaja esto en la Fase 18

Las lecciones 17-18 son la capa de medición y gobernanza sobre los análisis de engaño y de red teaming. Las lecciones 19-24 cubren bienestar, sesgo, privacidad, marcas de agua y estructura regulatoria. La lección 28 traza un mapa del ecosistema de investigación (MATS, Redwood, Apollo, METR) que operacionaliza las evaluaciones.

```figure
al-asl-ladder
```

## Úsalo

No hay código para esta lección. Lee las tres fuentes primarias: RSP v3.0, PF v2 y FSF v3.0. Mapea la estructura de niveles de cada laboratorio con la de los demás e identifica un umbral que cada laboratorio defina y los demás no.

## Lánzalo

Esta lección produce `outputs/skill-framework-diff.md`. Dado un marco de seguridad o una nota de lanzamiento, compara las definiciones de umbral del marco, las evaluaciones requeridas y la estructura del caso de seguridad con RSP v3.0, PF v2 y FSF v3.0, y señala las brechas entre laboratorios.

## Ejercicios

1. Lee RSP v3.0, PF v2 y FSF v3.0. Elabora una tabla con el umbral CBRN de cada laboratorio, el umbral de AI R&D de cada uno y la evaluación pre-despliegue requerida por cada uno.

2. La cláusula de ajuste por competencia está en los tres marcos (desde 2025). Escribe un párrafo argumentando a favor; escribe un párrafo argumentando en contra. Identifica el supuesto del que depende cada postura.

3. Diseña un caso de seguridad para un modelo que cruce el umbral de AI R&D-4 de Anthropic. Enuncia la evidencia que requiere cada uno de los tres pilares (monitorización, ilegibilidad, incapacidad).

4. El FSF v3.0 de DeepMind introduce un CCL de Harmful Manipulation. Propón tres mediciones empíricas que indicarían que un modelo ha cruzado este umbral.

5. Lee el «Common Elements of Frontier AI Safety Policies» de METR (2025). Nombra las tres convergencias entre laboratorios más fuertes y las dos divergencias más grandes.

## Términos clave

| Término | Qué dice la gente | Qué significa en realidad |
|------|-----------------|------------------------|
| RSP | «el marco de Anthropic» | Responsible Scaling Policy; niveles ASL; v3.0, febrero de 2026 |
| PF | «el marco de OpenAI» | Preparedness Framework; cinco criterios; v2, abril de 2025 |
| FSF | «el marco de DeepMind» | Frontier Safety Framework; CCL; v3.0, septiembre de 2025 |
| ASL-3 | «análogo al nivel 3 de bioseguridad» | Nivel de Anthropic para capacidades relevantes a CBRN; activado en mayo de 2025 |
| CCL | «nivel de capacidad crítica» | El constructo de umbral de DeepMind; por dominio |
| Safety case | «el argumento formal» | Argumento escrito de que el despliegue es aceptablemente seguro bajo un peor caso de U |
| Adjustment clause | «tolerancia a la deserción de competidores» | Disposición del marco para reducir requisitos si los competidores lanzan sin salvaguardas comparables |

## Lecturas adicionales

- [Anthropic — Responsible Scaling Policy v3.0 (febrero de 2026)](https://www.anthropic.com/responsible-scaling-policy) — niveles ASL, roadmaps, desagregación de AI R&D
- [OpenAI — Updating the Preparedness Framework (15 de abril de 2025)](https://openai.com/index/updating-our-preparedness-framework/) — los cinco criterios, la cláusula de ajuste
- [DeepMind — Strengthening our Frontier Safety Framework (septiembre de 2025)](https://deepmind.google/blog/strengthening-our-frontier-safety-framework/) — CCL v3.0, Harmful Manipulation
- [METR — Common Elements of Frontier AI Safety Policies (2025)](https://metr.org/blog/2025-03-26-common-elements-of-frontier-ai-safety-policies/) — comparación entre laboratorios