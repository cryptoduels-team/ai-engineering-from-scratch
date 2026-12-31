# Elige el producto más sencillo que permita realizar la tarea

> Elegir un producto es una decisión de arquitectura. Incluso un resultado correcto puede quedar obsoleto, ser difícil de revisar o costar demasiado si eliges mal.

**Tipo:** Learn
**Idiomas:** Python
**Prerrequisitos:** [Estudia las decisiones, no el vocabulario](../../00-certification-strategy/), [Plataformas gestionadas de LLM](../../../../../phases/17-infrastructure-and-production/01-managed-llm-platforms/)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Elegir entre chat, Projects, Research, archivos y Artifacts, connectors y superficies programáticas.
- Explicar el rol duradero de Haiku, Sonnet y Opus sin depender de una versión específica de modelo.
- Ajustar una superficie y un modelo a las restricciones de calidad, velocidad, coste, frescura y governance.
- Comparar las rutas de despliegue de Anthropic directo, Amazon Bedrock, Google Vertex AI y Microsoft Foundry con un architecture decision record.
- Identificar cuándo la memoria, el conocimiento de proyecto o una conversación nueva son el mecanismo correcto de continuidad.
- Marcar los hechos de producto cambiantes con una fuente oficial y una fecha de verificación.

## El problema

Una líder de operaciones prepara el brief semanal de competencia. Abre el chat de la semana pasada, pega tres enlaces nuevos, pide una actualización y reenvía el resultado.

La salida está pulida. También cita un precio antiguo de producto tomado de la conversación anterior, se pierde un cambio de política en un documento interno y contiene una afirmación de un competidor sin fuente. El fallo no empezó con la redacción. Empezó con la superficie de trabajo elegida.

Un chat viejo arrastraba contexto obsoleto. Los enlaces pegados no garantizaban una investigación exhaustiva. La política interna no formaba parte del conocimiento disponible. El flujo no tenía ningún paso de verificación de afirmaciones.

El objetivo del examen se llama selección de producto y modelo, pero la habilidad real es el diseño de fronteras. Tú decides qué puede ver Claude, qué puede recordar, qué puede recuperar, qué puede crear y cuánta capacidad de razonamiento merece la tarea.

## El concepto

### Empieza por el trabajo, no por el menú de funcionalidades

Describe la tarea a lo largo de seis dimensiones:

| Dimensión | Pregunta |
|---|---|
| Recurrencia | ¿Es de una sola vez, repetida o continua? |
| Conocimiento | ¿La fuente requerida es pequeña, grande, privada o cambiante? |
| Frescura | ¿Puede estar mal la copia de ayer hoy? |
| Salida | ¿El resultado es una respuesta, un reporte, un archivo, un análisis o un flujo reutilizable? |
| Consecuencia | ¿Qué pasa si el resultado está mal o la acción no es la intención? |
| Colaboración | ¿Lo usa una persona, o un equipo debe compartirlo y mantenerlo? |

Solo entonces elige la superficie.

### El chat es para trabajo conversacional acotado

Un chat nuevo suele ser el valor por defecto correcto para una tarea de una sola vez con una entrada clara. Te da una frontera de contexto limpia. Úsalo para redactar, hacer brainstorming, explicar, transformar texto suministrado y análisis cortos.

Un chat de larga duración se vuelve peligroso cuando las suposiciones viejas influyen discretamente en el trabajo nuevo. Reinicia cuando cambia el objetivo, el contexto contiene instrucciones en conflicto, o no puedes explicar qué mensajes anteriores siguen importando. Antes de reiniciar, extrae un traspaso corto y verificado si se necesita continuidad.

La búsqueda de chats y la memoria pueden recuperar contexto previo, pero no son sustitutos de una fuente de verdad aprobada. La memoria es útil para preferencias y contexto de trabajo duradero. Una política, una lista de precios o un registro de cliente pertenecen a un sistema mantenido con propiedad y fechas.

### Los Projects son fronteras de contexto mantenidas

Un Project agrupa chats enfocados con instrucciones de proyecto y una base de conocimiento. Es el mejor encaje cuando el mismo contexto estable sostiene trabajo repetido, como una guía de marca, un programa de investigación, un procedimiento operativo o un compromiso de cliente.

La ventaja no es solo el almacenamiento. Es la repetibilidad. Cada conversación nueva empieza dentro de una frontera intencionada.

