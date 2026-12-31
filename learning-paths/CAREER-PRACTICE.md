# Práctica profesional: un proyecto, cuatro áreas

Con un solo proyecto puedes demostrar tus conocimientos técnicos, cómo trabajas con agentes, qué decisiones tomas sobre el producto y cómo te responsabilizas de él después del lanzamiento. Elige un perfil profesional y aborda el mismo problema de usuario en las lecciones de tu especialidad y en las cuatro áreas comunes.

Esta guía está pensada para practicar por tu cuenta. Un portafolio documenta lo que puedes demostrar. Completarlo no acredita experiencia profesional ni garantiza que consigas empleo.

## Comprueba tu punto de partida

Si estás empezando, comienza por los [fundamentos de ingeniería de software](https://aiengineeringfromscratch.com/learning-paths.html#software-fundamentals) y cumple los requisitos previos de cada lección. Las rutas profesionales complementan el plan de estudios con una especialización, no lo sustituyen.

Si ya tienes conocimientos equivalentes, demuéstralos en un repositorio pequeño antes de omitir las lecciones básicas:

- Prepara un entorno limpio, registra un cambio en el control de versiones y reproduce un fallo mediante una prueba.
- Explica cómo procesa una aplicación pequeña las solicitudes y los datos, y en qué puntos gestiona los errores.
- Mantén las credenciales fuera del código fuente, limita los permisos y recupera el funcionamiento tras una solicitud fallida.
- Ejecuta una función que use un modelo. Explica cómo la evalúas, qué alternativa ofrece si falla, cuánto tarda y cuánto cuesta.

Si no puedes explicar o reproducir un resultado, vuelve a estudiar el fundamento correspondiente. Después, comprueba los conocimientos de partida que exige la guía de tu especialidad, como estadística para evaluar modelos o pipelines de datos para trabajar con sistemas de datos de IA.

## Sigue una secuencia sin cambiar de proyecto

1. Afianza los [fundamentos de software](https://aiengineeringfromscratch.com/learning-paths.html#software-fundamentals). Mantén un repositorio que permita reproducir el resultado y prueba al menos una función de principio a fin.
2. Empieza por [Juicio de producto y entrega](shaping-the-build.json) antes de desarrollar la función. Observa cómo trabaja el usuario, define el resultado que busca, documenta tus supuestos y elige el experimento más sencillo que aporte información útil.
3. Aplica los [fundamentos de las aplicaciones de IA](building-and-deploying-ai-applications.json) al experimento. Define hasta dónde llegará la aplicación y desarrolla solo lo necesario: interfaz, respaldo de las respuestas con fuentes, evaluación y gestión de fallos.
4. Aplica la [ingeniería asistida por agentes](using-coding-agents.json) durante el desarrollo. Delimita las tareas, proporciona contexto, controla las herramientas, revisa los cambios y comprueba por tu cuenta que el resultado funciona.
5. Sigue tu [ruta de especialización](https://aiengineeringfromscratch.com/learning-paths.html#career-chooser) para profundizar en el mismo sistema. Añade complejidad solo si la necesitas para demostrar una competencia del puesto.
6. Cierra el ciclo del producto: recoge comentarios, presenta los resultados a una persona interesada, asume la responsabilidad de una mejora y repite la evaluación y la comparación de costos.

Respeta el orden y los requisitos previos de cada ruta. Si una lección aparece en varias rutas, basta con aplicar bien su resultado al proyecto. No necesitas registrar varias veces que la completaste. La duración de las lecciones guiadas no incluye el tiempo que dediques al proyecto ni a la revisión por tu cuenta.

La ruta del entorno de trabajo requiere [El bucle del agente](../phases/14-agent-engineering/01-the-agent-loop/docs/en.md) y [Modos de fallo de los agentes](../phases/14-agent-engineering/26-failure-modes-agentic/docs/en.md). Su [lección sobre cómo incorporar los comentarios al sistema](../phases/14-agent-engineering/46-turn-feedback-into-system/docs/en.md) también es un requisito previo de la última lección de la ruta de producto, dedicada a asignar responsabilidades de seguimiento.

## Elige un proyecto para tu perfil profesional

Estas son seis opciones, no seis tareas. Reduce el alcance hasta que puedas ejecutar el proceso completo y explicar dónde termina la responsabilidad de cada componente.

| Especialidad | Proyecto | Qué debes demostrar |
|---|---|---|
| Despliegue de IA para clientes | Un asistente que recibe solicitudes de soporte, propone una categoría y deriva los casos dudosos a una persona. | Cómo se reciben las solicitudes, qué resultados da el proceso manual, cuándo hace falta aprobación, qué decidiste sobre la prueba piloto y cómo cambiaste la derivación a partir de los comentarios. |
| Experiencia y formación de desarrolladores | Un kit de integración ejecutable para una API que fundamenta sus respuestas en fuentes, con una guía de inicio rápido y ejemplos de fallos. | Instalación en un equipo limpio, recorrido de otro desarrollador, dificultad reproducida y mejora medible en la realización de la tarea. |
| Sistemas de datos para IA | Un pipeline con control de versiones para incorporar y recuperar documentos de políticas. | Trazabilidad de los datos, controles de vigencia y eliminación, evaluación de la recuperación, simulación de un fallo de ingesta y corrección de un control de calidad de los datos. |
| Ingeniería de sistemas de agentes | Un agente de mantenimiento que propone un cambio acotado en un repositorio dentro de un entorno desechable. | Permisos de herramientas, trazas del contexto y del estado, rechazo de acciones fuera de alcance, finalización, recuperación y revisión independiente del parche. |
| Ingeniería de productos con LLM | Una función que responde consultas de soporte con citas, salida estructurada, revisión y una alternativa en caso de fallo. | Respuestas sin respaldo, aceptación del usuario, latencia, costo por tarea resuelta y razones para lanzar la función o detener el trabajo. |
| Evaluación y fiabilidad de la IA | Un control previo al lanzamiento y un simulacro de fallo para un servicio que responde con apoyo de fuentes. | Casos con control de versiones, comprobación del evaluador con fallos conocidos, trazas, pruebas de reversión y un caso de regresión basado en un incidente. |

En cualquiera de las opciones, encarga a un agente de programación una tarea acotada del repositorio. Registra cómo lo dirigiste y cómo verificaste su trabajo. Crear un producto basado en agentes no demuestra por sí solo esa competencia.

## Reúne las pruebas de tu trabajo

Guarda estos materiales en el repositorio de tu proyecto. Para cada medición, indica el commit, el entorno, los datos de entrada y el comando que permitirán a otra persona reproducirla.

| Material | Está listo para revisión si… | Revísalo de nuevo si… |
|---|---|---|
| Resumen del proceso y de la decisión | Identifica al usuario, el proceso actual, el resultado deseado, la referencia inicial, las restricciones, el supuesto más arriesgado y el alcance elegido. | El objetivo es solo una lista de funciones o nunca consideraste una alternativa manual o determinista más barata. |
| Tarea y controles del agente | Especifica el alcance, los criterios de aceptación, las fuentes de contexto, las herramientas permitidas, las aprobaciones, el límite de tiempo o costo, las condiciones de parada y el traspaso de la tarea. | Los permisos se dan por supuestos, el contexto está desactualizado o el agente puede modificar recursos ajenos a la tarea. |
| Registro de verificación independiente | Revisas las diferencias del código y ejecutas el producto con casos válidos, fallos y casos límite. | Solo dispones del informe del agente, capturas generadas o pruebas que nunca ejercitan el comportamiento real. |
| Registro de eficacia de las pruebas | Al introducir un defecto deliberado, la prueba falla; al corregirlo, pasa. | La prueba pasa incluso con el defecto o solo comprueba que existe un archivo o campo. |
| Informe de resultados y costos | Comparas la versión de referencia y la propuesta con los mismos casos, criterios de aceptación y período de cálculo. Incluyes los fallos y reintentos en los totales. | Presentas una demostración más rápida como beneficio para el usuario o excluyes la revisión humana y los intentos fallidos. |
| Nota para quien toma la decisión | Explica con claridad las pruebas, las ventajas y desventajas, la recomendación, el riesgo pendiente y la decisión necesaria. | Enumeras actividades sin indicar qué conviene hacer después. |
| Registro de comentarios e incidentes | Documentas una observación, quién se responsabiliza, cómo se corrigió, qué ocurrió al repetir la prueba y cuándo revisar o retirar la medida. | No probaste la corrección, el fallo original se repite o nadie se responsabiliza del siguiente paso. |

Usa el [proyecto final del entorno de trabajo con agentes](../phases/14-agent-engineering/42-agent-workbench-capstone/docs/en.md) para reunir instrucciones reutilizables, configuración, estado, verificación y traspaso de tareas. Adáptalo a los permisos y modos de fallo de tu proyecto.

Al revisar los cambios, evalúa la seguridad, las dependencias, el tratamiento de los datos y la facilidad de mantenimiento. Tú decides si aceptas el código generado y respondes por esa decisión. La aprobación de otro modelo solo aporta información complementaria.

Introduce el defecto deliberado en una rama desechable o en datos de prueba aislados. Por ejemplo, omite una comprobación de citas y confirma que una respuesta sin respaldo no supera la prueba de aceptación. Restablece el comportamiento y repite la prueba antes de registrar el resultado como satisfactorio.

## Calcula el costo por resultado satisfactorio

Define qué cuenta como éxito antes de empezar. Que una solicitud a la API se complete no significa que el usuario haya resuelto su tarea.

```text
costo por resultado satisfactorio =
  (costo del modelo + infraestructura + herramientas + revisión humana)
  / número de resultados aceptados de forma independiente

costo de revisión humana = horas de revisión × tarifa por hora declarada
```

Ejemplo: de 100 tareas intentadas, 80 producen resultados aceptados. El modelo y la infraestructura cuestan 12 dólares. Si supones una tarifa de 20 dólares por hora, dos horas de revisión cuestan 40 dólares. El costo total es de 52 dólares, es decir, 0,65 dólares por resultado satisfactorio, con una tasa de éxito del 80 %.

Incluye el costo de los 100 intentos, sus reintentos y su revisión. Aclara que la tarifa por hora es un supuesto. Registra el tiempo real de revisión por separado del costo laboral estimado y suma los cargos por herramientas, si los hay.

Evalúa la versión de referencia con las mismas tareas y la misma definición de éxito. Presenta juntos la tasa de éxito, la latencia, el esfuerzo de revisión y el costo: un costo menor puede ocultar más fallos. Si no se acepta ningún resultado, indica que el cociente no está definido e investiga los fallos.

Para profundizar, consulta la lección opcional [FinOps para LLM](../phases/17-infrastructure-and-production/27-finops-llms/docs/en.md). Su duración no se incluye en la estimación de la ruta principal de producto.

## Presenta la decisión en dos minutos

Graba la presentación o hazla en directo. Pide a un compañero que explique la decisión con sus propias palabras sin leer tu implementación.

| Tiempo | Qué explicar y mostrar |
|---|---|
| 0:00 a 0:25 | Quién tiene el problema, cuánto cuesta el proceso actual y qué resultado pusiste a prueba. |
| 0:25 a 0:55 | El cambio más pequeño que probaste y un resultado representativo. Incluye un fallo. |
| 0:55 a 1:25 | Compara la calidad, la latencia, el esfuerzo de revisión y el costo de ambas versiones. Explica la principal ventaja y qué sacrificas a cambio. |
| 1:25 a 2:00 | Tu recomendación, el riesgo pendiente, quién se encargará del siguiente paso y qué decisión hace falta para continuar, cambiar de rumbo o detenerse. |

Ten a mano los detalles técnicos para responder preguntas. Registra una objeción o un desacuerdo y explica si cambió el plan y por qué.

## Realiza una segunda iteración

Pide a alguien del público objetivo que intente completar la tarea con la mínima orientación posible. Registra dónde duda, corrige el resultado, abandona el proceso o necesita pasar la tarea a otra persona. Si el proyecto se dirige a desarrolladores, usa un entorno limpio y pide ayuda a alguien que no conozca tu configuración.

Elige una observación y prepara un simulacro de fallo seguro. Puedes usar un documento desactualizado, una dependencia no disponible, un permiso denegado o una salida con formato incorrecto. Documenta cómo detectaste y contuviste el fallo, cómo recuperaste el servicio y qué sigue sin resolverse.

Consulta [cómo asignar la responsabilidad del seguimiento](../phases/14-agent-engineering/54-build-the-feedback-ratchet/docs/en.md) para decidir dónde aplicar la corrección mínima eficaz: en el contexto, la evaluación, las políticas, el entorno de ejecución o la lista de tareas pendientes. Si trabajas por tu cuenta, puedes asumir esa responsabilidad. Indica expresamente la siguiente acción y la fecha de revisión.

Añade el fallo a la prueba correspondiente, repite los casos originales junto con el nuevo y compara resultados y costos. Deja constancia de las regresiones. Simplificar la función o dejar de desarrollarla puede ser una conclusión razonable.

## Presenta las pruebas con honestidad

Indica si cada resultado procede de observar a un usuario real, de una prueba con un compañero, de un caso sintético o de un incidente simulado. Si no tienes acceso al público objetivo, documenta el supuesto y simula el proceso con un compañero para comprobar su funcionamiento. No presentes esa simulación como prueba de que existe demanda.

Distingue las pruebas locales, las realizadas en un servicio alojado y los datos de producción. Registra el tamaño de la muestra, las limitaciones de los datos, el entorno y los costos estimados. Una simulación individual no acredita tráfico real, adopción por parte de clientes, liderazgo de equipos ni experiencia operativa.

En la demostración final, reproduce una tarea resuelta y otra rechazada o fallida. Muestra qué mejoró entre iteraciones y explica en qué basas tu próxima decisión.
