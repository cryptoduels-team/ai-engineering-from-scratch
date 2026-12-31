# Comunicación con las partes interesadas, registros de decisiones (ADR) y responsabilidades

> Una arquitectura no está entregada cuando el diagrama termina. Está entregada cuando el siguiente dueño puede operar la decisión.

**Tipo:** Reference
**Lenguajes:** Python
**Prerrequisitos:** [Análisis de necesidades del negocio, requisitos y acuerdos de nivel de servicio](../../22-business-discovery-requirements-and-slas/), [Gobernanza empresarial, cumplimiento y revisión humana](../../27-enterprise-governance-compliance-and-hitl/); Fase 17, lección 23
**Tiempo:** ~135 minutos

## Objetivos de aprendizaje

- Comunicar una arquitectura a niveles ejecutivo, de producto, de ingeniería y de control
- Escribir registros de decisión que preserven las disyuntivas y las condiciones de reversión
- Convertir un diseño en guía de implementación, puertas de despliegue y propiedad nombrada
- Definir aceptación del traspaso y preparación operativa
- Ejecutar la gestión de feedback y cambios a lo largo del ciclo de vida del sistema

## El problema

Un arquitecto presenta un diagrama detallado multiagente a un comité ejecutivo. El
diagrama contiene rutas de modelo, servidores MCP, índices vectoriales, colas de eventos,
evaluadores y tracing. Nadie puede responder tres preguntas básicas:

- ¿Qué decisión de negocio se está aprobando?
- ¿Qué riesgo permanece tras los controles propuestos?
- ¿Quién es dueño del sistema tras el lanzamiento?

El mismo diseño se entrega luego a ingeniería como una diapositiva. Las decisiones
críticas viven solo en la memoria de la reunión. Operaciones no recibe ningún SLO ni
regla de rollback. El equipo de política no sabe que es dueño de la frescura del
conocimiento. Los revisores descubren su cola solo durante el piloto.

El diseño puede ser técnicamente correcto y aun así no ser entregable. La
comunicación y la propiedad del ciclo de vida son responsabilidades de arquitectura.

## El concepto

### Un sistema necesita varias vistas

Distintas partes interesadas necesitan distintas decisiones, no distintas verdades.

| Audiencia | Pregunta primaria | Evidencia mínima |
|----------|------------------|------------------|
| Ejecutiva | ¿El valor vale el riesgo residual y la inversión? | resultado, línea base, objetivo, opciones, rango de coste, decisión de riesgo |
| Producto y operaciones | ¿Cómo cambian el flujo y la experiencia de usuario? | journey, excepciones, revisión, SLOs, plan de adopción |
| Ingeniería | ¿Qué se debe construir y cómo se comportan las fronteras? | componentes, contratos, identidad, errores, versiones, pruebas |
| Seguridad y privacidad | ¿Dónde cruzan fronteras los datos y la autoridad? | mapa de datos, modelo de amenazas, controles, retención, evidencia |
| Dueño del dominio | ¿La salida es válida para la tarea real? | casos de evaluación, fuentes, política, escalación, propiedad del cambio |
| SRE y soporte | ¿Cómo se detecta, limita y recupera el fallo? | telemetría, alertas, manuales de operación, rollback, dependencias |

No simplifiques eliminando la decisión. Traduce la misma decisión a la evidencia que
cada audiencia usa.

### Construye una narrativa de arquitectura

Una revisión útil sigue una secuencia de decisiones:

1. Flujo actual y problema medible.
2. Restricciones y riesgos que dan forma a la solución.
3. Opciones consideradas.
4. Arquitectura recomendada y por qué gana.
5. Consecuencias y alternativas rechazadas.
6. Verificación y plan de despliegue.
7. Riesgo residual y aprobaciones requeridas.
8. Propiedad durante la operación y el cambio.

Empezar con un diagrama de componentes obliga a la audiencia a reconstruir esa lógica.
Dales la lógica primero.

### Usa diagramas para responder una pregunta