El riesgo es la configuración obsoleta. Un Project que contiene la política del trimestre pasado puede tomar consistentemente la misma decisión equivocada. Cada Project necesita un dueño, un inventario de fuentes, una cadencia de revisión y un proceso de eliminación.

El comportamiento oficial del producto cambia. Según se verificó el 8 de agosto de 2026, el material de ayuda de Anthropic dice que los Projects pueden contener instrucciones y conocimiento subido, y pueden usar recuperación cuando el conocimiento se acerca a los límites de contexto. La disponibilidad, los límites y los requisitos de plan deben verificarse de nuevo en el centro de ayuda vigente.

### Cowork es un bucle de tarea dirigible

Cowork es una superficie de producto para trabajo de conocimiento multi-paso, no una ruta de despliegue separada ni un objetivo de examen en esta lección. Según se verificó el 9 de agosto de 2026, el material de ayuda actual de Anthropic describe un bucle de tarea dirigido por resultados: describes el resultado, revisas el enfoque, observas el progreso y diriges o rediriges el trabajo mientras se ejecuta. Los Projects pueden proporcionar archivos permanentes, enlaces, instrucciones y memoria para tareas relacionadas. Las Skills proporcionan flujos reutilizables, mientras que los plugins pueden empaquetar skills, connectors, agentes y hooks.

Usa Cowork cuando el resultado sea un archivo real o una tarea coordinada a través de fuentes aprobadas y el trabajo se beneficie de la dirección humana. Mantén estrecha la frontera de archivos: la documentación actual dice que el acceso local se limita a las carpetas conectadas, las operaciones de archivos pasan por permisos y la eliminación permanente requiere aprobación explícita. Para archivos sensibles, plugins desconocidos, acciones con consecuencias o acceso amplio al ordenador, usa aprobación manual, permanece cerca de la tarea y revisa los archivos resultantes. Un bucle de larga duración no transfiere la responsabilidad al modelo.

### Research es para investigación multi-fuente

Usa Research cuando la tarea requiera recolección amplia de información, varias búsquedas, síntesis y citas. Una búsqueda web directa es mejor para un hecho actual y estrecho. Research es mejor para preguntas como comparar mercados, revisar varios papers o conciliar fuentes públicas con material interno conectado.

Research no elimina la necesidad de juzgar las fuentes. Un informe largo puede seguir citando evidencia débil, combinando afirmaciones de fechas distintas u omitiendo una restricción privada. Trata las citas como navegación hacia la evidencia, no como prueba automática.

### Los archivos y los Artifacts hacen la salida inspeccionable

Elige la forma de salida según lo que pase después. El texto inline es apropiado cuando la respuesta se leerá y se descartará. Una tabla estructurada es mejor cuando los campos deben compararse. Un documento o spreadsheet descargable es mejor cuando el resultado entra en un proceso de negocio.

El artefacto debería exponer suposiciones, fuentes, fechas y elementos sin resolver. Un archivo hermoso que oculta incertidumbre es más difícil de revisar que una tabla simple con una columna de evidencia clara.

Las capacidades de creación y edición de archivos pueden cambiar según superficie, plan, tipo de archivo y tamaño. Verifica los límites actuales antes de diseñar un flujo recurrente en torno a ellos.

### Los connectors intercambian copiado por acceso en vivo y con permisos

Los connectors permiten a Claude recuperar de, o actuar dentro de, servicios externos. Son útiles cuando la frescura de la fuente importa y el copiar-pegar manual derivaría.

No selecciones un connector solo porque exista. Comprueba:

- Si es de solo lectura o puede modificar datos.
- Qué permisos hereda de la cuenta conectada.
- Si cada acción requiere aprobación.
- Qué datos se retienen con la conversación.
- Si los administradores de la organización deben activarlo.
- Si el connector expone el tipo de contenido exacto que necesitas.

Según se verificó el 8 de agosto de 2026, la documentación oficial dice que los connectors de Google Workspace pueden buscar en Gmail, trabajar con Calendar y Drive, y requieren aprobación explícita para las acciones. También documenta limitaciones, incluido contenido que puede no ser visible. Esos detalles son hechos de producto cambiantes.

### Las superficies de API y de código son para comportamiento de software propio

Pasa a una API, Claude Code o un runtime de agente cuando necesites integración determinista, interfaces personalizadas, pruebas automatizadas, configuración versionada o ejecución repetida dentro de un sistema de software.

