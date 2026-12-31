# Entrega el trabajo de una semana, no un prompt perfecto

> En el proyecto final, organiza un proceso de decisión que parta de fuentes verificables, compruebe las afirmaciones, reserve las decisiones a las personas y deje constancia del estado del trabajo.

**Tipo:** Build
**Lenguajes:** Python
**Prerrequisitos:** [Elige el producto más sencillo que permita realizar la tarea](../../01-claude-product-and-model-landscape/), [Convierte una petición en un contrato comprobable](../../03-prompting-and-task-decomposition/), [Decide dónde incluir cada dato en el contexto](../../04-context-knowledge-memory-and-caching/), [Valida la afirmación, no la confianza](../../05-output-evaluation-and-validation/), [Distingue lo que el modelo puede hacer de lo que tiene permiso para hacer](../../06-governance-safety-and-responsible-use/), [Diseña el traspaso de responsabilidades antes de automatizar](../../07-workflow-design-and-human-handoffs/)
**Tiempo:** ~4 horas repartidas en una semana laboral simulada

## Objetivos de aprendizaje

- Combinar selección de producto, prompting, gestión de conocimiento, validación, gobernanza, resolución de problemas y diseño de traspaso.
- Construir un flujo de informe semanal respaldado por fuentes con checkpoints explícitos.
- Implementar un validador Python determinista para fuentes, afirmaciones, gobernanza y preparación del traspaso.
- Ejecutar casos normales y de fallo antes de recomendar el lanzamiento.
- Producir evidencia de preparación en lugar de afirmar que un flujo es seguro.

## El problema

Eres el líder de operaciones de Northstar Field Services, una empresa ficticia con siete
equipos regionales. Cada viernes, el grupo directivo necesita un brief que cubra retrasos
de servicio, incidentes que afectan a clientes, excepciones de política y dos decisiones
para la semana siguiente.

El proceso actual es frágil. Los líderes regionales envían actualizaciones en formatos
distintos. Un analista copia hechos a un documento, reconcilia fechas en conflicto y
pide aprobación a tres personas. El resumen a veces omite una región o arrastra un
número corregido de un mensaje antiguo.

El grupo directivo te pide "automatizar el informe semanal con Claude". Esa solicitud no
es una solución. El brief afecta la dotación de personal y las comunicaciones con
clientes. Algunas entradas contienen detalles de clientes. Las excepciones de política
necesitan un dueño autorizado. Un borrador seguro sin evidencia podría acelerar la
decisión equivocada.

Tu trabajo es diseñar un flujo asistido por Claude con límites claros. Claude puede
extraer, comparar y redactar. Verificaciones deterministas validan propiedades exactas.
Una persona autorizada es dueña de la publicación y de las decisiones de consecuencias.

## El concepto

### El entregable es una cadena de pruebas

Vas a producir cinco artefactos conectados:

1. Un registro de caso de uso y selección de producto.
2. Un registro de fuentes mantenido y una instantánea semanal fija.
3. Un contrato de prompt por etapas.
4. Un resultado de validación de evidencia-afirmación y gobernanza.
5. Un paquete de traspaso humano con respaldo.

```mermaid
flowchart LR
    A["Lunes: definir el alcance y elegir"] --> B["Martes: gestionar las fuentes"]
    B --> C["Miércoles: extraer y redactar"]
    C --> D["Jueves: validar y cuestionar"]
    D --> E["Viernes: entregar y revisar"]
    E -->|"nuevo fallo"| F["Añadir un caso de evaluación"]
    F --> A
```

Cada día termina en una puerta. Si la puerta falla, no empujes la incertidumbre
aguas abajo.

### El validador Python está intencionalmente limitado

El código del proyecto final no llama a Claude. Demuestra una frontera de arquitectura
crucial: las propiedades exactas del flujo pertenecen al código determinista.

El validador comprueba si:

- Existen las secciones requeridas del paquete.
- Cada fuente activa tiene dueño, autoridad, fecha, sensibilidad e ID estable.
- Las afirmaciones referencian fuentes conocidas.
- Las afirmaciones con consecuencias usan soporte directo o calculado.
- La evidencia obsoleta y en conflicto es visible.
- La superficie elegida está aprobada para la clase de datos.
- El trabajo de alta consecuencia o irreversible tiene un dueño humano autorizado.
- El traspaso nombra una decisión, plazo, respaldo y siguiente dueño.

