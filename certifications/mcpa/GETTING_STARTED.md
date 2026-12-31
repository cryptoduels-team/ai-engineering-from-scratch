# Aprende la certificación MCPA desde GitHub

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
/mcpa-certification
```

Para Codex, Cursor u otro agente local que lea `SKILL.md`, instala las skills
portables del curso:

```bash
npx skills add rohitg00/ai-engineering-from-scratch
```

Después invoca `/mcpa-certification`. Para ChatGPT o cualquier entorno que no
instale skills locales ni admita comandos con barra, adjunta o abre este
repositorio y pega este prompt:

```text
Lee skills/mcpa-certification/SKILL.md completo. Úsalo para prepararme para la
certificación MCPA, crear mi plan de estudio y enseñarme una lección a la vez con
los laboratorios, artefactos, cuestionarios y refuerzo reales de este repositorio.
```

El tutor te pregunta por tu experiencia con MCP, tu ritmo y si quieres el
diagnóstico ahora. Escribe `MCPA-CERTIFICATION.md` y en sesiones posteriores
retoma desde ese archivo. Cada lección te exige:

1. explicar la decisión con tus propias palabras;
2. predecir y manipular el escenario de la lección;
3. ejecutar el laboratorio y las pruebas incluidos en el repositorio;
4. construir o defender tu propio artefacto;
5. aprobar el cuestionario de la lección;
6. reforzar los dominios de examen flojos antes de avanzar.

Tu trabajo va en `learning-artifacts/mcpa/`, separado de los artefactos de
referencia completados de cada lección.

## La ruta

MCPA es una sola ruta, no un menú de opciones.

| Campo | Valor |
|-------|-------|
| Código del examen | MCPA |
| Credencial | Model Context Protocol Associate |
| Proveedor | Agentic AI Foundation, a través de Linux Foundation Training and Certification |
| Nivel | Principiante, neutral respecto de proveedores |
| Revisión del protocolo | 2026-07-28, el núcleo sin estado, resumido con fuentes en [el informe del protocolo](research/mcp-2026-07-28-brief.md) |
| Ruta | [ruta de 34 lecciones](tracks/mcpa-f.json) |
| Diagnóstico | un diagnóstico de 30 preguntas en `assessments/mcpa-f/diagnostic.json` |
| Exámenes de práctica completos | tres exámenes de práctica originales de 60 preguntas, `mock-01.json`, `mock-02.json` y `mock-03.json` en `assessments/mcpa-f/` |

El JSON de la ruta es la fuente legible por máquina del orden del itinerario, los
pesos por dominio y las rutas de evaluación que declara. El tutor lo lee en lugar
de adivinar a partir de un plan de estudio genérico.

## Usa el modo guiado sin código para MCPA

MCPA no exige experiencia en desarrollo de software; es un examen de conocimiento.
Sus lecciones incluyen todo el código Python porque un examen de práctica y un
validador deterministas hacen comprobables las rúbricas de comportamiento del
protocolo, esquema, ciclo de vida y consentimiento. El tutor puede ejecutar ese
código por ti; no se te pide escribirlo.

Pega esto después de instalar o abrir el tutor:

```text
Empiézame en MCPA en modo guiado sin código. Ejecuta los exámenes de práctica y
validadores locales por mí, enseña cada escenario de forma interactiva y ayúdame
a crear cada artefacto propio del aprendiz a partir de mis decisiones. No te
saltes el trabajo práctico ni los cuestionarios, y no me exijas escribir Python.
```

Seguirás prediciendo resultados, manipulando escenarios, defendiendo decisiones,
revisando artefactos fallidos y haciendo las evaluaciones originales. La interfaz
cambia; el estándar de evidencia no.

## Aprende una lección a mano

Todas las lecciones de certificación comparten el mismo contrato en GitHub:

```text
certifications/mcpa/lessons/NN-lesson/
├── docs/en.md          full lesson and interactive-lab reasoning
├── code/main.py        scenario runner, simulator, scorer, or validator
├── code/tests/         deterministic verification
├── outputs/            completed reference artifact
└── quiz.json           six grounded questions with explanations
```

Abre la siguiente ruta de lección de tu itinerario. Lee `docs/en.md`, predice el
resultado del escenario y después ejecuta:

```bash
LESSON=certifications/mcpa/lessons/14-multi-round-trip-requests-and-elicitation
python3 "$LESSON/code/main.py"
python3 -m unittest discover -s "$LESSON/code/tests" -v
```

La lección 14 es un ejemplo de varios viajes de ida y vuelta: una herramienta de
despliegue responde con `input_required`, pide a una persona que confirme mediante
elicitation y solo despliega cuando el reintento llega con un id de petición nuevo
y el `requestState` del servidor repetido intacto. Su ejecutor también muestra que
un `requestState` manipulado, caducado, reproducido y redirigido se rechaza en
cada caso. No añade código de proveedor artificial a un tema conceptual. Otras
lecciones incluyen validadores de esquema, un ejecutor de descubrimiento y caché,
simulaciones de canal de errores y ciclo de vida, un modelo de flujo OAuth, un
comprobador de cadena de auditoría y un verificador completo del intercambio del
proyecto final.

Usa `outputs/` como ejemplo completado. Crea tu propia versión en
`learning-artifacts/mcpa/<lesson-slug>/`, ejecuta el validador contra una copia
cuando se admita y registra la evidencia en `MCPA-CERTIFICATION.md`.

## Ejecuta toda la suite de verificación local

Desde la raíz del repositorio:

```bash
python3 scripts/audit_certifications.py