No construyas una aplicación para evitar aprender a configurar un Project. Constrúyela cuando el flujo necesite un contrato que el producto de chat no puede expresar, como un schema de salida tipado, autorización propiedad de la aplicación o evaluación automatizada en cada release.

### Cómo elegir el plano de control para el despliegue

Elegir una superficie de trabajo y elegir dónde se ejecuta Claude son decisiones distintas. Un Project puede ser la superficie correcta para empleados mientras una aplicación separada usa una API alojada en la nube. No esconda ambas decisiones detrás de la palabra "Claude".

Según se verificó el 9 de agosto de 2026, la documentación oficial de Anthropic describe cuatro rutas de despliegue que una revisión de arquitectura empresarial debería comparar:

| Ruta | Plano de control y contratación | Conviene cuando | Revisar antes de aprobar |
|---|---|---|---|
| Claude for Enterprise y API directa de Claude | Anthropic administra el producto humano y los servicios de API first-party. Los asientos Enterprise y los workspaces de API directa son formas de uso separadas. | La contratación directa de Anthropic es aceptable, importa el acceso a productos first-party y ningún marketplace de nube es obligatorio. | Identidad empresarial y política de asientos, autenticación de API, presupuestos de workspace, términos de datos, funcionalidades disponibles y ciclo de vida del modelo. |
| Amazon Bedrock | Autenticación, facturación, regiones, cuotas y límites de inferencia gestionados por AWS nativos. | La organización ya gobierna la AI de producción mediante AWS IAM, la contratación de AWS y controles de compliance de AWS. | Acceso a modelos, endpoint regional, diferencias de funcionalidades, tratamiento de datos de AWS, cuotas y la generación exacta de la API de Bedrock. |
| Google Vertex AI | Identidad de proyecto de Google Cloud, facturación y endpoints globales, multi-región o regionales. | La carga de trabajo pertenece a un landing zone de Google Cloud existente y a sus controles de IAM, facturación, logging y residencia. | Soporte de modelos y funcionalidades, geografía del endpoint, capacidad provisionada versus pay-as-you-go y tratamiento de datos de Google Cloud. |
| Microsoft Foundry | Endpoints y autenticación nativos de Azure con facturación de Azure Marketplace. La documentación actual describe opciones alojadas en Azure y alojadas por Anthropic. | La contratación de Azure, la identidad Entra, el RBAC de Azure y las operaciones de Foundry ya son la ruta aprobada. | Opción de hosting, tipo de despliegue, región o zona de datos, soporte de modelos y funcionalidades, y términos actuales del procesador. |

Estas filas no son un ranking. Son un mapa de propiedad. La mejor ruta es la que satisface las restricciones de la organización con los menos planos de control nuevos.

Trata el acceso directo de Anthropic como una familia de compras, pero mantén sus controles explícitos. Claude for Enterprise gobierna personas nombradas y trabajo compartido. La API directa de Claude gobierna cargas de trabajo de aplicación a través de organizaciones y workspaces de API. Un asiento no es capacidad de API, y un límite de gasto de API no es una política de asientos.

Las nubes partner también difieren en quién opera y procesa cada capa. Según se verificó el 9 de agosto de 2026, la documentación de retención de datos de Anthropic dice que Anthropic es el procesador de datos para la API first-party de Claude y Microsoft Foundry, mientras que el proveedor de nube es el procesador de datos para Amazon Bedrock y Google Cloud. Foundry tiene además opciones de hosting cuyas fronteras deben leerse de la página actual de Foundry. Registra la oferta exacta, la región y la opción de hosting en vez de escribir solo "Azure" o "AWS".

### Puntúa el requisito, no al proveedor

Escribe los criterios de decisión antes de reunirte con un proveedor:

| Criterio | Pregunta de arquitectura |
|---|---|
| Compromiso de nube | ¿Qué landing zones, controles de red, sistemas de logging y equipos de soporte ya existen? |
| Procurement | ¿El consumo debe fluir por un marketplace de nube o por un acuerdo directo con Anthropic? |
| Compliance y frontera de datos | ¿Quién es el procesador, dónde se ejecuta la inferencia, qué puede salir de la frontera y qué términos de retención aplican? |
| Identidad | ¿Usarán las personas SSO y SCIM empresariales, o las cargas usarán identidad de nube, federación o credenciales de API acotadas? |
| Asientos y presupuestos | ¿Estás comprando acceso de usuario nombrado, tokens de aplicación, capacidad provisionada, o más de una de estas? ¿Dónde se aplican los límites? |
| Control operativo | ¿Quién es dueño de la activación de modelos, cuotas, regiones, logs, respuesta a incidentes, trabajo de deprecación y verificación de funcionalidades? |

