# Protocolos de integración, identidad y mínimo privilegio

> Una herramienta no es segura porque Claude la use con cuidado. Lo es cuando el sistema rechaza el uso no autorizado.

**Tipo:** Build
**Lenguajes:** Python
**Prerrequisitos:** [Arquitectura de extremo a extremo: cómo equilibrar costos y beneficios](../../23-end-to-end-architecture-and-value-tradeoffs/); Fase 13, lecciones 01, 05, 06, 16 y 18
**Tiempo:** ~150 minutos

## Objetivos de aprendizaje

- Elegir integración API directa, CLI, MCP o agente-a-agente a partir de los requisitos
- Separar descubrimiento de capacidad de la autorización de ejecución
- Diseñar conjuntos de herramientas de mínimo privilegio y propagación de identidad
- Devolver errores estructurados y accionables sin filtrar secretos
- Colocar controles de aprobación, auditoría y revocación en el límite de ejecución

## El problema

Un agente de soporte puede leer tickets, redactar respuestas, emitir reembolsos y eliminar
cuentas de usuario. La mayoría del personal de soporte solo necesita las dos primeras
capacidades. El equipo mantiene las cuatro herramientas activas y añade un prompt:
"Nunca emitas reembolsos ni elimines cuentas a menos que sea absolutamente necesario".

Esto no es mínimo privilegio. La capacidad peligrosa sigue existiendo, el modelo
sigue viéndola, y la inyección de prompt puede seguir apuntándola. El texto de
confirmación puede reducir el uso accidental, pero no puede reemplazar la
autorización.

La corrección estructural es más pequeña: no exponer capacidades que el rol no
necesita, propagar la identidad de quien llama, y hacer cumplir el alcance más la
aprobación cuando una herramienta se ejecuta.

## El concepto

### Elige una forma de integración desde el límite

Los protocolos se solapan, pero resuelven problemas primarios distintos.

| Forma | Mejor ajuste | Disyuntiva principal |
|-------|----------|---------------|
| API directa | Tu aplicación conoce un contrato de servicio y necesita baja sobrecarga | Acoplamiento estrecho al servicio y descubrimiento personalizado |
| CLI | Automatización local o de CI alrededor de un ejecutable | Carga de gestión de procesos, entorno y salida |
| MCP | Un host necesita descubrimiento estándar de herramientas, recursos o prompts entre servidores | Otra frontera de protocolo y modelo de autorización que operar |
| Agente-a-agente | Un agente delega una tarea a otro servicio autónomo | Semánticas de confianza, identidad, progreso y fallo más difíciles |

MCP no reemplaza a todas las APIs. Una llamada a un servicio interno estable puede ser
más clara y rápida como API directa. MCP gana su lugar cuando varios hosts necesitan una
manera común de descubrir y llamar capacidades, o cuando la propiedad de las herramientas
debe permanecer detrás de una frontera de servidor.

Una CLI es útil para flujos de trabajo de desarrollo locales y CI, pero el trabajo de
larga duración necesita estado duradero, cancelación y recuperación de resultados más
allá de un proceso hijo frágil. La integración agente-a-agente tiene sentido cuando la
parte remota posee una tarea autónoma, no cuando es simplemente un endpoint de función.

### Separa descubrimiento, selección y ejecución

```mermaid
sequenceDiagram
    participant U as Identidad del usuario
    participant H as Aplicación anfitriona de Claude
    participant R as Registro de capacidades
    participant G as Control de autorización
    participant S as Servicio
    U->>H: Solicitud con identidad y propósito
    H->>R: Consultar capacidades permitidas para el rol
    R-->>H: Definiciones acotadas de herramientas
    H->>H: Claude elige una herramienta
    H->>G: Herramienta, argumentos, identidad y contexto
    G->>G: Alcance, política, aprobación y vigencia
    alt autorizado
        G->>S: Ejecutar con credencial de alcance limitado
        S-->>G: Resultado estructurado
        G-->>H: Resultado y referencia de auditoría
    else denegado
        G-->>H: Error estructurado que no admite reintentos
    end
```

El descubrimiento controla lo que el modelo ve. La autorización controla lo que
realmente sucede. Ambas son necesarias.

Si el descubrimiento devuelve todas las herramientas, el modelo paga un coste extra de
contexto y de elección. También ve descripciones de operaciones peligrosas. Si falta la
autorización, ocultar una herramienta es solo oscuridad. Quien llama puede seguir
alcanzando el endpoint directamente.

### Propaga la identidad, no la reemplaces

Una API key de aplicación identifica a la aplicación. No representa automáticamente al
usuario humano o al servicio que hace la solicitud.

Lleva:

- ID del principal
- tenant u organización
- sesión autenticada
- roles y alcances
- propósito o identificador de caso donde la política lo requiera
- referencia de aprobación para acción elevada
- IDs de solicitud y de traza