No puede decidir si una política es éticamente suficiente, si el revisor humano es
competente, o si una afirmación de una fuente es verdadera. Eso sigue siendo
responsabilidad organizacional y humana.

## Constrúyelo

## Laboratorio interactivo

```figure
29-associate-capstone-readiness
```

Usa el tablero de preparación durante toda la construcción de cinco días. Conecta
propósito, fuentes, etapas del prompt, soporte de afirmaciones, autoridad, traspaso y
respaldo para que un brief pulido no pueda esconder una puerta fallida.

## Laboratorio de práctica

Completa el flujo de cinco días que se describe abajo, luego rompe deliberadamente las
puertas de superficie, fuente, soporte de afirmación, autoridad y traspaso, una a la vez.

## Artefacto entregado

La lista de comprobación entregada y el
[`outputs/demo-readiness-report.json`](../outputs/demo-readiness-report.json)
rellenado son las salidas prácticas.

## Verifícalo

Reproduce el paquete que pasa y todas las pruebas de fallo primero con los comandos
abajo; no se requiere acceso a red ni credenciales. El quiz de la lección es la
verificación individual final.

## Conexión con el proyecto final

El paquete completado es la evidencia del proyecto final de la ruta Associate, revisada
por otra persona.

### Lunes: delimita la decisión y la superficie de producto

Escribe una frase para la decisión:

```text
A más tardar el viernes a las 15:00, la dirección de operaciones usará los datos regionales aprobados
para elegir hasta dos cambios de personal o de proceso para la semana siguiente.
```

Define lo que queda fuera del alcance:

- Ningún mensaje automático a clientes.
- Ningún ranking de desempeño de empleados.
- Ningún cambio en los horarios de dotación.
- Ninguna conclusión legal o regulatoria.
- Ningún uso de datos restringidos.

Compara superficies candidatas. Un chat puntual es fácil, pero débil para instrucciones
mantenidas y un conjunto de fuentes recurrente. Un Project puede encajar para trabajo
colaborativo y repetido si sus términos actuales, controles del plan y manejo de datos
están aprobados. La API puede encajar cuando se requiera ingestión programática,
validación e integración de auditoría. Research es útil para hechos externos actuales,
no para reemplazar política interna aprobada.

Registra la decisión, no solo el nombre del producto:

```text
Producto elegido:
Motivo de la elección:
Clase de datos permitida:
Fecha de revisión de las condiciones vigentes:
Requisitos no cubiertos:
Producto alternativo o procedimiento manual:
```

Puerta: el dueño aprueba el propósito, la superficie, la clase de datos y las acciones
prohibidas.

### Martes: congela y gobierna la evidencia

Crea un registro de fuentes para:

- Siete archivos de estado regional.
- La exportación del sistema de incidentes.
- La política de servicio aprobada.
- La tabla de capacidad de dotación.
- El registro de decisión de la semana anterior.

Cada fuente necesita un ID estable, dueño, clase de autoridad, fecha de vigencia, fecha
de revisión y sensibilidad. Marca las notas de discusión como referencia, no como
política. Elimina nombres de clientes si la decisión no los requiere.

Congela la instantánea semanal de fuentes a una hora documentada. Un hecho que cambia
después pertenece a un proceso de revisión o excepción. De lo contrario, el borrador, el
revisor y el líder pueden ver mundos distintos.

Define el orden de autoridad:

```text
1. Política de servicio aprobada y estado de incidentes firmado
2. Estado regional actualizado y presentado antes del cierre
3. Registro de la decisión anterior
4. Notas de la discusión, solo como pistas y nunca como único respaldo
```

Puerta: las siete regiones están presentes o explícitamente marcadas como faltantes; las
fuentes pasan las verificaciones de frescura y permiso; los conflictos tienen un dueño.

### Miércoles: descompón el trabajo

No pidas el resumen final en un solo paso. Usa cuatro etapas acotadas.

**Etapa 1, extracción:** Devuelve filas estructuradas con región, retraso, servicio
afectado, ID de incidente, excepción de política, ID de fuente e incertidumbre. No
recomiendes acciones.

**Etapa 2, reconciliación:** Verifica cobertura regional, totales, incidentes duplicados,
conflictos de fechas y campos sin soporte. Detente si permanece un bloqueador.