Pondera cada criterio para la carga real, puntúa cada ruta con una razón breve y calcula el resultado. Una puntuación sin razón es decoración. Una puntuación copiada a una organización distinta es desinformación.

Termina con un registro de decisión de arquitectura (ADR). Declara la ruta elegida, las alternativas rechazadas, las consecuencias y los disparadores de revisión. El compromiso de nube, los términos del procesador, las funcionalidades requeridas o la vía de contratación pueden cambiar, así que una decisión aceptada aún necesita una fecha de revisión.

### Las familias de modelos son roles, no niveles de estatus

El patrón duradero de familias es:

- **Haiku:** prioriza velocidad y bajo coste para trabajo estrecho, bien especificado y de alto volumen.
- **Sonnet:** equilibra capacidad, latencia y coste para la mayoría de los flujos profesionales.
- **Opus:** prioriza capacidad para el razonamiento, la síntesis y el trabajo agéntico más difíciles, donde la calidad medida gana el coste o la latencia adicional.

Las generaciones exactas, aliases, precios, límites de contexto, límites de salida, modos de pensamiento y disponibilidad de plataforma cambian. Nunca enseñes una tabla de versiones como conocimiento permanente. Usa la página actual de overview de modelos y precios.

La selección requiere evidencia. Ejecuta ejemplos representativos con el modelo más pequeño plausible. Escala solo cuando queden fallos medidos tras arreglar el prompt, el contexto y el diseño de validación.

```mermaid
flowchart TD
    A["Define el resultado y las restricciones"] --> B{"¿Se reutiliza un contexto compartido?"}
    B -->|"Sí"| C["Proyecto o aplicación propia"]
    B -->|"No"| D["Conversación nueva"]
    C --> E{"¿Se necesita una fuente externa en vivo o una acción?"}
    D --> E
    E -->|"Sí"| F["Conector autorizado, Research o API"]
    E -->|"No"| G["Archivos proporcionados o conocimiento del proyecto"]
    F --> H["Prueba el modelo más pequeño que podría servir"]
    G --> H
    H --> I["Aporta evidencia y revisa"]
```

## Constrúyelo

Crea un registro de selección de producto con dos decisiones vinculadas.

Primero, elige la superficie de trabajo para el brief semanal de competencia.

1. Declara la salida: un brief ejecutivo de dos páginas con un apéndice de fuentes.
2. Fija la frescura: afirmaciones públicas no más antiguas de siete días; hechos internos de producto del roadmap aprobado vigente.
3. Elige Research para la recolección pública amplia y un connector aprobado o una fuente de Project mantenida para documentos internos.
4. Elige un modelo probando un brief representativo de cinco fuentes en dos niveles de familia.
5. Compara cobertura factual, afirmaciones sin soporte, latencia y tiempo de revisión.
6. Exige que un dueño humano apruebe las afirmaciones finales.
7. Registra la documentación de producto y la fecha usadas para cada hecho cambiable.

Tu registro de decisión debería incluir las alternativas rechazadas. Explica por qué reutilizar el chat viejo pierde por contexto obsoleto, y por qué una aplicación personalizada es prematura si el flujo nativo cumple el requisito.

Segundo, completa una matriz de decisión de despliegue para una carga de trabajo de aplicación:

1. Escribe una carga de trabajo concreta y los seis criterios de despliegue antes de asignar puntuaciones.
2. Compara Claude for Enterprise y el acceso directo a API, Amazon Bedrock, Google Vertex AI y Microsoft Foundry.
3. Pondera cada criterio de uno a cinco para esta carga.
4. Da a cada candidato una puntuación de encaje de uno a cinco y una razón para cada criterio.
5. Vincula cada afirmación de plataforma cambiable a la documentación oficial actual y registra la fecha de verificación.
6. Selecciona el encaje ponderado más alto, luego escribe las consecuencias del ADR y los disparadores de revisión.

No manipules los pesos para forzar un proveedor preferido. Si una regla de compliance estricta descalifica una ruta, declárala como puerta antes de puntuar.

## Laboratorio interactivo

