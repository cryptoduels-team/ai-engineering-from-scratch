# Revisión de fuentes de YouTube

> El video enseña el movimiento. La documentación oficial define la interfaz.

**Revisado:** 2026-08-09

Los videos se usaron para secuencias de enseñanza, ideas de laboratorio y
explicaciones. No se usaron como autoridad para los pesos del examen, los precios,
las políticas, la elegibilidad ni los campos vigentes de la API. Las guías
públicas de julio de 2026 y la documentación vigente de Anthropic tienen prioridad
sobre cualquier video.

## Anclas del currículo

| Fuente | Por qué importa | Secciones útiles |
|--------|----------------|-----------------|
| [Prompting 101](https://www.youtube.com/watch?v=ysPbXH0LpIE), Anthropic | Prompting desde el fallo y mínimas intervenciones | [Delimitadores en 10:10](https://www.youtube.com/watch?v=ysPbXH0LpIE&t=610s), [pocos ejemplos en 13:11](https://www.youtube.com/watch?v=ysPbXH0LpIE&t=791s), [posición del prompt en 15:47](https://www.youtube.com/watch?v=ysPbXH0LpIE&t=947s) |
| [Prompting for Agents](https://www.youtube.com/watch?v=XSZP9GhhuAc), Anthropic | Límites del agente, diseño de herramientas, presupuestos y evaluación del estado final | [Presupuestos en 9:47](https://www.youtube.com/watch?v=XSZP9GhhuAc&t=587s), [línea base mínima en 15:42](https://www.youtube.com/watch?v=XSZP9GhhuAc&t=942s), [evaluación pequeña en 21:38](https://www.youtube.com/watch?v=XSZP9GhhuAc&t=1298s) |
| [The CLAUDE.md file](https://www.youtube.com/watch?v=O0FGCxkHM-U), Claude | Instrucciones de proyecto compactas como incorporación | [Incorporación en 0:40](https://www.youtube.com/watch?v=O0FGCxkHM-U&t=40s), [documentos de apoyo en 1:57](https://www.youtube.com/watch?v=O0FGCxkHM-U&t=117s) |
| [Hooks in Claude Code](https://www.youtube.com/watch?v=IkaPHiMDazM), Claude | Controles deterministas alrededor de comportamiento probabilístico | [Determinismo en 0:13](https://www.youtube.com/watch?v=IkaPHiMDazM&t=13s), [bloqueo previo a herramienta en 1:50](https://www.youtube.com/watch?v=IkaPHiMDazM&t=110s) |
| [Tool, skill, or subagent?](https://www.youtube.com/watch?v=mWvtOHlZM-I), Claude | Descomponer un prompt que ha acumulado demasiadas inquietudes | [Inflación del prompt en 1:18](https://www.youtube.com/watch?v=mWvtOHlZM-I&t=78s), [aislamiento de contexto en 3:54](https://www.youtube.com/watch?v=mWvtOHlZM-I&t=234s), [subagentes en 35:19](https://www.youtube.com/watch?v=mWvtOHlZM-I&t=2119s) |
| [Claude Agent SDK full workshop](https://www.youtube.com/watch?v=TqC1qOfiVcQ), AI Engineer with Anthropic | Entornos de ejecución, herramientas, archivos, sesiones, hooks, aislamiento y subagentes | [Sistema de archivos en 4:47](https://www.youtube.com/watch?v=TqC1qOfiVcQ&t=287s), [compactación y hooks en 5:46](https://www.youtube.com/watch?v=TqC1qOfiVcQ&t=346s), [aislamiento en 14:17](https://www.youtube.com/watch?v=TqC1qOfiVcQ&t=857s) |
| [Building Agents with MCP](https://www.youtube.com/watch?v=kQmXtrmQ5Zg), AI Engineer with Anthropic | Clientes, servidores, herramientas, recursos, prompts y descubrimiento | [Rol del cliente en 4:24](https://www.youtube.com/watch?v=kQmXtrmQ5Zg&t=264s), [descubrimiento de herramientas en 52:14](https://www.youtube.com/watch?v=kQmXtrmQ5Zg&t=3134s) |
| [Building with MCP and the Claude API](https://www.youtube.com/watch?v=aZLr962R6Ag), Anthropic | Forma de integración con Claude API | Construcción completa de 25 minutos, contrastada con la documentación vigente de MCP |
| [Build Agents That Run for Hours](https://www.youtube.com/watch?v=mR-WAvEPRwE), AI Engineer with Anthropic | Puntos de control, evaluadores, contratos de trabajo y coherencia de largo horizonte | [Puntos de control en 10:14](https://www.youtube.com/watch?v=mR-WAvEPRwE&t=614s), [evaluador en 19:02](https://www.youtube.com/watch?v=mR-WAvEPRwE&t=1142s) |

## Fuentes de laboratorios prácticos

- [Your First Agent on the Raw Messages API](https://www.youtube.com/watch?v=RheXq2HKJmY)
  respalda el laboratorio de máquina de estados sin procesar: inspeccionar
  `stop_reason`, conservar el historial completo de mensajes, emparejar
  identificadores de uso de herramienta, devolver resultados de herramienta y
  detenerse en condiciones terminales explícitas.
- [Hooks, Guardrails and Security](https://www.youtube.com/watch?v=GGO4tn4RTvY)
  respalda el bloqueo de comandos destructivos, la normalización de salidas, las
  comprobaciones de evidencia y los casos de inyección de prompt indirecta.
- [Complete Beginner's Course on AI Evaluations](https://www.youtube.com/watch?v=TL527yTpxlk)
  aporta una secuencia útil de enseñanza de conjuntos de referencia y etiquetas
  humanas.
- [How to Systematically Set Up LLM Evals](https://www.youtube.com/watch?v=a3SMraZWNNs)
  refuerza las comprobaciones unitarias, la revisión humana, los jueces de modelo,
  la comparación A/B y el ciclo de analizar, medir y mejorar.

## Complementos de certificación

- [Curso completo de Claude Certified Architect Foundations](https://www.youtube.com/watch?v=reDRM0tqhNs),
  de freeCodeCamp y ExamPro, es un inventario amplio de temas. No es el modelo
  editorial y no define hechos del examen.
- [Repaso del examen Claude Certified Architect Foundations](https://www.youtube.com/watch?v=n-Jse3TE3MI),
  de Tim Warner, refuerza la construcción de proyectos para cada escenario público
  en lugar de memorizar respuestas.
- Los cursos independientes de Associate y Professional mostraron que la
  continuidad entre escenarios y la enseñanza que empieza por incidentes son
  eficaces. Este currículo usa esos patrones con escenarios y redacción nuevos.

## Conjunto auditado suministrado por el usuario

Estas fuentes se revisaron como material de la comunidad y se contrastaron con las
guías oficiales vigentes del examen, las preguntas frecuentes de certificación,
los objetivos de los cursos de Academy y la documentación de producto.

| Fuente | Señal que se conserva | Afirmación que no se trata como hecho |
|--------|-------------|---------------------------|
| [Curso CCAR-F de freeCodeCamp y ExamPro](https://www.youtube.com/watch?v=reDRM0tqhNs) | Secuencia que prioriza la construcción en los escenarios públicos de CCAR-F | Comportamiento demostrado, consejos personales y detalles de producto sin documentación vigente |
| [Experiencia de examen de Chance Xie](https://www.youtube.com/watch?v=kY9z4hiH4nk) | El uso práctico y el razonamiento de escenario importan más que memorizar términos | Puntuación, tiempo de preparación, dificultad y patrones de preguntas recordadas |
| [Guía de estudio de Preporato](https://www.youtube.com/watch?v=akzKBQVyFEI) | Un ritmo de estudio práctico y una taxonomía de respuestas erróneas | Conversiones de puntuación bruta a aprobación, calendarios garantizados y distribución prevista del examen |
| [Desglose del examen de Ivan Fediaev](https://www.youtube.com/watch?v=PUnB9b6VIWk) | Inspeccionar mecánicas exactas y alternativas rechazadas | Composición personal del examen, clasificación de dificultad e ítems recordados |
| [freeCodeCamp Claude Code Essentials](https://www.youtube.com/watch?v=brLhhkUqcn4) | Un posible complemento extenso de práctica | Ninguna afirmación factual importada: los subtítulos públicos no estaban disponibles durante esta auditoría |
| [Lista de reproducción de 22 videos de Peace Of Code](https://www.youtube.com/playlist?list=PLviC8AFqAj5A9MHkRIn2fU5Ac2lEdJxNf) | Demostraciones de bucles de agente, contratos de subagentes, herramientas, recuperación, contexto y revisión | Orientación sobre transportes heredados de MCP, JSON solo por prompt como sustituto de la salida estructurada nativa y logística del examen |
| [Clasificación de Tech With Deepanshu Academy](https://www.youtube.com/watch?v=OYyYlH6Un0Y) | Priorizar ciclo de vida de API, operaciones de Claude Code, Skills, MCP, subagentes y límites de capacidad | Conteos fijos de cursos, clasificaciones de cursos, estimaciones de horas de estudio, valor del certificado y afirmaciones de que temas avanzados aparecieron en un examen |

El video de clasificación llama al catálogo una colección de 18 cursos en cinco
rutas y estima de 50 a 60 horas para recorrerlo completo. Academy cambia
demasiado rápido para que esas cifras sean invariantes del currículo. Este
repositorio mapea los objetivos oficiales de los cursos a lecciones duraderas y
registra una fecha de verificación en su lugar.

Una corrección directa importa para la enseñanza: el video nombra la cuarta
competencia de AI Fluency como "Dialogue". El marco oficial es **Delegation,
Description, Discernment y Diligence**. El currículo usa los términos oficiales.
La narración del video también dice que el presentador completó 17 cursos mientras
describe un catálogo de 18, otra razón para no conservar los conteos de catálogo
como requisitos.

## Patrón estándar de enseñanza

1. Muestra un fallo plausible.
2. Captura una línea base medible.
3. Añade una intervención de diseño.
4. Prueba tanto el estado final como la trayectoria.
5. Registra las alternativas rechazadas.
6. Empaqueta el resultado como un artefacto que otra persona pueda inspeccionar.

Los laboratorios de seguridad siempre incluyen casos de equipo rojo. Los
laboratorios de arquitectura siempre incluyen un revisor independiente. Los
laboratorios Professional siempre terminan con una explicación para las partes
interesadas y un responsable operativo nombrado.

## Advertencias de deriva

- El taller de MCP de marzo de 2025 es anterior a cambios posteriores de transporte, autenticación, registro y SDK.
- Los videos antiguos de Claude Code pueden conservar buenos consejos de flujo de trabajo mientras muestran claves de ajustes, comportamiento de permisos o nombres de funciones obsoletos.
- Los cursos de certificación independientes pueden ir por detrás de las revisiones del itinerario.
- Los informes personales de examen son anécdotas de aprendices, no especificación.
- Las afirmaciones de conteo de cursos, duración, clasificación y valor del certificado son fotos de catálogo u opiniones, no requisitos duraderos de la certificación.
- Ninguna fuente justifica trucos de patrones de respuesta, preguntas reconstruidas, volcados ni promesas de aprobar garantizada.
