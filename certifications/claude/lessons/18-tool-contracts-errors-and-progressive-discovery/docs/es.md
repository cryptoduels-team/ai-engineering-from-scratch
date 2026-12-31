# Contratos de herramientas, errores y descubrimiento progresivo

> El modelo elige a partir de la interfaz que describes. Las herramientas ambiguas crean comportamiento ambiguo.

**Tipo:** Reference
**Idiomas:** Python
**Prerrequisitos:** [Cómo controlar la delegación en un bucle de herramientas](../../10-tool-use-and-agentic-loops/), [Cómo separar las capacidades del entorno anfitrión con MCP](../../11-mcp-server-design-and-integration/), Fase 13, lección 05
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Escribir nombres, descripciones y esquemas de herramientas con límites no superpuestos
- Diseñar errores estructurados de herramientas y MCP que guíen una recuperación segura
- Usar tool choice y una distribución estrecha de herramientas deliberadamente
- Acotar la configuración MCP y los secretos para uso de usuario y de proyecto
- Aplicar descubrimiento progresivo a catálogos grandes de herramientas sin perder autorización

## El problema

Un agente ve tres herramientas:

- `search`
- `find`
- `lookup`

Sus descripciones dicen todas "encontrar información". Una busca páginas web
públicas, otra consulta registros internos de clientes y otra recupera política
aprobada. Los esquemas aceptan una sola cadena. Los errores devuelven texto
arbitrario.

El modelo elige de forma inconsistente. Una tarea de investigación pública consulta
datos privados. Una pregunta de política busca en la web. Cuando una herramienta
devuelve "failed", el agente reintenta hasta que se agota su presupuesto.

El modelo no está confundido por el uso de herramientas. La interfaz borró las
distinciones que necesitaba para elegir con seguridad.

## El concepto

### Una descripción de herramienta es parte de la superficie de decisión

Un contrato de herramienta fuerte declara:

- una acción y un objeto
- cuándo usarlo
- cuándo no usarlo
- el límite de datos autoritativo
- la identidad o aprobación requerida
- el significado y las restricciones de los argumentos
- la forma del resultado y de los errores
- los efectos secundarios y la reversibilidad

Compara:

```json
{
  "name": "search",
  "description": "Search for information",
  "input_schema": {
    "type": "object",
    "properties": {"q": {"type": "string"}}
  }
}
```

con:

```json
{
  "name": "search_active_support_policy",
  "description": "Search approved active support-policy text for the caller's region. Use for policy questions. Do not use for customer-account facts or public web research. Returns versioned policy passages with source IDs.",
  "input_schema": {
    "type": "object",
    "properties": {
      "query": {"type": "string", "minLength": 3},
      "region": {"type": "string", "enum": ["uk", "eu", "us"]},
      "top_k": {"type": "integer", "minimum": 1, "maximum": 8}
    },
    "required": ["query", "region", "top_k"],
    "additionalProperties": false
  }
}
```

La segunda interfaz suministra el límite de selección y una promesa de resultado.
El servicio aún debe validar identidad y región en la ejecución.

### Evita herramientas superpuestas

Dos herramientas se superponen cuando el modelo no puede deducir cuál posee una
solicitud. Repara la interfaz:

- combinando acciones idénticas detrás de una sola herramienta
- partiendo por un límite de objeto o autoridad visible
- nombrando la fuente o el efecto secundario
- añadiendo criterios de uso positivos y negativos
- proporcionando ejemplos de entrada donde las API actuales los soporten
- probando la selección en pares confusos

No añadas reglas de prompt para compensar un catálogo incoherente.

### Haz que los esquemas lleven invariantes

Usa tipos, enums, campos requeridos, límites, patrones y objetos cerrados. Una
cadena llamada `options` empuja la validación al lenguaje natural. Los campos
tipados hacen que los estados inválidos sean más difíciles de expresar.

La validez del esquema no es validez semántica. El servicio aún debe comprobar que
la cuenta existe, que el monto encaja en la política, que el usuario tiene
autoridad y que los recursos referenciados pertenecen al tenant.

### Devuelve errores como datos

```mermaid
flowchart LR
    C["Llamada a herramienta"] --> V{"Validar"}
    V -->|"entrada incorrecta"| E1["Validación\ncorregir antes de reintentar"]
    V -->|"faltan permisos"| E2["Autorización\nrequiere acceso o aprobación"]
    V -->|"conflicto"| E3["Conflicto\nactualizar y conciliar"]
    V -->|"dependencia"| E4["Dependencia\nreintentar según la política"]
    V -->|"válido"| X["Ejecutar"]
    X --> R["Resultado satisfactorio estructurado"]
```

Un contrato de error debería incluir:

- categoría
- flag de reintento
- mensaje seguro
- errores de campo cuando aplique
- resultado parcial y procedencia
- sugerencia de siguiente acción segura
- referencia de trace o incidente

No expongas stack traces, secretos, credenciales crudas ni rutas internas. No
marques cada error como reintentable.

Para herramientas MCP, usa la señal de error estructurada del protocolo y un cuerpo
de contenido que el cliente pueda interpretar. El éxito de transporte y el éxito de
la herramienta son distintos. Verifica la especificación actual para los campos
exactos.

### Usa tool choice deliberadamente

Los controles de tool choice pueden exigir una herramienta, permitir selección
automática, seleccionar una herramienta específica o prevenir el uso de
herramientas según la superficie de API actual.

Usa salida de herramienta estructurada forzada cuando la aplicación requiera un
resultado tipado. Permite elección automática cuando decidir si o qué herramienta
es trabajo del modelo. No fuerces una acción del mundo real solo para obtener JSON.
Separa extracción de ejecución.

Si se permite uso de herramientas en paralelo, asegúrate de que las llamadas sean
independientes y de que el entorno de ejecución pueda asociar cada resultado con el identificador
de llamada correcto.

### Distribuye menos herramientas

La lista de herramientas consume contexto y crea elecciones. Da a cada rol el
catálogo mínimo que necesita.

- Agente de investigación: herramientas de lectura web y de fuentes de solo lectura.
- Agente de política: recursos de política activa y búsqueda.
- Recomendador de reembolsos: leer el caso y calcular la recomendación.
- Ejecutor aprobado: una herramienta de escritura acotada con aprobación fresca.

No des a un solo agente los cuatro catálogos por conveniencia.

### Descubre catálogos grandes progresivamente

Empieza con herramientas comunes más un mecanismo de búsqueda de capacidades. Carga
definiciones especializadas solo después de que la tarea establezca la necesidad.

El descubrimiento progresivo puede mejorar:

- el uso de contexto
- la selección de herramientas
- la estabilidad de la caché de prompts
- la superficie de revisión de seguridad

El descubrimiento debe aplicar identidad y alcance. No debe filtrar nombres ni
descripciones de capacidades restringidas.

### Acota la configuración MCP

La configuración de proyecto está versionada para el equipo. La configuración de
usuario se aplica entre proyectos en una cuenta o máquina. Mantén las declaraciones
compartidas de servidores y los valores por defecto seguros en el alcance de
proyecto. Mantén rutas personales, elecciones locales y credenciales específicas de
usuario fuera de los archivos commiteados.

Usa referencias a variables de entorno para los secretos. Nunca commitees valores.
Revisa comando, argumentos, entorno, transporte, origen y superficie de
herramientas del servidor.

Los servidores MCP pueden exponer herramientas, recursos y prompts. Elige la
primitiva según la dirección de control:

- tool: el modelo solicita una acción
- resource: el host o el modelo lee datos contextuales
- prompt: el usuario o el host invoca una plantilla reutilizable

No envuelvas cada documento estático en una herramienta de acción.

### Elige las herramientas integradas de Claude Code según la intención

Límites duraderos:

- Read para contenido de archivo conocido
- Glob para descubrimiento de rutas
- Grep para búsqueda de texto y símbolos
- Edit para cambios acotados en archivos existentes
- Write para crear o reemplazar un archivo completo
- Bash para comandos, tests y operaciones sin una herramienta especializada más segura

Restringe Bash y las herramientas de escritura por tarea. Usa la interfaz más
específica que exprese la operación pretendida y produzca evidencia inspeccionable.

## Constrúyelo

## Laboratorio interactivo

```figure
18-tool-discovery-contract
```

Usa la figura de contrato de descubrimiento para comparar herramientas
superpuestas, herramientas cargadas progresivamente y autorización de ejecución.
Cambia las categorías de error para ver cuándo reintento, entrada cambiada,
aprobación o escalado son la única continuación segura.

## Laboratorio práctico

Introduce una descripción superpuesta y un error de autorización reintentable,
observa ambos fallos y repara la interfaz y el contrato de recuperación.

## Artefacto entregado

El [`outputs/tool-catalog-review.md`](../outputs/tool-catalog-review.md)
relleno contiene límites distintos de política, cuenta y búsqueda pública, más una
matriz de fallos.

## Verifícalo

Ejecuta la revisión determinista de contrato:

```bash
cd certifications/claude/lessons/18-tool-contracts-errors-and-progressive-discovery
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

El quiz prueba las mismas reglas de selección.

## Conexión con el capstone

Lleva el artefacto al capstone de Architect Foundations como el índice de contratos
de herramientas y MCP.

Audita un catálogo de herramientas con esta lista de comprobación.

| Pregunta | Evidencia |
|----------|-----------|
| ¿Cada nombre identifica una acción y un objeto? | Test de selección |
| ¿Los casos de uso positivos y negativos están distinguidos? | Eval de pares confusos |
| ¿El esquema rechaza formas inválidas? | Tests del validador |
| ¿El servicio aplica reglas semánticas y de auth? | Tests de integración |
| ¿Los errores están categorizados y consciente del reintento? | Fixtures de fallo |
| ¿Cada efecto secundario está nombrado y acotado? | Modelo de amenaza |
| ¿Las herramientas son mínimas para cada rol? | Matriz de capacidades |
| ¿Los catálogos grandes pueden cargarse progresivamente? | Medición de contexto y caché |
| ¿Las configs de proyecto y usuario están separadas? | Revisión de configuración |
| ¿Los secretos están referenciados, nunca almacenados? | Escaneo de repositorio |

Crea al menos doce casos de selección, incluyendo consultas que podrían
razonablemente coincidir con dos herramientas. El eval pasa solo cuando el modelo
selecciona la herramienta correcta o correctamente elige ninguna herramienta.

Inyecta fallos de validación, autorización, conflicto, rate limit, timeout y
resultado parcial. Afirma que el entorno de ejecución cambia su comportamiento según la
categoría.

## Úsalo

Para extracción estructurada, define una herramienta sin efectos secundarios cuyo
esquema represente el registro deseado. Fuerza esa herramienta cuando se requiera
un registro estructurado. Luego valida restricciones semánticas y procedencia. No
reutilices una herramienta de escritura de producción como esquema de salida.

Para un catálogo empresarial grande, usa un registro para encontrar capacidades por
tarea y alcance. Carga solo las definiciones seleccionadas. Monitoriza tamaño de
catálogo, precisión de descubrimiento, selección de herramientas, aciertos de caché e
intentos de descubrimiento no autorizado.

## Patrones de decisión para el examen

Los problemas de herramientas suelen ser problemas de interfaz. Repara descripciones,
límites, esquemas, distribución y contratos de error antes de añadir complejidad al
prompt.

Preferir respuestas que:

- den a las herramientas nombres distintos y guía de no-uso
- devuelvan resultados estructurados estilo `isError` con semántica de reintento
- usen tool choice para exigir salida tipada donde corresponda
- separen la configuración de proyecto de los secretos de usuario
- usen resources para datos contextuales y tools para acciones
- apliquen descubrimiento progresivo a catálogos grandes

## Trampas comunes

### Descripción de herramienta como autorización

"Admins only" es texto. El servicio necesita alcance autenticado y política.

### Texto de error como política de recuperación

El modelo adivina si "failed" significa reintentar, cambiar la entrada, escalar o
detenerse. Devuelve categoría y estado de reintento explícitos.

### Una herramienta para cada operación

Esquemas enormes y comportamiento condicional se vuelven difíciles de seleccionar,
validar y autorizar. Parte a lo largo de límites con significado.

### Secretos en configuración compartida

Los archivos de proyecto están diseñados para colaboración. Referencia nombres de
entorno y aprovisiona valores fuera del control de versiones.

## Ejercicios

1. Reescribe cinco definiciones de herramientas ambiguas con límites distintos.
2. Construye una evaluación de pares confusos para búsqueda interna, pública y de
   política.
3. Diseña resultados parciales estructurados para un timeout de búsqueda multi-fuente.
4. Parte un servidor MCP monolítico en herramientas, resources y prompts.
5. Crea ejemplos de configuración de proyecto y usuario sin valores de secretos.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|---------|----------------------|------------------------------|
| Tool contract | Nombre de función | Guía de selección, esquema, resultado, error, autoridad y límite de efectos secundarios |
| Negative-use guidance | Texto extra de prompt | Situaciones explícitas donde otra interfaz posee la solicitud |
| Tool choice | Permiso de herramienta | Control a nivel de solicitud sobre si Claude debe llamar o cuál herramienta |
| Progressive discovery | Autorización dinámica | Cargar capacidades relevantes bajo demanda tras un descubrimiento acotado |
| MCP resource | Una herramienta de lectura | Datos contextuales identificados y leídos a través de la primitiva resource |
| Project scope | Config global | Configuración versionada destinada a un repositorio o equipo |

## Lectura adicional

- [Documentación de uso de herramientas de Claude](https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview)
- [Especificación de MCP](https://modelcontextprotocol.io/specification/latest)
- [Documentación de MCP de Claude Code](https://code.claude.com/docs/en/mcp)
- Fase 13, lección 05 para diseño de esquemas de herramientas
- Fase 13, lección 15 para amenazas de tool poisoning