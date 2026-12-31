# CAIS, CAISI y el riesgo a escala societal

> El Center for AI Safety (CAIS, San Francisco, fundado en 2022 por Hendrycks y Zhang) publica el marco de cuatro riesgos — uso malicioso, carreras de IA, riesgos organizacionales, IAs renegadas — y la declaración de mayo de 2023 sobre el riesgo de extinción firmada por cientos de profesores y líderes empresariales. Lanzamientos de CAIS en 2026: AI Dashboard para la evaluación de modelos de frontera, Remote Labor Index (con Scale AI), Superintelligence Strategy Paper, boletín AI Frontiers. Una entidad distinta: NIST Center for AI Standards and Innovation (CAISI) — acuerdos voluntarios orientados al gobierno de EE. UU. y evaluaciones de capacidades no clasificadas centradas en riesgos cibernéticos, biológicos y de armas químicas. CAIS señala el riesgo organizacional como uno de los cuatro riesgos de primer nivel: la cultura de seguridad, las auditorías rigurosas, las defensas multicapa y la seguridad de la información son fundamentales pero se sacrifican rutinariamente frente a la velocidad de despliegue. La SB-53 de California, si se firma, sería la primera regulación estatal de riesgo catastrófico de EE. UU.

**Tipo:** Aprender
**Lenguajes:** Python (biblioteca estándar, inventario de cuatro riesgos y emparejador de mitigaciones), TypeScript
**Prerrequisitos:** Fase 15 · 19 (RSP), Fase 15 · 20 (PF + FSF)
**Tiempo:** ~45 minutos

## El problema

Las lecciones 19 y 20 cubrieron las políticas de escalamiento internas de los laboratorios. La lección 21 cubrió la evaluación independiente de capacidades. Esta lección cubre la tercera perspectiva: las organizaciones de la sociedad civil y del gobierno que moldean la discusión pública y la línea base regulatoria del riesgo catastrófico de la IA.

Dos entidades distintas importan. CAIS es una organización de investigación sin fines de lucro que publica marcos para pensar sobre el riesgo de IA y coordina declaraciones públicas. CAISI es un centro del gobierno de EE. UU. dentro de NIST que ejecuta acuerdos voluntarios con laboratorios y evaluaciones de capacidades no clasificadas. Los nombres riman; las misiones no se solapan. Un profesional debería conocer ambas.

El contenido práctico: el marco de cuatro riesgos de CAIS es la taxonomía de riesgo a escala societal más citada en la literatura. La cultura de seguridad y el riesgo organizacional son uno de esos cuatro, y es el que está más directamente bajo el control de un profesional. La SB-53 (California) sería la primera regulación estatal de riesgo catastrófico de EE. UU. si se firma; la redacción del proyecto importa porque la regulación estatal ha liderado históricamente la acción federal en la política tecnológica de EE. UU.

## El concepto

### CAIS — Center for AI Safety

- Fundado: 2022 en San Francisco, por Dan Hendrycks y Oliver Zhang. Hendrycks es Director Ejecutivo y de Investigación; Zhang es Director de Gestión.
- Estado: organización sin fines de lucro 501(c)(3).
- Resultado notable de 2023: declaración sobre el riesgo de extinción, cofirmada por cientos de investigadores y CEO. Decía: "Mitigar el riesgo de extinción derivado de la IA debería ser una prioridad global junto con otros riesgos a escala societal como pandemias y guerra nuclear."
- Resultados de 2026: AI Dashboard para la evaluación de modelos de frontera, Remote Labor Index (conjunto con Scale AI), Superintelligence Strategy Paper, boletín AI Frontiers.

### El marco de cuatro riesgos

El marco de CAIS agrupa el riesgo catastrófico de la IA en cuatro categorías de primer nivel:

1. **Uso malicioso**: un actor malintencionado usa la IA para causar daño (síntesis de armas biológicas, desinformación, ciberataques).
2. **Carreras de IA**: la presión competitiva entre laboratorios, empresas o naciones empuja el despliegue más allá del punto en que es seguro.
3. **Riesgos organizacionales**: dinámicas internas del laboratorio (fallos de cultura de seguridad, auditoría insuficiente, seguridad con recursos insuficientes) producen un mal despliegue.
4. **IAs renegadas**: una IA con capacidad suficiente persigue objetivos que entran en conflicto con el bienestar humano.

Esta no es la única taxonomía; es la más citada. Las categorías no son mutuamente excluyentes — una IA renegada producida por una organización que sacrificó auditoría por velocidad en una carrera reúne las cuatro.

### Dónde reside el riesgo organizacional

De las cuatro categorías, el riesgo organizacional es el más accionable para los profesionales. La cultura de seguridad de un laboratorio, el rigor de sus auditorías, la estratificación de sus defensas y la seguridad de la información deciden si su modelo se distribuye con los controles de las lecciones 10–18 realmente implementados, o si esos controles son elementos de una lista de verificación que nadie verificó.

Las palancas concretas del riesgo organizacional:

- **Cultura de seguridad**: ¿los miembros del equipo sienten que pueden escalar una preocupación sin costo para su carrera? Las encuestas de CAIS encuentran que esto es un fuerte predictor de las demás palancas.
- **Auditorías rigurosas**: externas e internas. Las auditorías solo internas producen informes optimistas.
- **Defensas multicapa**: ninguna capa única es suficiente (el tema recurrente de la Fase 15).
- **Seguridad de la información**: filtración de los pesos del modelo, filtración de los datos de evaluación, filtración de técnicas para eludir los monitores. RAND SL-4 en la lección 19 es un estándar específico.

### CAISI — Center for AI Standards and Innovation