**Etapa 3, análisis:** Identifica patrones y propone no más de tres acciones candidatas.
Cada acción necesita hallazgos de soporte, restricciones de política, beneficio
probable, desventaja y un dueño que podría autorizarla.

**Etapa 4, redacción:** Produce el brief ejecutivo solo a partir de filas validadas y
análisis aprobado. Incluye decisiones requeridas, evidencia, excepciones e incertidumbre
conocida.

Usa un contrato de prompt para cada etapa. Incluye jerarquía de fuentes, comportamiento
de abstención, forma de salida y criterios de aceptación. Guarda versiones para que un
resultado fallido pueda reproducirse.

Puerta: la extracción estructurada se reconcilia con la instantánea antes de que comience el
análisis.

### Jueves: valida y cuestiona

Ejecuta el validador incluido:

```bash
cd certifications/claude/lessons/29-associate-workflow-capstone
python3 code/main.py
```

El paquete de demostración debería devolver un estado `ready_for_human_review`. Ahora
rómpelo deliberadamente:

- Pon `approved_surface` en false.
- Elimina el dueño de una fuente.
- Referencia un ID de fuente que no existe.
- Marca una afirmación consecuencial como especulativa.
- Elimina el dueño de la decisión.
- Haz que la acción sea irreversible.

Ejecuta las pruebas unitarias:

```bash
python3 -m unittest discover -s code/tests -v
```

Luego crea una matriz evidencia-afirmación para el borrador real. Una cita debe
soportar la afirmación exacta. Verifica los totales con código o una hoja de cálculo, no
con un calificador modelo. Dale al revisor independiente la rúbrica y la evidencia.
Pídele que reporte hallazgos, no que reescriba el borrador en silencio.

Usa niveles de lanzamiento:

- **Bloquear:** datos o superficie no aprobados, fuente desconocida, total inválido,
  afirmación consecuencial sin soporte, autoridad de decisión faltante.
- **Revisar:** cobertura incompleta, conflicto sin resolver, fuente obsoleta,
  incertidumbre poco clara.
- **Mejora de calidad:** repetición, encabezado débil o problema de tono no crítico.

Puerta: cada bloqueador está resuelto. La incertidumbre restante es visible en el
paquete humano.

### Viernes: traspasa y cierra el ciclo

Completa [`outputs/checklist.md`](../outputs/checklist.md). Construye el paquete de
revisión:

```text
Decisión: elegir hasta dos intervenciones para la próxima semana.
Responsable: dirección de operaciones.
Plazo: viernes a las 15:00.
Datos de referencia: versión del registro semanal de fuentes y fecha de corte.
Propuesta: versión del informe y del prompt.
Evidencia: identificadores de afirmaciones y fuentes, cálculos.
Comprobaciones: superadas, fallidas y revisadas manualmente.
Incertidumbre: región ausente, fechas contradictorias o evidencia insuficiente.
Opciones: aprobar, revisar, rechazar o derivar.
Alternativa: publicar la plantilla manual o aplazar la publicación con aviso previo.
```

El director aprueba la decisión, no "la IA". Registra quién aprobó qué, con base en qué
instantánea. Si la fuente cambia tras la aprobación, invalida la puerta de publicación y
revisa el delta.

Tras el lanzamiento simulado, ejecuta una retrospectiva corta:

- ¿Qué etapa consumió más tiempo humano?
- ¿Qué verificación atrapó el defecto más grave?
- ¿Algún juicio importante se volvió más difícil?
- ¿Qué fuente necesita mejor propiedad?
- ¿Qué fallo debería entrar al conjunto de evaluación?
- ¿El flujo debería permanecer asistido, pasar a automatización limitada o volver a
  manual?

## Úsalo

### Un paquete de evidencia completo

Tu envío debería contener:

- Un registro de selección de superficie con fecha de verificación.
- Un registro de diez fuentes o un equivalente menor con cada clase de fuente requerida
  representada.
- Cuatro contratos de etapas de prompt.
- Al menos diez casos de evaluación: cuatro normales, tres de borde, tres de gobernanza
  o adversariales.
- Una matriz evidencia-afirmación para cada afirmación consecuencial.
- Salida del validador para un paquete que pasa y tres que fallan.
- Salida de pruebas unitarias que pasan.
- Una lista de comprobación de traspaso humano completada.
- Una retrospectiva de una página con un cambio concreto al flujo.

