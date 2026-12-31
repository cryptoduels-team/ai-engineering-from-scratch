# Aprende las certificaciones de Claude desde GitHub

El repositorio y el sitio web son superficies de aprendizaje equivalentes. El
sitio añade figuras interactivas y progreso en el navegador. GitHub le da a tu
agente de programación con IA el código fuente de cada lección, los escenarios
interactivos, las pruebas, los artefactos, los cuestionarios, los diagnósticos y
el orden de la ruta que necesita para enseñarte paso a paso.

## Empieza con un tutor de IA

Clona el repositorio para que el tutor pueda ejecutar cada laboratorio y cada
prueba:

```bash
git clone https://github.com/rohitg00/ai-engineering-from-scratch.git
cd ai-engineering-from-scratch
```

Claude Code descubre el tutor del repositorio automáticamente. Empieza con:

```text
/claude-certification
```

Para Codex, Cursor u otro agente local que lea `SKILL.md`, instala las skills
portables del curso:

```bash
npx skills add rohitg00/ai-engineering-from-scratch
```

Después invoca `/claude-certification`. Para ChatGPT o cualquier entorno que no
instale skills locales ni admita comandos con barra, adjunta o abre este
repositorio y pega este prompt:

```text
Lee skills/claude-certification/SKILL.md completo. Úsalo para elegir mi ruta de
certificación de Claude, crear mi plan de estudio y enseñarme una lección a la
vez con los laboratorios, artefactos, cuestionarios y refuerzo reales de este
repositorio.
```

El tutor te pregunta por tu objetivo, tu experiencia, tu ritmo y si quieres el
diagnóstico de la ruta. Escribe `CLAUDE-CERTIFICATION.md` y en sesiones
posteriores retoma desde ese archivo. Cada lección te exige:

1. explicar la decisión con tus propias palabras;
2. predecir y manipular el escenario de la lección;
3. ejecutar el laboratorio y las pruebas incluidos en el repositorio;
4. construir o defender tu propio artefacto;
5. aprobar el cuestionario de la lección;
6. reforzar los dominios de examen flojos antes de avanzar.

Tu trabajo va en `learning-artifacts/claude/`, separado de los artefactos de
referencia completados de cada lección.

## Elige una ruta

| Ruta | Mejor encaje | Itinerario | Diagnóstico | Examen de práctica completo |
|-------|----------|-------|------------|-----------|
| CCAO-F | Trabajo de conocimiento, análisis, validación y uso responsable de Claude | [ruta de 9 lecciones](tracks/ccao-f.json) | [16 preguntas](assessments/ccao-f/diagnostic.json) | [60 preguntas](assessments/ccao-f/mock-01.json) |
| CCDV-F | Ingenieros que construyen y aseguran aplicaciones con Claude | [ruta de 15 lecciones](tracks/ccdv-f.json) | [16 preguntas](assessments/ccdv-f/diagnostic.json) | [53 preguntas](assessments/ccdv-f/mock-01.json) |
| CCAR-F | Constructores que defienden decisiones sobre Claude Code, Agent SDK, API, MCP y orquestación | [ruta de 21 lecciones](tracks/ccar-f.json) | [15 preguntas](assessments/ccar-f/diagnostic.json) | [60 preguntas](assessments/ccar-f/mock-01.json) |
| CCAR-P | Ingenieros senior y arquitectos responsables del descubrimiento y las operaciones | [ruta de 25 lecciones](tracks/ccar-p.json) | [14 preguntas](assessments/ccar-p/diagnostic.json) | [63 preguntas](assessments/ccar-p/mock-01.json) |

El JSON de cada ruta es la fuente legible por máquina del orden del itinerario,
la cobertura de requisitos previos, los pesos por dominio, los planes de estudio
y las rutas de evaluación. El tutor lo lee en lugar de adivinar a partir de un
plan de estudio genérico.

## Usa el modo guiado sin código para Associate

CCAO-F no exige experiencia en desarrollo de software. Sus lecciones incluyen
todo el código Python porque un validador determinista hace comprobables las
rúbricas de política, evidencia, flujo de trabajo y revisión. El tutor puede
ejecutar ese código por ti; no se te pide escribirlo.

Pega esto después de instalar o abrir el tutor:

```text
Empiézame en CCAO-F en modo guiado sin código. Ejecuta los validadores locales
por mí, enseña cada escenario de forma interactiva y ayúdame a crear cada
artefacto de flujo de trabajo, política, evidencia o revisión propio del
aprendiz a partir de mis decisiones. No te saltes el trabajo práctico ni los
cuestionarios, y no me exijas escribir Python.
```

