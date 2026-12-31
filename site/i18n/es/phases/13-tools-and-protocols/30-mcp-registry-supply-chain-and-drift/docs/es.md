# Cadena de suministro del MCP Registry: admisión, desviación y reversión

> Una entrada de un registro te dice qué declaró un publicador. La admisión en producción demuestra qué obtuviste, qué observaste, qué aprobaste y qué puedes restaurar de forma segura.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 13 · 17 (gateways y registros), Fase 13 · 18 (autenticación de producción)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Separar la publicación en el Registry, la procedencia del paquete, el descubrimiento en tiempo de ejecución y la aprobación local.
- Verificar el espacio de nombres de un servidor MCP sin confiar en el nombre contenido en su propio registro.
- Fijar evidencia inmutable de publicación, de fuente de ejecución, de procedencia y del descriptor en vivo.
- Detectar cambios de estado del registro y desviaciones en tiempo de ejecución después de la admisión.
- Revertir el enrutamiento a una versión admitida previamente sin reescribir el historial.
- Mantener un libro mayor de admisión que permita detectar manipulaciones y explique cada decisión.

## El problema

Encuentras `com.example/inventory` en un registro. Su descripción parece correcta. Su paquete existe. El servidor responde con `server/discover`.

Eso no es un solo hecho. Es una cadena de hechos provenientes de autoridades distintas:

1. Un publicador autenticado para un espacio de nombres envió un registro.
2. Un registro de paquetes sirvió un artefacto con una identidad y un digest específicos.
3. Un endpoint en ejecución informó una versión de protocolo, capacidades, herramientas e información de diagnóstico del servidor.
4. Tu organización decidió que esta combinación exacta estaba permitida.

Reducir esos hechos a la idea de «está en el registro, así que confía» crea un punto ciego en la cadena de suministro. Una publicación válida puede aun así quedar descontinuada. Una etiqueta de paquete puede apuntar a un artefacto inesperado si no fijas su digest. Un servidor puede añadir una herramienta destructiva después de la revisión. Una reversión puede elegir en silencio una versión que nunca fue admitida.

La solución es un controlador de admisión con evidencia en cada frontera.

## El Registry es un índice, no tu sistema de aprobación

El MCP Registry oficial almacena los metadatos de los servidores. Su registro `server.json` designa una versión de servidor y declara uno o más paquetes o endpoints remotos. Las reglas de publicación añaden la autenticación del espacio de nombres, las verificaciones de propiedad del paquete, las reglas sobre registros restringidos y una ubicación muy restringida para los metadatos del publicador.

Esos controles responden preguntas de publicación. Tu política de producción sigue respondiendo preguntas de despliegue:

| Frontera | Pregunta | Propietario de la evidencia |
|---|---|---|
| Espacio de nombres | ¿Se le permitió al publicador usar este nombre? | Autenticación del Registry más tu entrada de espacio de nombres verificada |
| Registro | ¿Qué declaró el publicador para esta versión? | Digest inmutable de `server.json` |
| Fuente de ejecución | ¿Qué paquete o endpoint remoto se ejecutará? | Campos de fuente declarados, resultado de propiedad verificado, transporte y digest de confianza |
| Tiempo de ejecución | ¿Qué expone el endpoint ahora? | `server/discover` y descriptores de herramientas |
| Admisión | ¿Tu política aprobó este conjunto exacto? | Pin local y entrada del libro mayor |
| Operaciones | ¿Sigue siendo seguro y qué puede reemplazarlo? | Verificaciones de desviación, sincronización de estado, salud y ruta de reversión |

La versión del esquema del Registry y la versión del protocolo MCP son independientes. Un registro puede usar el esquema de servidor publicado `2025-12-11` mientras el servidor en vivo admite MCP `2026-07-28`. Nunca infieras una de la otra.

```figure
mcp-registry-admission
```

## Siete controles en una decisión de admisión

### 1. Verificación del espacio de nombres

Los nombres del Registry oficial usan espacios de nombres autenticados. Un dominio verificado puede mapear a un prefijo de dominio invertido. Por ejemplo, el control de `example.com` puede establecer `com.example/*`.

No aceptes una verificación de prefijo de cadena:

```python
server_name.startswith("com.example")
```

Eso también acepta `com.exampleevil/tool`. Divide el nombre en `/`, exige un slug no vacío y compara el segmento del espacio de nombres de manera exacta. Más importante todavía: pasa el espacio de nombres verificado a la admisión a partir del resultado de autenticación. No derives confianza a partir del registro no confiable.

Los espacios de nombres respaldados por GitHub y los respaldados por dominios usan rutas de autenticación distintas. Normaliza cualquiera de las dos rutas en una única entrada de admisión: la cadena exacta del espacio de nombres verificado.

### 2. Unión de procedencia

Para un registro de paquete, la declaración y el artefacto obtenido deben unirse por campos explícitos:

- tipo de registro de paquetes
- identificador del paquete
- versión del paquete
- resultado de propiedad verificado
- digest del artefacto descargado

También valida el transporte de paquete declarado. Un registro con solo un endpoint remoto es válido y no debe rechazarse por carecer de un paquete. Para una fuente remota, une la URL declarada y el tipo de transporte con una propiedad del endpoint verificada de forma independiente y con un digest de la conexión de confianza o de la evidencia de despliegue.

El código de la lección admite ambos tipos de fuente y calcula el hash de la fuente seleccionada junto con la fuente del Registry, el nombre del servidor, la versión del Registry, el digest del registro y el digest de la evidencia. El digest de procedencia resultante es un puntero compacto al conjunto completo de evidencia. No sustituye conservar la evidencia.

Nunca aceptes un digest suministrado únicamente por el artefacto que intentas verificar. Calcúlalo en una frontera de obtención de confianza, o recíbelo de un servicio de paquetes cuyo resultado de verificación valides.

### 3. Fija la decisión, no solo la versión

Las versiones del Registry son identificadores únicos de publicación. Los metadatos publicados son inmutables. Un registro cambiado requiere una versión nueva. El versionado semántico es recomendable, pero el Registry no lo exige ni acepta rangos de versiones.

Esto significa que `^1.4` no es un pin de admisión. Tampoco lo es «latest». Un pin útil contiene:

```json
{
  "server": "com.example/inventory",
  "version": "1.0.0",
  "recordDigest": "...",
  "source": {"kind": "package", "registryType": "pypi"},
  "sourceDigest": "...",
  "toolsetDigest": "...",
  "provenanceDigest": "...",
  "registryStatus": "active"
}
```

Fijar varias capas te permite identificar qué frontera cambió. Un cambio del digest del registro bajo la misma versión del Registry es un fallo de integridad del Registry. Un cambio del digest de la fuente bajo la misma coordenada de paquete o el mismo despliegue remoto es un fallo de integridad de la fuente de ejecución. Un cambio del digest del conjunto de herramientas es desviación en tiempo de ejecución.

### 4. Detección de desviación en vivo

La admisión debe observar el servidor que realmente recibirá el tráfico. Llama a `server/discover`, enumera u obtén por otro medio los descriptores de herramientas expuestos a través de tu ruta de confianza, y verifica:

- `2026-07-28` está en `supportedVersions`
- todas las capacidades requeridas localmente están presentes
- cada descriptor de herramienta tiene la identidad y la superficie de esquema requeridas
- el digest normalizado del descriptor coincide con el pin admitido en verificaciones posteriores

El valor opcional `_meta["io.modelcontextprotocol/serverInfo"]` del resultado es un contexto autodeclarado de visualización, log y depuración. Regístralo como evidencia de diagnóstico, pero nunca lo uses para establecer el espacio de nombres, la propiedad del paquete, la propiedad del endpoint, la admisión u otra decisión de seguridad. Un alias directo `serverInfo` fuera de `_meta` no es el campo del contrato y no debe promoverse a evidencia de diagnóstico.

Normaliza solo los campos cuyo orden no tiene significado. El ejemplo ordena la lista de herramientas por nombre estable antes de calcular el hash, de modo que un cambio inofensivo en el orden de la lista no cause desviación. No descarta campos del descriptor. Una herramienta nueva, un esquema modificado, una descripción cambiada o anotaciones nuevas alteran el pin.