Usa la figura de encaje de modelo para cambiar recurrencia, frescura, consecuencia, colaboración y restricciones de salida. El punto no es encontrar una superficie universalmente mejor. Es observar qué restricción hace que una superficie más simple deje de encajar.

```figure
01-claude-model-fit
```

## Laboratorio de práctica

Ejecuta el evaluador local de encaje, luego haz fallar una puerta al modelo más barato o haz que una superficie más simple satisfaga todas las restricciones. Cambia los pesos de despliegue, rompe una puntuación de candidato o elimina evidencia fechada. La recomendación debe cambiar por evidencia, no por preferencia de producto o nube.

## Artefacto entregado

`outputs/product-selection-record.json` contiene una decisión de superficie de trabajo rellenada para el brief semanal de competencia más una matriz de despliegue y un ADR para una aplicación regulada basada en Azure. La sección de despliegue cubre las cuatro rutas actuales, seis criterios ponderados, razones específicas de escenario, evidencia oficial fechada, consecuencias y disparadores de revisión.

## Verifícalo

Ejecuta el validador determinista y sus pruebas:

```bash
cd certifications/claude/lessons/01-claude-product-and-model-landscape/code
python3 main.py
python3 -m unittest discover tests -v
```

El validador rechaza hechos de producto sin fecha, una elección de modelo ausente del benchmark, propiedad humana faltante, decisiones sin alternativa rechazada, rutas de despliegue incompletas, deriva aritmética, un ADR que ignora el encaje ponderado más alto y evidencia oficial faltante. Adapta el registro rellenado a un flujo recurrente que poses.

## Conexión con el capstone

El cuestionario de la lección prueba el encaje de producto y modelo bajo restricciones cambiantes. El artefacto alimenta la selección de producto y las decisiones de frontera de fuente en los capstones 29 al 32, donde deberás defender por qué una superficie más pequeña o más nativa pierde.

## Úsalo

Usa esta tarjeta compacta de decisión antes de empezar a trabajar:

```text
Resultado:
Frecuencia:
Fuentes necesarias y vigencia:
Sensibilidad de los datos:
Formato de salida:
Persona responsable:
Producto elegido:
Familia de modelos elegida:
Modalidad de despliegue:
Compromisos de consumo en la nube y vía de contratación:
Límites de los datos y responsable del tratamiento:
Licencias por usuario frente al presupuesto de la aplicación:
Por qué no bastan las alternativas más pequeñas o sencillas:
Fecha de verificación de los datos que pueden cambiar:
```

Si no puedes rellenar los campos de fuente y dueño, no estás listo para hacer prompting.

Para la selección de modelos, mantén un pequeño set de comparación. Diez tareas representativas son más útiles que un ejemplo heroico. Incluye casos fáciles, ordinarios, ambiguos y propensos a fallo. Mide si el modelo más pequeño cumple el requisito. No compares solo el estilo de prosa.

## Patrones de decisión en el examen

- Una transformación acotada de una sola vez suele empezar en un chat nuevo.
- El trabajo repetido con contexto estable compartido apunta a un Project mantenido.
- La investigación amplia, actual y multi-fuente apunta a Research.
- Los datos externos frescos o la acción externa apuntan a un connector aprobado o una integración propia.
- El comportamiento estructurado, automatizado y verificable apunta a una API o superficie de código.
- La gobernanza y la contratación existentes de AWS pueden hacer de Bedrock el cambio operativo más pequeño.
- La gobernanza existente de Google Cloud y los requisitos de endpoint pueden hacer de Vertex AI el cambio operativo más pequeño.
- La contratación, la identidad y las operaciones de Foundry existentes de Azure pueden hacer de Microsoft Foundry el cambio operativo más pequeño.
- El acceso directo de Anthropic puede encajar cuando la contratación directa y los controles first-party son aceptables, pero los asientos empresariales y las cargas de API siguen siendo decisiones separadas.
- Selecciona el modelo más pequeño que cumple la calidad medida, no el modelo con la reputación más fuerte.
- Reinicia cuando el contexto viejo es más propenso a contaminar que a ayudar.

## Trampas comunes