```mermaid
flowchart LR
    D["Análisis inicial\nresultado y restricciones"] --> A["Arquitectura\nopciones y decisión"]
    A --> B["Construcción\ncontratos y pruebas"]
    B --> V["Validación\nevidencia sin conexión"]
    V --> P["Piloto\nevidencia de producción con controles"]
    P --> O["Operación\nobjetivos de servicio e incidentes"]
    O --> I["Iteración\ncomentarios y revisión de cambios"]
    I --> D
```

Un diagrama de contexto responde quién y qué cruza la frontera del sistema. Un diagrama
de flujo de datos responde dónde se mueven datos sensibles. Un diagrama de secuencia
responde cómo funciona una trayectoria. Un diagrama de despliegue responde la propiedad
del runtime. Un mapa de controles responde dónde se previene, detecta y corrige el
riesgo.

Un diagrama sobrecargado no responde bien ninguna de ellas.

### Registra decisiones, no transcripciones de reuniones

Un ADR debería ser lo bastante corto para leerse y lo bastante completo para
revisitarse.

Campos requeridos:

- estado y dueño de la decisión
- contexto y restricciones
- opciones y evidencia
- decisión y razonamiento
- consecuencias y riesgo residual
- alternativas rechazadas
- plan de verificación
- condiciones de reversión y fecha de revisión

Las alternativas rechazadas importan. Sin ellas, un equipo futuro repite el mismo
análisis o cambia el diseño sin entender qué restricción rompe.

Usa confianza explícita. "Estimamos" es más honesto y útil que presentar un número de
latencia o coste no probado como hecho.

### Convierte la arquitectura en contratos

La guía de implementación necesita fronteras verificables por máquina:

- esquemas de solicitud y respuesta
- requisitos de identidad y autorización
- versionado y reglas de compatibilidad
- comportamiento de timeout, reintento, cancelación e idempotencia
- categorías de error estructuradas
- clasificación y retención de datos
- propiedad de prompt, modelo, herramienta y conocimiento
- fixtures de evaluación y puertas de lanzamiento
- campos de observabilidad y redacción

Un paquete de arquitectura debería apuntar a estos contratos. No debería duplicar cada
línea de implementación.

### Define la propiedad por decisión

"El equipo de IA es dueño" es demasiado amplio.

Nombra dueños para:

- resultado de negocio
- flujo de producto y comunicación con usuarios
- contrato de prompt y de salida
- selección y enrutamiento de modelos
- servicio de herramienta e integración
- frescura de la fuente de conocimiento
- identidad y permisos
- etiquetas de evaluación y umbrales de aceptación
- controles de seguridad y cumplimiento
- SLO de runtime y respuesta a incidentes
- gestión de proveedor y coste
- desuso y retiro

Separa a la persona que recomienda un cambio de la persona autorizada a aceptar su
riesgo.

### Diseña la aceptación del traspaso

El traspaso está completo cuando el equipo receptor puede operar y cambiar el sistema
con seguridad, no cuando se envía un enlace a un documento.

Criterios de aceptación:

- dueños y contactos de escalación confirmados
- arquitectura y ADRs al día
- dependencias y accesos aprovisionados
- dashboards y alertas activos
- manuales de operación ensayados con simulacros de fallo
- suite de evaluación ejecutable y líneas base almacenadas
- rollback probado
- retención y eliminación de datos verificadas
- cola de revisores con personal
- limitaciones conocidas comunicadas
- procesos de cambio e incidentes acordados

Usa una revisión de aceptación conjunta. El dueño receptor debería demostrar
recuperación ante un fallo simulado.

### Planea la adopción como parte del flujo

Los sistemas de IA cambian la forma de trabajar de las personas. Capacitar solo en la
interfaz es insuficiente. Los usuarios necesitan saber:

- qué tareas están dentro del alcance
- qué evidencia inspeccionar
- cuándo editar, rechazar o escalar
- qué datos se pueden ingresar
- qué registra el sistema
- cómo reportar comportamiento dañino o incorrecto
- qué sucede cuando el servicio no está disponible