Los sistemas que reciben la solicitud deben decidir si la autorizan a partir de las declaraciones de
identidad confiables. No concedas una credencial de servicio amplia y le pidas a Claude
que simule permisos de usuario.

### Usa mínimo privilegio en cuatro niveles

1. Conjunto de herramientas: expón solo las capacidades necesarias para la tarea y el rol.
2. Esquema de herramienta: acepta solo los argumentos necesarios y restringe los valores.
3. Credencial: concede solo los alcances y recursos de servicio requeridos.
4. Acción: re-verifica la política actual, la propiedad del objeto y la aprobación en la ejecución.

Los permisos cambian. La aprobación expira. Una definición de herramienta puede haberse
cargado minutos antes. La autorización en tiempo de ejecución es el control final.

### Diseña la aprobación como una capacidad

"Pregúntale al usuario primero" es ambiguo. Una aprobación confiable contiene:

- acción propuesta exacta y parámetros
- efecto esperado y reversibilidad
- identidad del solicitante
- identidad aprobadora y autoridad
- hora de expiración
- semántica de un solo uso o uso acotado
- referencia de auditoría

Tras la aprobación, ejecuta la acción exacta revisada. Si cambian los argumentos,
solicita una nueva aprobación.

### Devuelve errores estructurados

Las herramientas fallan de formas que requieren recuperación distinta.

```json
{
  "ok": false,
  "error": {
    "category": "authorization",
    "retryable": false,
    "message": "refunds:write scope is required",
    "safe_details": {
      "required_action": "request authorized human review"
    }
  }
}
```

Las categorías pueden incluir validación, autorización, no encontrado, conflicto,
límite de tasa, dependencia, timeout e interna. Indica al agente si el reintento es
seguro y qué puede cambiar el resultado. No devuelvas stack traces crudos, tokens ni
mensajes aguas arriba que contengan secretos.

### El descubrimiento progresivo reduce la hinchazón de capacidades

Los catálogos grandes de herramientas consumen contexto y aumentan los errores de
selección. Empieza con un conjunto pequeño y estable más un mecanismo de búsqueda o
registro. Carga herramientas especializadas cuando la tarea establece la necesidad.

El descubrimiento progresivo debe seguir haciendo cumplir el alcance del principal. La
búsqueda no debe revelar la existencia ni la descripción de capacidades que quien llama
no puede conocer.

### Los alcances de MCP no definen la autorización de negocio

MCP estandariza el intercambio de capacidades. Tu aplicación sigue siendo dueña de la
identidad, el aislamiento de tenant, el consentimiento, la aprobación, la política, la
auditoría y la gestión de credenciales. La seguridad de transporte no es autorización, y
un intercambio inicial de protocolo exitoso no concede permiso sobre todas las herramientas.

## Constrúyelo

## Laboratorio interactivo

```figure
25-identity-permission-path
```

Usa el explorador del camino de permisos para seguir la identidad desde la solicitud
autenticada a través del descubrimiento de capacidades, la selección del modelo, la
autorización en tiempo de ejecución, la aprobación, la llamada al servicio y la
auditoría. Cambiar alcances demuestra por qué el descubrimiento y la autorización son
controles separados.

## Laboratorio de práctica

Concede solo el alcance de descubrimiento, intenta ejecutar y luego añade una aprobación
acotada, y observa qué decisión cambia y qué límite sigue haciendo cumplir.

## Artefacto entregado

[`outputs/least-privilege-review.json`](../outputs/least-privilege-review.json)
es una revisión de capacidades rellenada que muestra herramientas visibles y un intento
de reembolso denegado con error estructurado.

## Verifícalo

Reproduce el comportamiento y ejecuta todas las pruebas de autorización:

```bash
cd certifications/claude/lessons/25-integration-protocols-identity-and-least-privilege/code
python3 main.py
python3 -m unittest discover tests -v
```

El quiz comprueba las reglas de protocolo, identidad, aprobación y reintento.

## Conexión con el proyecto final

Usa el informe como evidencia de identidad y mínimo privilegio del proyecto final de
Architect Professional.

El laboratorio hace visible el límite con Python de biblioteca estándar.

```bash
cd certifications/claude/lessons/25-integration-protocols-identity-and-least-privilege/code
python3 main.py
python3 -m unittest discover tests -v
```

### Paso 1: Selecciona una forma primaria

`select_protocol` requiere una necesidad de integración primaria. El descubrimiento
dinámico se mapea a MCP, la automatización local a CLI, la delegación remota autónoma a
agente-a-agente, y una llamada a servicio conocida a API directa. Los requisitos
ambiguos fallan para que un arquitecto tenga que aclarar el límite.

### Paso 2: Define contratos de principal y de herramienta

`Principal` lleva alcances y aprobaciones frescas. `ToolContract` declara los alcances
requeridos, el riesgo y si se requiere aprobación. La descripción explica el
comportamiento pero no lo autoriza.