Seguirás prediciendo resultados, manipulando escenarios, defendiendo decisiones,
revisando artefactos fallidos y haciendo las evaluaciones originales. La interfaz
cambia; el estándar de evidencia no.

## Aprende una lección a mano

Todas las lecciones de certificación comparten el mismo contrato en GitHub:

```text
certifications/claude/lessons/NN-lesson/
├── docs/en.md          full lesson and interactive-lab reasoning
├── code/main.py        scenario runner, simulator, scorer, or validator
├── code/tests/         deterministic verification
├── outputs/            completed reference artifact
└── quiz.json           six grounded questions with explanations
```

Abre la siguiente ruta de lección de tu itinerario elegido. Lee `docs/en.md`,
predice el resultado del escenario y después ejecuta:

```bash
LESSON=certifications/claude/lessons/27-enterprise-governance-compliance-and-hitl
python3 "$LESSON/code/main.py"
python3 -m unittest discover -s "$LESSON/code/tests" -v
```

La lección 27 es un ejemplo de gobernanza: su parte ejecutable valida un paquete
de política y revisión humana. No añade código de proveedor artificial a un tema
conceptual. Otras lecciones incluyen modelos de amenaza, ADR, flujos de
aprobación, paquetes de evidencia, simuladores de bucles de herramientas, informes
de RAG, laboratorios de ciclo de vida de API y verificadores de proyecto final.

Usa `outputs/` como ejemplo completado. Crea tu propia versión en
`learning-artifacts/claude/<exam-code>/<lesson-slug>/`, ejecuta el validador
contra una copia cuando se admita y registra la evidencia en
`CLAUDE-CERTIFICATION.md`.

## Ejecuta toda la suite de verificación local

Desde la raíz del repositorio:

```bash
python3 scripts/audit_certifications.py

find certifications/claude/lessons -path '*/code/main.py' -print0 \
  | xargs -0 -n1 env -u ANTHROPIC_API_KEY -u ANTHROPIC_MODEL python3

find certifications/claude/lessons -path '*/code/tests/test_*.py' -print0 \
  | xargs -0 -n1 env -u ANTHROPIC_API_KEY -u ANTHROPIC_MODEL python3
```

La prueba en vivo de Messages API de la lección 30 se omite salvo que se
proporcionen credenciales explícitamente. El currículo por defecto es local y no
necesita credenciales. Para la comprobación opcional de la conexión, usa solo
variables de entorno y sigue las instrucciones de esa lección. Nunca pongas una
clave de API en el código fuente, en un prompt ni en un archivo de estado de
aprendizaje.

## Haz las evaluaciones desde GitHub

Cada ruta declara un diagnóstico y un examen de práctica completo original. Un
tutor de IA puede leer el JSON y administrarlo una pregunta a la vez:

- responde las preguntas `single` con una sola letra;
- responde las preguntas `multiple` con el conjunto completo de letras;
- usa puntuación por conjunto exacto, sin crédito parcial;
- mantén ocultas las respuestas y explicaciones hasta el envío;
- informa del porcentaje bruto y de los resultados por dominio;
- sigue las referencias internas a lecciones para cada fallo.

Los porcentajes de práctica son puntuaciones del curso. No son puntuaciones
escaladas de Anthropic, ni credenciales, ni garantías de aprobar.

## Usa también el sitio web

El mismo currículo sigue disponible en
[aiengineeringfromscratch.com/certifications.html](https://aiengineeringfromscratch.com/certifications.html).
Úsalo para figuras de manipulación directa, progreso local en el navegador,
temporizadores y refuerzo visual de las evaluaciones. GitHub sigue siendo la
mejor superficie cuando quieres que un tutor de IA ejecute código, inspeccione
artefactos y conserve un plan de estudio detallado.

Para una vista previa local del sitio:

```bash
node site/build.js
python3 -m http.server 4173 --bind 127.0.0.1
```

Abre `http://127.0.0.1:4173/site/certifications.html`.

## Independencia y límite de publicación

Esta es una preparación comunitaria independiente. No está afiliada a Anthropic,
ni respaldada, patrocinada ni autorizada por Anthropic. Usa objetivos públicos y
escenarios originales, no contiene preguntas reales del examen y no emite una
credencial ni garantiza un resultado aprobatorio. Consulta la guía oficial
vigente y las reglas de elegibilidad antes de inscribirte.

El contenido de certificación se publica a través de GitHub y del sitio web. No
se incluye de forma intencional en el proceso de generación de libros EPUB/PDF
del repositorio, porque los laboratorios, las evaluaciones, el estado de la ruta
y los mecanismos interactivos son el curso.