Mide la adopción con resultado y calidad, no solo con inicios de sesión. Un número alto
de uso puede reflejar un flujo forzado o retrabajo repetido.

### Comunica incidentes por impacto y decisión

Durante un incidente, separa el hecho confirmado, el impacto actual, la mitigación y lo
desconocido.

```text
Impacto: ¿qué usuarios, tareas o registros podrían verse afectados?
Evidencia: ¿qué datos de telemetría o evaluación lo confirman?
Contención: ¿qué capacidad se desactiva o se redirige por una vía segura?
Recuperación: ¿qué comprobaciones deben superarse antes de restablecer el servicio?
Seguimiento: ¿qué control, responsable o supuesto cambia?
```

No especules sobre la intención del modelo. Describe el comportamiento observable del
sistema y la respuesta del control.

### Mantén conectada la evidencia del ciclo de vida

Cada resultado de producción debería ser trazable a:

- requisito y decisión
- versión del sistema y la configuración
- evidencia de prueba y aprobación
- despliegue y traza de runtime
- revisión humana o anulación
- resultado aguas abajo
- solicitud de cambio si la evidencia revela un problema

Esta cadena soporta depuración, gobernanza e iteración racional.

## Constrúyelo

## Laboratorio interactivo

```figure
28-adr-lifecycle
```

Usa el explorador del ciclo de vida del ADR para mover una decisión desde el descubrimiento
hasta la construcción, validación, piloto, operación, incidente y reconsideración. Cambia
la evidencia o la condición de reversión y observa qué dueño debe actuar después.

## Laboratorio de práctica

Hace fallar el simulacro de recuperación obsoleta, traza la evidencia cambiada hasta su
dueño de decisión y actualiza el ADR en lugar de editar solo el diagrama.

## Artefacto entregado

El [`outputs/delivery-handoff-packet.md`](../outputs/delivery-handoff-packet.md)
rellenado conecta una decisión ejecutiva, un ADR, contratos de ingeniería, un simulacro
operativo y un mapa de propiedad.

## Verifícalo

Verifica sus decisiones, dueños, prueba de recuperación y disparador de reversión
medible:

```bash
cd certifications/claude/lessons/28-stakeholder-communication-adrs-and-lifecycle
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

El quiz comprueba las decisiones de comunicación y ciclo de vida.

## Conexión con el proyecto final

Usa el paquete de entrega verificado como la sección final de traspaso del proyecto
final de Architect Professional.

Crea un paquete de entrega con cinco artefactos.

### 1. Brief ejecutivo de decisión

Una página: problema, línea base, objetivo, opciones, recomendación, rango de
inversión, principales riesgos, verificación y decisión solicitada.

### 2. Registro de decisión de arquitectura

Captura el patrón seleccionado y al menos dos alternativas rechazadas. Incluye
condiciones de reversión.

### 3. Índice de contratos de ingeniería

```markdown
| Límite | Contrato | Responsable | Regla de versiones | Regla ante fallos | Prueba |
|----------|----------|-------|--------------|--------------|------|
```

### 4. Lista de comprobación de preparación operativa

Incluye dashboards, alertas, manuales de operación, accesos, evaluación, rollback, dependencias,
capacidad de revisión y comunicación de incidentes.

### 5. Mapa de propiedad y cambios

```markdown
| Decisión o activo | Responsable de operación | Responsable de aprobar cambios | Evidencia | Cuándo revisar |
|-------------------|-----------------|-----------------|----------|----------------|
```

Ejecuta un ejercicio de mesa. Simula recuperación obsoleta causando recomendaciones no
seguras, un servicio de autorización fallido y deriva del evaluador. El equipo receptor
debería identificar el impacto, contener la capacidad, recuperarse desde una versión
conocida como segura y registrar la propiedad del seguimiento.

## Úsalo

Para un asistente de investigación empresarial, provee estas vistas:

- Ejecutiva: reducción del ciclo de tiempo del analista, objetivo de calidad de
  evidencia, presupuesto y riesgo residual de confidencialidad.
- Producto: journey de consulta, estado de evidencia insuficiente, experiencia de
  citas y camino de feedback.
- Ingeniería: contratos de recuperación, modelo, herramienta, identidad y evaluación.
- Seguridad: frontera de tenant, permisos de fuente, logs, retención y controles de
  incidente.
- Operaciones: dashboards de frescura, latencia, coste, error y calidad con reglas de
  rollback.

Los hechos permanecen consistentes. El detalle sigue la decisión que cada audiencia
posee.

Al final del piloto, revisa más que exactitud. Compara tiempo de analista, inspección de
citas, carga de trabajo de revisores, adopción por clase de tarea, coste por informe
aceptado e incidentes. Decide expandir, revisar, restringir o detener.

## Patrones de decisión para el examen

Cuando un escenario pregunta cómo comunicar disyuntivas, enuncia consecuencia de negocio,
evidencia técnica, alternativas rechazadas y riesgo residual en un lenguaje adecuado a
la audiencia.

Prefiere respuestas que:

- ejecuten descubrimiento estructurado antes del compromiso
- documenten contexto, opciones y consecuencias
- asignen dueños a prompts, datos, herramientas, controles, métricas y operaciones
- definan contratos de implementación y de fallo
- exijan preparación operativa y aceptación del traspaso
- conecten el feedback con decisiones de cambio versionadas

Evita respuestas que entreguen un diagrama sin SLOs, manuales de operación, evaluadores, propiedad ni
rollback.

## Trampas comunes

### Una sola presentación para cada audiencia

O los ejecutivos se ahogan en implementación o los ingenieros reciben afirmaciones
vagosas. Usa vistas consistentes ajustadas a las decisiones.

### Arquitectura como artefacto de lanzamiento

La arquitectura cambia con la evidencia, la escala, las dependencias y el riesgo. Mantén
decisiones y diagramas versionados durante la operación.

### Propiedad por nombre de equipo

Una etiqueta de equipo no identifica quién actualiza una fuente obsoleta, acepta un
cambio de eval o responde a una alerta. Asigna decisiones concretas.

### Adopción igual a valor

El uso puede subir mientras la calidad, la carga de revisión o el tiempo total de
manejo empeoran. Mide el resultado.

## Ejercicios

1. Convierte una arquitectura técnica en un brief ejecutivo de decisión de una página.
2. Escribe un ADR con una condición de reversión medible.
3. Crea un simulacro de traspaso para una herramienta que comienza a devolver resultados
   parciales.
4. Asigna dueños para cada artefacto cambiable en una aplicación RAG.
5. Diseña una scorecard de adopción que incluya calidad, retrabajo y confianza del
   usuario.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|-----------------|------------------------|
| Parte interesada | Cualquiera invitado a una reunión | Una persona o grupo que posee, afecta o soporta una decisión o resultado |
| ADR | Documentación de arquitectura | Un registro enfocado de una decisión, su contexto, alternativas y consecuencias |
| Traspaso | Enviar los documentos | Transferir capacidad operativa y responsabilidad aceptada con evidencia |
| Preparación operativa | El despliegue tuvo éxito | Dueños, controles, observabilidad, recuperación, evaluación y soporte están probados |
| Adopción | Número de usuarios | Uso sostenido del flujo que produce el resultado previsto sin carga oculta |
| Condición de reversión | Falta de confianza | Evidencia que dispara un cambio planeado de arquitectura o alcance |

## Lecturas adicionales

- [Documentación de la plataforma Claude](https://platform.claude.com/docs/en/home) para las fronteras de implementación actuales
- [Construir agentes eficaces](https://www.anthropic.com/research/building-effective-agents) para explicar elecciones de flujo y de agentes
- Fase 17, lección 23 para prácticas de SRE
- Fase 14, lección 40 para traspasos técnicos estructurados
- Fase 17, lección 24 para respuesta a incidentes y recuperación operativa