El ejemplo trata los descriptores malformados y cualquier cambio del digest del descriptor como desviación, pone el pin en cuarentena, elimina su ruta activa y bloquea esa versión como objetivo de reversión. Una política de producción puede permitir un cambio editorial solo mediante una nueva revisión, porque las descripciones influyen en la selección de herramientas del modelo. Los metadatos «cosméticos» pueden alterar el comportamiento del agente.

### 5. El estado del Registry es un estado en vivo

La API del Registry adjunta un objeto `_meta` a nivel de respuesta junto a cada registro de servidor. Los campos gestionados por el Registry viven bajo `_meta["io.modelcontextprotocol.registry/official"]`. Pasa el objeto `_meta` de la respuesta a la admisión y lee `_meta["io.modelcontextprotocol.registry/official"].status`. Un valor directo `_meta.status` no es la forma oficial en el protocolo. No confundas los metadatos de la respuesta con el propio `_meta` del registro de publicación. El estado puede ser:

- `active`: devuelto por defecto y elegible para la admisión local
- `deprecated`: aún descubrible con una advertencia, pero ya no es una elección automática segura
- `deleted`: oculto por defecto, mientras su registro histórico permanece disponible a través de las vistas eliminadas o incrementales

Sincroniza el estado después de la admisión. Si una versión activa queda descontinuada o se elimina, pon su pin en cuarentena y deja de enrutarle trabajo nuevo. Conserva la evidencia. La eliminación del listado por defecto no es permiso para borrar tu pista de auditoría.

Los metadatos personalizados proporcionados por el publicador pertenecen solo bajo `_meta.io.modelcontextprotocol.registry/publisher-provided` en un registro de publicación. Los metadatos de respuesta gestionados por el Registry son independientes. No permitas que un publicador establezca su propio estado oficial.

### 6. La reversión significa restaurar la ruta

Una publicación inmutable no se edita durante la reversión. La reversión selecciona un pin admitido previamente y actualmente elegible, y cambia la ruta activa.

Un objetivo seguro debe:

1. Tener un registro de admisión completo.
2. Seguir teniendo un estado de Registry activo según tu política.
3. No estar en cuarentena por evidencia de tiempo de ejecución o de seguridad.
4. Seguir resolviendo al paquete fijado y al conjunto de descriptores en vivo.
5. Superar las verificaciones de salud actuales.

El ejemplo se centra en las tres primeras condiciones. Un reconciliador real debería volver a obtener el paquete y volver a comprobar el endpoint en vivo antes de la activación.

### 7. Añadir entradas a un libro mayor de admisión

Una base de datos de admisión dice qué está activo. Un libro mayor explica por qué.

Cada entrada del ejemplo contiene una secuencia, un tiempo, un evento, un servidor, una versión, un resultado, las razones, la evidencia, el hash de la entrada anterior y su propio hash. Cambiar un resultado anterior rompe la verificación de esa entrada y de todos los enlaces posteriores.

Esto hace evidente la manipulación, pero no lo vuelve a prueba de manipulaciones por arte de magia. Ancla las cabeceras del libro mayor de forma periódica en un dominio de confianza separado, como metadatos de lanzamiento firmados o almacenamiento de escritura única. Restringe quién puede añadir entradas. Mantén los tokens de autorización, las credenciales de paquetes, los argumentos de herramientas y los datos privados de endpoints fuera de la evidencia.

## Constrúyelo

El controlador ejecutable está en `code/main.py`. Usa únicamente la biblioteca estándar de Python.

Comienza con la demostración finita:

```bash
cd phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift
python3 code/main.py
npx tsx code/main.ts
```

La demostración realiza cinco operaciones:

1. Admite `1.0.0` con espacio de nombres, procedencia de paquete, protocolo, capacidades y herramientas coincidentes.
2. Admite `1.1.0` y lo vuelve activo.
3. Observa una herramienta de eliminación inesperada en tiempo de ejecución.
4. Observa que el estado del Registry para `1.1.0` cambia a `deprecated`.
5. Restaura el enrutamiento al pin de `1.0.0`, que sigue admitido.

Forma esperada:

```json
{
  "admitted": [true, true],
  "driftAllowed": false,
  "rollbackAllowed": true,
  "activeVersion": "1.0.0",
  "ledgerValid": true
}
```

Lee la implementación en este orden:

1. `namespace_for_domain()` y `namespace_matches()` establecen la autoridad de denominación exacta.
2. `digest()` y `normalized_tools()` producen evidencia determinista.
3. `RegistryAdmissionController.admit()` une publicación, procedencia, tiempo de ejecución y política.
4. `check_live()` compara una nueva observación con el pin.
5. `observe_registry_status()` pone en cuarentena las versiones cuyo estado del Registry cambia.
6. `rollback()` activa solo un objetivo elegible admitido previamente.
7. `AdmissionLedger.verify()` detecta cambios en el historial registrado.

## Úsalo

Coloca el controlador entre el descubrimiento y el enrutamiento:

```text
Registry sync -> artifact verifier -> live discovery -> admission controller -> route table
                                               |                 |
                                               v                 v
                                          evidence store    admission ledger
```

Usa identidades separadas para estos trabajos. Un trabajador de sincronización del Registry necesita acceso de lectura a los metadatos. Un verificador de artefactos necesita acceso de obtención de paquetes. Un reconciliador de rutas necesita permiso para activar un pin aprobado. Ninguno necesita todas las credenciales.

Haz explícito el estado del despliegue. «Aprobado» significa que la evidencia pasó la política. «Activo» significa que la ruta lo selecciona actualmente. «En cuarentena» significa que no puede recibir trabajo nuevo. «Sustituido» significa que otra versión admitida está activa. No codifiques los cuatro significados en un solo booleano.

Ejecuta la admisión antes de exponer un servidor en `tools/list`. De lo contrario, un cliente puede descubrir una herramienta durante el intervalo entre la publicación y la evaluación de la política.

## Laboratorio interactivo

Observarás cómo falla una frontera a la vez.

### Laboratorio A: colisión de espacio de nombres

Abre una shell de Python desde el directorio del código:

```bash
cd phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/code
python3 -q
```

Luego ejecuta:

```python
from main import namespace_matches
namespace_matches("com.example/inventory", "com.example")
namespace_matches("com.exampleevil/inventory", "com.example")
```

El primer resultado es `True`; el segundo, `False`. Reemplaza la comparación exacta por `startswith` localmente y observa por qué el segundo nombre cruza la frontera. Restaura la comparación exacta antes de continuar.

### Laboratorio B: desviación del descriptor

```python
from main import *
times = iter(f"2026-08-21T12:00:{n:02d}+00:00" for n in range(10))
c = RegistryAdmissionController(clock=lambda: next(times))
meta = {OFFICIAL_META_KEY: {"status": "active"}}
c.admit(sample_record("1.0.0"), meta, "com.example", evidence_for("1.0.0"), sample_live("1.0.0"))
c.check_live("com.example/inventory", "1.0.0", sample_live("1.0.0", True))
```

Inspecciona las razones y el estado de la ruta. El paquete y el registro del Registry no cambiaron. La superficie de herramientas en tiempo de ejecución sí, por lo que el controlador puso el pin en cuarentena y lo desactivó. Por eso el control de la cadena de suministro debe continuar después de la instalación.

### Laboratorio C: estado y reversión

Admite `1.1.0`, márcalo como descontinuado y prueba ambos objetivos de reversión:

```python
c.admit(sample_record("1.1.0"), meta, "com.example", evidence_for("1.1.0"), sample_live("1.1.0"))
c.observe_registry_status("com.example/inventory", "1.1.0", "deprecated")
c.rollback("com.example/inventory", "1.1.0", "unsafe retry")
c.rollback("com.example/inventory", "1.0.0", "restore known release")
c.ledger.verify()
```

El objetivo en cuarentena se rechaza. El pin activo anterior se acepta. El libro mayor sigue siendo válido.

## Laboratorio de práctica

Amplía el controlador con una compuerta de aprobación de dos personas.

Requisitos:

- Guarda las aprobaciones como referencias de evidencia firmadas, no como nombres mutables en el pin.
- Exige dos identidades de revisor distintas para un conjunto de herramientas que contenga una herramienta con `destructiveHint: true`.
- Rechaza identidades de revisor duplicadas.
- Conserva el intento de admisión original en el libro mayor cuando la aprobación esté incompleta.
- Añade pruebas para cero, una, duplicada y dos aprobaciones distintas.
- No registres en el log firmas, credenciales ni argumentos privados completos de herramientas.

El éxito significa que una herramienta destructiva no puede activarse hasta que ambas identidades hayan aprobado los digests exactos del registro, del paquete y del conjunto de herramientas.

## Artefacto entregado

Esta lección incluye `outputs/skill-mcp-registry-admission.md`. Úsalo como un runbook plano y reutilizable al revisar una nueva versión del Registry o al investigar una desviación. Define las entradas, las reglas de rechazo, el paquete de evidencia, la reconciliación de estado y la prueba de reversión sin depender de los nombres de clase del ejemplo.

## Verifícalo

Ejecuta la demostración y la suite determinista:

```bash
cd phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

La verificación debe demostrar:

- las fronteras exactas de espacio de nombres rechazan prefijos similares
- solo el estado del Registry dentro del espacio de nombres oficial puede hacer que una versión sea elegible
- la evidencia de paquete y remota no verificada o no coincidente se rechaza
- los metadatos del publicador no pueden suplantar los metadatos gestionados por el Registry
- el orden de las herramientas se normaliza sin ocultar cambios en los descriptores
- las estructuras de paquete y de herramienta malformadas se rechazan de forma segura
- `serverInfo` permanece como dato de diagnóstico y nunca aporta autoridad de admisión
- la desviación del descriptor pone en cuarentena, desactiva y bloquea la reversión al pin
- los cambios de estado ponen en cuarentena los pins activos
- la reversión no puede seleccionar una versión en cuarentena o desconocida
- la manipulación del libro mayor se detecta

## Modos de fallo en producción

| Fallo | Por qué ocurre | Respuesta requerida |
|---|---|---|
| El nombre parece válido pero el espacio de nombres nunca fue autenticado | La política confió en el texto del registro | Rechazar hasta que un verificador de espacio de nombres de confianza proporcione el prefijo exacto |
| La misma coordenada de paquete devuelve bytes nuevos | Origen ascendente mutable o distribución comprometida | Detener la activación, conservar ambos digests, investigar la frontera de obtención |
| «Latest» cambia sin revisión | Una selección flotante escapó del pin | Resolver solo versiones y digests admitidos exactos |
| Aparece una herramienta nueva después de la aprobación | Desviación en tiempo de ejecución o un despliegue distinto | Poner la ruta en cuarentena y capturar una observación fresca del descriptor |
| Una versión descontinuada sigue activa | La sincronización de estado falta o está retrasada | Reconciliar el estado de forma programada y antes de la activación |
| Un registro eliminado desaparece de la sincronización por defecto | El cliente solicitó solo registros activos | Usar reconciliación incremental o consciente de eliminaciones y conservar el historial local |
| El objetivo de reversión nunca fue admitido | El control de rutas y el estado de aprobación están desconectados | Rechazar la reversión y ejecutar una nueva admisión para el objetivo |
| El libro mayor se verifica localmente después de que un atacante reescribe todas las entradas | La cadena de hashes no tiene ancla externa | Publicar cabeceras firmadas del libro mayor en un dominio de confianza separado |
| La evidencia contiene tokens bearer o argumentos de herramientas | El registro de logs copió solicitudes completas | Suprimir los datos sensibles en el momento de la recolección y almacenar solo la prueba mínima |

## Regla operativa

La publicación responde a «¿puede esta identidad publicar este nombre?». La admisión responde a «¿ejecutaremos este artefacto exacto y expondremos este comportamiento exacto?». Mantén esas decisiones separadas, fija cada unión y haz que la reversión elija por evidencia y no por memoria.

## Lecturas adicionales

- [Requisitos de server.json del Registry oficial](https://github.com/modelcontextprotocol/registry/blob/main/docs/reference/server-json/official-registry-requirements.md)
- [Contrato OpenAPI del Registry oficial](https://registry.modelcontextprotocol.io/openapi.yaml)
- [Descubrimiento de servidores MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)