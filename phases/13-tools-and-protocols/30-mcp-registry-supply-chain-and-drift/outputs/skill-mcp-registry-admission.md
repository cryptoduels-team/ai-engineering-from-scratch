---
name: mcp-registry-admission
description: Admite, fija, supervisa, pone en cuarentena y revierte un lanzamiento de MCP Registry con evidencia de cadena de suministro.
version: 1.0.0
phase: 13
lesson: 30
tags: [mcp, registry, provenance, admission, drift, rollback]
---

Dada una respuesta de MCP Registry, una identidad de publicador verificada, evidencia de artefacto, una observación de servidor en vivo y una política local, produce una decisión de admisión y un paquete de evidencias.

## Entradas requeridas

- Fuente de Registry, registro del servidor, metadata administrada por Registry y momento de recuperación.
- Espacio de nombres verificado y el método de autenticación que lo estableció.
- Registro de paquetes, identificador, versión exacta, resultado de propiedad y resumen de artefacto calculado.
- Resultado en vivo de `server/discover`, versiones de protocolo, capacidades, información de servidor de diagnóstico y descriptores completos de herramientas.
- Capacidades requeridas, propiedades prohibidas de herramientas, revisores, retención de evidencias y política de reversión.
- Pines admitidos con anterioridad, rutas actuales, cuarentenas y observaciones de salud recientes.

## Procedimiento

1. Valida la forma del registro de Registry. Exige un nombre, versión y descripción no vacíos y al menos un paquete o remoto. Trata la versión del esquema de Registry y la versión del protocolo MCP en vivo como valores independientes.
2. Lee el estado administrado por Registry desde `_meta["io.modelcontextprotocol.registry/official"].status` a nivel de respuesta, no desde `_meta.status` directo ni desde el registro de publicación. Rechaza la admisión automática salvo que el estado sea `active`.
3. Compara el espacio de nombres del nombre exactamente con el espacio de nombres establecido por la autenticación confiable. Rechaza imitaciones por prefijo y slugs vacíos.
4. Une una fuente de ejecución declarada con evidencia verificada. Para un paquete, coincide en tipo de registro, identificador, versión exacta y transporte. Para un registro solo remoto, coincide la URL y el transporte con evidencia de extremo verificada de forma independiente. Exige un resumen de evidencia SHA-256 confiable para cualquiera de las dos fuentes.
5. Calcula el hash del registro canónico de Registry. Calcula el hash de un objeto de procedencia que une la fuente de Registry, el nombre del servidor, la versión de Registry, el resumen del registro, la fuente seleccionada y el resumen de evidencia de la fuente.
6. Observa el extremo en vivo. Exige una versión de protocolo aceptada, las capacidades requeridas y descriptores completos de herramientas. Conserva el resultado `_meta["io.modelcontextprotocol/serverInfo"]` solo para visualización, registros y depuración. Nunca uses el `serverInfo` autoinformado, incluido un alias de solo directo, como autoridad de admisión o de seguridad.
7. Normaliza solo las colecciones semánticamente no ordenadas. Hashea la superficie completa de descriptores normalizada para que un cambio de nombre, descripción, esquema, anotación o conjunto de herramientas cree deriva.
8. Aplica la política local de autorización, datos, red y revisión. La publicación en Registry es evidencia, no aprobación local.
9. Al aprobar, almacena un pin inmutable que contenga el registro, la fuente de ejecución, la procedencia y los resúmenes del conjunto de herramientas. Mantén el estado de aprobación separado del estado de enrutamiento activo.
10. Agrega la decisión, los motivos, las referencias de evidencia, el hash de la entrada anterior y el hash de la entrada actual al libro mayor de admisión. Redacta credenciales y argumentos sensibles antes de almacenar la evidencia.
11. Reconcilia el estado de Registry y los descriptores en vivo de forma programada y antes de la activación. Pone en cuarentena y desactiva un pin cuando el estado pasa a deprecado o eliminado, cuando su evidencia de fuente cambia o cuando su comportamiento en vivo difiere. Un pin en cuarentena nunca es destino de reversión.
12. Revierte solo a un pin admitido con anterioridad, elegible en ese momento, sano y sin cuarentena. Registra la restauración de la ruta como un evento nuevo. Nunca reescribas una publicación o una decisión de admisión anteriores.

## Rechazos duros

- Confianza derivada solo de un nombre visible familiar o de la presencia en Registry.
- Comprobaciones de espacio de nombres con `startswith` o un espacio de nombres reclamado solo por el registro enviado.
- `latest`, rangos de versión o coordenadas de paquete sin un resumen de artefacto.
- Campos de publicador que imitan el estado o la verificación administrados por Registry.
- Evidencia de protocolo, capacidad o descriptor faltante o malformada.
- Tratar el `serverInfo` autoinformado como autoridad de espacio de nombres, procedencia, extremo o admisión.
- Actualizaciones silenciosas de pines de descriptores tras la deriva.
- Activación de versiones deprecadas, eliminadas, desconocidas o en cuarentena.
- Reversión a un destino sin evidencia completa de admisión.
- Evidencia del libro mayor con tokens de acceso, cookies, credenciales de paquete o argumentos de herramienta innecesarios.

## Produce

Devuelve estas secciones:

1. Decisión: `approve`, `reject` o `quarantine`, con códigos de motivo estables.
2. Prueba de espacio de nombres: espacio de nombres verificado, fuente de autenticación y comparación exacta del nombre.
3. Pin de publicación: fuente de Registry, nombre del servidor, versión exacta, estado, versión de esquema y resumen del registro.
4. Pin de fuente: coordenada y transporte del paquete, o URL remota y transporte, referencia del resultado de propiedad y resumen de evidencia de la fuente.
5. Pin de runtime: versión de protocolo aceptada, capacidades requeridas, resumen del conjunto de herramientas y `serverInfo` de diagnóstico opcional.
6. Unión de procedencia: los campos canónicos y el resumen de procedencia resultante.
7. Resultados de política: cada control aprobado, fallido y no aplicable.
8. Evento de libro mayor: secuencia, momento, evento, resultado, códigos de motivo, referencias de evidencia, hash anterior y hash de la entrada.
9. Plan de reconciliación: próximas comprobaciones de estado, artefacto, descubrimiento, descriptor y salud.
10. Plan de reversión: pin anterior elegible, pasos de validación, cambio de ruta, ventana de salud y evidencia a retener.

Termina con el único dato faltante que más cambiaría la decisión. Si no falta ningún dato requerido, declara la próxima comprobación de deriva programada.