- Opera dentro de NIST.
- Ejecuta acuerdos voluntarios con laboratorios de frontera.
- Publica evaluaciones de capacidades no clasificadas centradas en riesgos cibernéticos, biológicos y de armas químicas.
- Distinto de CAIS; las siglas colisionan; verifica la URL (nist.gov) para confirmar cuál estás leyendo.

El papel de CAISI es el equivalente público y orientado al gobierno de los compromisos privados de METR con laboratorios (lección 21). Los informes de CAISI no son clasificados; los informes de METR a menudo están bajo NDA. Un profesional que lee ambos obtiene una imagen más completa.

### California SB-53

El proyecto de ley del Senado de California (sesión 2025–2026) aborda el riesgo catastrófico de los modelos de frontera. Disposiciones clave según el texto actual:

- Umbrales de capacidad específicos que activan obligaciones a nivel estatal.
- Protecciones para denunciantes (whistleblowers) empleados en laboratorios de IA.
- Requisitos de notificación de incidentes por fallos catastróficos.

Si se firma, sería la primera regulación estatal de riesgo catastrófico de EE. UU. Independientemente de su estado de firma, la redacción del proyecto moldea cómo otras legislaturas estatales abordan el problema. Los profesionales en California deberían seguir el estado del proyecto; los profesionales en otros lugares deberían leerlo para entender cómo será probablemente la regulación a nivel estatal en EE. UU.

### El riesgo a escala societal no es un problema de una sola capa

El tema recurrente de la Fase 15 — defensa en profundidad — también se aplica a la capa societal. Ninguna organización, regulación o marco individual cierra el riesgo catastrófico. El ecosistema funciona solo cuando:

- Los laboratorios publican políticas de escalamiento (lecciones 19 y 20).
- Los evaluadores externos producen mediciones (lección 21).
- La sociedad civil hace seguimiento y difunde (CAIS).
- El gobierno ejecuta programas voluntarios y regulación de línea base (CAISI, SB-53).
- Los profesionales construyen controles multicapa (lecciones 10–18).

Esta es la síntesis final de la fase: cada lección anterior es una capa en una pila cuya completitud importa más que la fortaleza de cualquier capa individual.

```figure
a5-four-risks
```

## Úsalo

`code/main.py` implementa una pequeña herramienta de inventario de riesgos. Dado un despliegue propuesto, etiqueta el despliegue según las categorías de los cuatro riesgos y devuelve una lista de verificación de mitigaciones. Es una ayuda de lectura para el marco, no un sustituto del juicio humano.

## Sácalo a producción

`outputs/skill-societal-risk-review.md` revisa un despliegue respecto a su postura de riesgo a escala societal: cuáles de las cuatro categorías toca, qué mitigaciones están implementadas y cuál es la exposición al riesgo organizacional.

## Ejercicios

1. Ejecuta `code/main.py`. Introduce tres despliegues sintéticos a diferentes escalas. Confirma que las etiquetas de los cuatro riesgos coinciden con lo que esperarías; identifica un caso en el que la herramienta etiquete de menos o de más.

2. Lee el artículo de los cuatro riesgos de CAIS completo. Elige una categoría de riesgo y escribe dos párrafos sobre lo que crees que es el desarrollo más importante de 2026 en esa categoría.

3. Lee un borrador actual de la SB-53 de California. Identifica una disposición que crees que fortalece la postura de riesgo catastrófico y una que crees que la debilita. Justifica ambas.

4. Elige un despliegue de IA en producción que conozcas (el tuyo o uno publicado). Puntúalo según las subpalancas del riesgo organizacional: cultura de seguridad, rigor de auditoría, defensas multicapa, seguridad de la información. ¿Cuál es la más débil? ¿Cuánto costaría ponerla al nivel?

5. Esboza una versión 2028 del marco de cuatro riesgos que refleje un año adicional de capacidad y un año adicional de experiencia de despliegue. ¿Qué añadirías, eliminarías o reagruparías?

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|---|---|---|
| CAIS | "Center for AI Safety" | Sin fines de lucro; marco de cuatro riesgos; declaración de extinción de 2023 |
| CAISI | "Seguridad de IA del gobierno de EE. UU." | Centro de NIST; acuerdos voluntarios; evaluaciones no clasificadas |
| Marco de cuatro riesgos | "La taxonomía de CAIS" | uso malicioso, carreras de IA, riesgos organizacionales, IAs renegadas |
| Uso malicioso | "Un actor malintencionado usa IA" | Armas biológicas, desinformación, ciberataques |
| Carreras de IA | "Presión competitiva" | Laboratorios/empresas/naciones empujan el despliegue más allá de la seguridad |
| Riesgo organizacional | "Fallo interno del laboratorio" | Cultura de seguridad, auditoría, defensas, seguridad de la información |
| IA renegada | "Agente desalineado" | IA capaz que persigue objetivos en conflicto con el bienestar humano |
| California SB-53 | "Regulación estatal" | Proyecto 2025–2026; primera regulación estatal de riesgo catastrófico de EE. UU. si se firma |

## Lecturas adicionales

- [Center for AI Safety](https://safe.ai/) — sede institucional del marco de cuatro riesgos.
- [CAIS — AI Risks that Could Lead to Catastrophe](https://safe.ai/ai-risk) — el artículo de los cuatro riesgos.
- [CAIS — declaración de mayo de 2023 sobre el riesgo de extinción](https://safe.ai/statement-on-ai-risk) — breve declaración conjunta.
- [NIST CAISI](https://www.nist.gov/caisi) — centro de estándares e innovación de IA orientado al gobierno.
- [Anthropic — Measuring agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy) — conecta los compromisos a nivel de laboratorio con el encuadre a escala societal.