- Reutilizar un chat viejo porque se siente conveniente.
- Tratar la memoria como una base de datos autoritativa.
- Subir un archivo una vez y suponer que permanecerá actualizado.
- Seleccionar Research para una búsqueda simple de un hecho.
- Dar a un connector más autoridad de la que la tarea requiere.
- Fijar en el código precios actuales de modelos dentro de una regla de decisión permanente.
- Elegir Opus antes de probar si Sonnet o Haiku cumple el objetivo.
- Construir una aplicación personalizada cuando una superficie nativa mantenida es suficiente.
- Elegir una nube por un titular de funcionalidades ignorando la contratación, la identidad y la propiedad de incidentes.
- Tratar un asiento de usuario nombrado como capacidad de aplicación o un presupuesto de API como política de asientos.
- Escribir "runs in our cloud" sin registrar la oferta exacta, la opción de hosting, la geografía del endpoint y el procesador.
- Congelar el soporte actual de modelos y funcionalidades en una matriz de proveedor permanente.

## Ejercicios

1. Elige una superficie para una reescritura de una sola vez, un flujo recurrente de Q&A de política, un reporte de mercado de cinco fuentes y un clasificador automático de tickets. Defiende cada elección.
2. Crea dos casos donde un connector sea peor que una subida de archivo.
3. Compara un modelo pequeño y uno grande en cinco tareas representativas. Define el éxito antes de ejecutarlas.
4. Audita un Project que uses. Lista su dueño, fuentes obsoletas, instrucciones persistentes y fecha de revisión.
5. Encuentra un límite actual de producto en el centro de ayuda oficial y regístralo como hecho fechado en vez de regla permanente.
6. Puntúa las cuatro rutas de despliegue para una aplicación de tu organización, luego cambia el peso de compromiso de nube y explica si el ADR debería cambiar.

## Términos clave

| Término | Significado |
|---|---|
| Work surface | La frontera de producto a través de la cual se gestionan entradas, contexto, herramientas y salidas |
| Project knowledge | Archivos o fuentes mantenidos para conversaciones dentro de un Project |
| Memory | Continuidad controlada por el usuario derivada del trabajo previo, separada de los datos de fuente autoritativa |
| Connector | Un enlace con permisos a un servicio externo o fuente de datos |
| Research | Una capacidad de recolección y síntesis de información multi-paso |
| Smallest sufficient capability | La superficie y el modelo menos complejos que cumplen todos los requisitos medidos |
| Deployment path | La ruta comercial y operativa a través de la cual personas o aplicaciones acceden a Claude |
| Control plane | El sistema que posee identidad, política, facturación, cuotas, despliegue y configuración operativa |
| Architecture decision record | Un registro fechado de una decisión, su contexto, alternativas, consecuencias y disparadores de revisión |

## Lecturas adicionales

- [Descripción general de modelos](https://platform.claude.com/docs/en/about-claude/models/overview)
- [Autenticación](https://platform.claude.com/docs/en/manage-claude/authentication)
- [Espacios de trabajo](https://platform.claude.com/docs/en/manage-claude/workspaces)
- [Configurar inicio de sesión único (SSO)](https://support.claude.com/en/articles/13132885-set-up-single-sign-on-sso)
- [Límites de gasto de Claude Enterprise](https://platform.claude.com/docs/en/manage-claude/spend-limits-api)
- [API y retención de datos](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)
- [Claude en Amazon Bedrock](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock)
- [Claude en Google Cloud](https://platform.claude.com/docs/en/build-with-claude/claude-on-vertex-ai)
- [Claude en Microsoft Foundry](https://platform.claude.com/docs/en/build-with-claude/claude-in-microsoft-foundry)
- [¿Qué son los Projects?](https://support.claude.com/en/articles/9517075-what-are-projects)
- [Primeros pasos con Claude Cowork](https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork)
- [Usar Claude Cowork con seguridad](https://support.claude.com/en/articles/13364135-use-claude-cowork-safely)
- [Usar Skills en Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude)
- [Instalar plugins de Cowork](https://claude.com/docs/cowork/guide/plugins)
- [Cuándo usar búsqueda web, extended thinking y Research](https://support.claude.com/en/articles/11095361-when-should-i-use-web-search-extended-thinking-and-research)
- [Usar connectors para extender Claude](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities)
- [Usar connectors de Google Workspace](https://support.claude.com/en/articles/10166901-use-google-workspace-connectors)
- [Ingeniería de contexto](../../../../../phases/11-llm-engineering/05-context-engineering/)
- [Enrutamiento de modelos](../../../../../phases/17-infrastructure-and-production/16-model-routing/)