### Patrones de decisión del proyecto final

Úsalos al revisar tu trabajo o responder escenarios de examen:

1. **Sin propósito aprobado, detente.** La capacidad no crea permiso.
2. **Sin evidencia autoritativa, abstente o escala.** Más prompting no crea una fuente.
3. **Propiedad exacta, verificación determinista.** Los totales y esquemas no necesitan
   calificación subjetiva.
4. **Alta consecuencia, autoridad humana.** Dale a la persona evidencia y poder para
   rechazar.
5. **Fallo repetido, repara el sistema.** Añade un caso, un control o una regla de
   fuente.
6. **Hecho de producto cambiable, verifica en vivo.** Registra superficie, fecha y
   fuente.

### Trampas comunes

- **Empezar con el prompt final:** Los fallos de alcance y fuente se convierten en
  problemas de prosa.
- **Subir el archivo completo:** La evidencia superada compite con la política activa.
- **Confiar en la sintaxis de citas:** La fuente citada puede no implicar la afirmación.
- **Dejar que el revisor redescubra el estado:** El tiempo de traspaso consume el ahorro
  prometido.
- **Automatizar la publicación primero:** Se ignoran la reversibilidad y la autoridad.
- **Tratar las pruebas como prueba de seguridad:** Las pruebas unitarias cubren reglas
  implementadas, no la verdad organizacional.
- **Congelar detalles actuales del producto en el diseño:** Términos, funciones,
  modelos, costes y límites derivan.

### Ejercicios

1. Reemplaza el escenario ficticio con una tarea recurrente real, preservando las
   puertas de cinco días.
2. Añade una regla de validador para una política propia de tu flujo.
3. Escribe una prueba fallida antes de implementar esa regla.
4. Compara un prompt gigante con el flujo de cuatro etapas sobre los mismos diez casos.
5. Pide a un revisor que complete el traspaso usando solo tu paquete. Registra cada
   hecho que tuvo que solicitar.
6. Calcula el coste por resumen aceptado, incluyendo tiempo de revisión y retrabajo.

## Términos clave

- **Flujo de decisión:** Una secuencia que convierte evidencia gobernada en una acción
  o recomendación revisada.
- **Instantánea de fuentes:** el conjunto de evidencia fijo y versionado usado para una
  ejecución.
- **Afirmación consecuencial:** Una afirmación que afecta materialmente una decisión o
  acción.
- **Paquete de validación:** Fuentes, afirmaciones, gobernanza y estado de traspaso
  estructurados y verificados antes del lanzamiento.
- **Nivel de lanzamiento:** Estado de bloquear, revisar o calidad según la consecuencia.
- **Dueño de decisión:** La persona con autoridad y responsabilidad sobre la elección
  final.
- **Revisión de delta:** Revalidar los cambios introducidos tras una aprobación previa.
- **Evidencia de preparación:** Resultados de pruebas, casos de fallo, aprobaciones y
  prueba del respaldo, no una garantía general.

## Lecturas adicionales

- [Guía del examen Claude Certified Associate Foundations](https://everpath-course-content.s3-accelerate.amazonaws.com/instructor%2F6nizmqk8tpzpfjvt6qmmav7rh%2Fpublic%2F1783542847%2FClaude+Certified+Associate+%E2%80%93+Foundations+Exam+Guide.pdf)
- [Anthropic: construir agentes eficaces](https://www.anthropic.com/research/building-effective-agents)
- [Anthropic: define criterios de éxito y construye evaluaciones](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)
- [Anthropic: API y retención de datos](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)
- [AI Engineering from Scratch: contratos de alcance](../../../../../phases/14-agent-engineering/36-scope-contracts/)
- [AI Engineering from Scratch: puertas de verificación](../../../../../phases/14-agent-engineering/38-verification-gates/)
- [AI Engineering from Scratch: traspaso entre sesiones](../../../../../phases/14-agent-engineering/40-multi-session-handoff/)

El temario oficial del examen y el comportamiento de los productos Claude pueden
cambiar. Este proyecto final está alineado con la guía vigente en julio de 2026 y
fuentes verificadas el 2026-08-08. Confirma la guía actual, los términos de producto,
modelos, límites y controles antes de confiar en hechos específicos de una versión.