### Paso 3: Filtra el descubrimiento

`discover_tools` elimina las capacidades que exceden los alcances del principal. Un
redactor de soporte nunca ve la eliminación de cuentas.

### Paso 4: Autoriza en la ejecución

`authorize` verifica los alcances y la aprobación actuales. `execute_tool` rechaza la
llamada con un error estructurado no reintenable cuando la verificación falla.

Este sistema didáctico no implementa identidad criptográfica, verificación de tokens ni
un motor de políticas. Eso pertenece a la infraestructura de producción. Sí preserva la
ubicación de la decisión.

## Úsalo

Para el sistema de soporte, crea paquetes de herramientas específicos por rol:

- triaje: leer el ticket asignado, clasificar, enrutar
- respondedor: leer el ticket y la política, escribir el borrador
- revisor de reembolsos: leer el caso y la recomendación, aprobar o rechazar
- ejecutor de reembolsos: ejecutar solo una acción específica aprobada
- administrador: mantenimiento de cuentas fuera del camino del agente de soporte

El modelo no debería recibir herramientas de administrador solo porque un servicio pueda
proporcionarlas. Una operación de alto riesgo debería usar una credencial de vida corta
ligada a la acción aprobada y producir un registro de auditoría inmutable.

Cuando elijas MCP frente a una API directa, escribe un ADR que compare:

- número y diversidad de hosts
- necesidad de descubrimiento dinámico
- presupuesto de latencia
- autenticación existente y madurez del SDK
- frontera de despliegue y propiedad
- comportamiento de streaming o de larga duración
- observabilidad y carga de soporte

La moda de los protocolos no es un requisito.

## Patrones de decisión para el examen

Si un rol nunca necesita una capacidad, elimínala de la configuración. El logging y la
confirmación son controles compensatorios, no mínimo privilegio.

Prefiere respuestas que:

- propaguen la identidad de usuario o servicio autenticada
- acoten herramientas y credenciales estrechamente
- vuelvan a autorizar en la ejecución
- usen aprobación fresca para acciones de alto impacto
- devuelvan errores categorizados y conscientes del reintento
- elijan un protocolo desde la frontera de integración
- descubran capacidades progresivamente cuando el catálogo sea grande

Rechaza respuestas que supongan que un prompt mejor, un modelo más grande o una conexión
MCP exitosa resuelven la autorización.

## Trampas comunes

### Una cuenta de servicio para cada usuario

El servicio que recibe la solicitud solo ve una autoridad amplia de aplicación. Los límites por
usuario se convierten en política de prompt en lugar de política exigible.

### Confirmación sin vinculación

El usuario aprueba un reembolso de 50 dólares y luego los argumentos cambian a 500. La
aprobación debe vincularse a la acción, los parámetros, la identidad y el tiempo.

### Descripciones de herramientas como controles

Las descripciones ayudan a la selección. Son texto no confiable desde la perspectiva de
seguridad y pueden portar ellas mismas inyección de prompt.

### Reintentar errores de autorización

Los reintentos no van a crear permiso. Marca el error como no reintenable y enrótalo al
proceso de aprobación o acceso adecuado.

## Ejercicios

1. Añade autorización a nivel de recurso para que un principal solo pueda leer los
   tickets asignados.
2. Crea un registro de aprobación firmado y de un solo uso, y rechaza argumentos
   modificados.
3. Define una interfaz de descubrimiento progresivo que oculte nombres de herramientas
   no autorizadas.
4. Compara MCP y API directa para tres servicios internos con un presupuesto de latencia
   de 200 ms.
5. Haz red-team de las descripciones y resultados de herramientas para inyección
   indirecta de prompt.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|-----------------|------------------------|
| Autenticación | Permiso para actuar | Evidencia de una identidad |
| Autorización | Un inicio de sesión | Una decisión sobre si esta identidad puede realizar esta acción |
| Alcance | Una regla de prompt | Un permiso acotado llevado por una credencial confiable o una decisión de política |
| Descubrimiento | Autorización | Encontrar una capacidad, separado del permiso para ejecutarla |
| Mínimo privilegio | Añadir confirmación | Eliminar capacidades innecesarias y minimizar toda frontera de autoridad restante |
| Aprobación | El usuario dijo que sí | Una autorización acotada en tiempo y ligada a la identidad, para parámetros exactos de acción |

## Lecturas adicionales

- [Especificación de MCP](https://modelcontextprotocol.io/specification/latest) para el comportamiento actual del protocolo
- [Especificación de autorización de MCP](https://modelcontextprotocol.io/specification/latest/basic/authorization) para los requisitos de autorización a nivel de protocolo
- [Documentación de uso de herramientas de Claude](https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview) para los contratos de herramientas actuales
- Fase 13, lección 05 para diseño de esquemas
- Fase 13, lección 18 para autenticación MCP en producción
- Fase 17, lección 25 para controles de secretos y auditoría