find certifications/mcpa/lessons -path '*/code/main.py' -print0 \
  | xargs -0 -n1 python3

find certifications/mcpa/lessons -path '*/code/tests/test_*.py' -print0 \
  | xargs -0 -n1 python3

python3 scripts/check_mcpa_wire.py
```

El comprobador de conexión importa la transcripción de cada lección y marca
cualquier mensaje que no tenga la forma de 2026-07-28: una petición sin su versión
de protocolo y las capacidades del cliente en `_meta`, un resultado sin
`resultType`, un método heredado como `initialize` presentado como vigente o un
código de error que la especificación no define.

Cada laboratorio de MCPA es una simulación sin conexión de biblioteca estándar.
Ninguno llama a una API de red ni necesita una clave, y ninguno tiene modo de
conexión en vivo. La suite es totalmente local y sin credenciales por diseño.

## Haz las evaluaciones desde GitHub

La ruta `mcpa-f` declara un diagnóstico y tres exámenes de práctica completos
originales. Cada examen de práctica se apoya en una habilidad distinta:
escenarios operativos, mensajes a nivel de conexión y compromisos de diseño y
seguridad. Usa un examen de práctica que no hayas visto en cada reintento. Un
tutor de IA puede leer el JSON y administrarlo una pregunta a la vez:

- responde las preguntas `single` con una sola letra;
- responde las preguntas `multiple` con el conjunto completo de letras;
- usa puntuación por conjunto exacto, sin crédito parcial;
- mantén ocultas las respuestas y explicaciones hasta el envío;
- informa del porcentaje bruto y de los resultados por dominio;
- sigue las referencias internas a lecciones para cada fallo.

Los porcentajes de práctica son puntuaciones del curso. No son puntuaciones
oficiales de MCPA, ni credenciales, ni garantías de aprobar; además, el número
oficial de ítems y la puntuación aprobatoria no están publicados, así que los
resultados de práctica no pueden predecir un resultado oficial.

## Usa también el sitio web

El mismo currículo está disponible en el sitio web en
[aiengineeringfromscratch.com/certification?id=mcpa-f](https://aiengineeringfromscratch.com/certification?id=mcpa-f).
Úsalo para figuras de manipulación directa, progreso local en el navegador,
temporizadores y refuerzo visual de las evaluaciones. GitHub sigue siendo la
mejor superficie cuando quieres que un tutor de IA ejecute código, inspeccione
artefactos y conserve un plan de estudio detallado.

Para una vista previa local del sitio:

```bash
node site/build.js
python3 -m http.server 4173 --bind 127.0.0.1
```

Abre `http://127.0.0.1:4173/site/certification.html?id=mcpa-f`.

## Independencia y límite de publicación

Esta es una preparación comunitaria independiente. No está afiliada a la Agentic
AI Foundation ni a la Linux Foundation, ni respaldada, patrocinada ni autorizada
por ellas. Deriva sus objetivos de los nombres publicados de dominios y
subcompetencias y de la especificación MCP, usa escenarios originales, no contiene
preguntas reales del examen y no emite una credencial ni garantiza un resultado
aprobatorio. Consulta la página oficial vigente y las reglas de elegibilidad antes
de inscribirte.

El contenido de certificación se publica a través de GitHub y del sitio web. No se
incluye de forma intencional en el proceso de generación de libros EPUB/PDF del
repositorio, porque los laboratorios, las evaluaciones, el estado de la ruta y los
mecanismos interactivos son el curso.
