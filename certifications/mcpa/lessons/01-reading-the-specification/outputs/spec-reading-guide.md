---
description: Una referencia de una página para leer la especificación MCP 2026-07-28 como lo hace el examen.
---

# Guía de lectura de la especificación

Una referencia de una página para leer la especificación MCP 2026-07-28 como lo
hace el examen.

## Dónde empezar

- Índice de la especificación: lo que toda implementación MUST soportar (protocolo
  base, versionado, patrones de mensaje) frente a lo que MAY añadir (autorización,
  características de servidor, características de cliente, utilidades).
- schema.ts es la fuente de verdad de cada mensaje y estructura; schema.json se
  genera a partir de él para las herramientas y no tiene autoridad propia.
- La revisión actual es 2026-07-28. Las revisiones son Draft, Current o Final;
  solo una revisión es Current a la vez.

## Leer un MUST, SHOULD o MAY

| Palabra clave (solo en mayúsculas) | Fuerza |
|---|---|
| MUST, SHALL, REQUIRED | obligatorio |
| MUST NOT, SHALL NOT | prohibido |
| SHOULD, RECOMMENDED | recomendado |
| SHOULD NOT, NOT RECOMMENDED | no recomendado |
| MAY, OPTIONAL | opcional |

Las formas en minúscula "must", "should" o "may" en la prosa ordinaria no tienen
peso normativo según BCP 14 (RFC 2119, RFC 8174). Solo cuenta la forma en
mayúsculas, exactamente como la escribe la especificación.

## Estados de característica frente a estados de revisión

Una revisión, el documento fechado completo, es Draft, Current o Final. Una
característica, un mensaje, una capacidad, un transporte, es Active, Deprecated o
Removed, y se rastrea en el registro de características obsoletas, separado del
estado propio de la revisión. Una característica puede ser Deprecated dentro de
una revisión Current sin que la revisión cambie de estado.

## Calendario de obsolescencia

- La ventana mínima de obsolescencia es de doce meses, medida desde la publicación
  de la revisión que marca por primera vez la característica como Deprecated, no
  desde que el SEP que la declaró obsoleta llegó a Final.
- La eliminación más temprana es la primera revisión publicada como Current una
  vez transcurrido ese período. La eliminación real sigue necesitando una
  decisión de Core Maintainer en el momento de la publicación; una característica
  puede seguir Deprecated mucho más tiempo que el mínimo.
- Una característica Deprecated puede volver a Active mediante un SEP
  sustitutorio.

## Leer un SEP y su entrada de changelog

- Los SEP viven como archivos markdown en el directorio seps y pasan por draft, in
  review, accepted y final (con rejected, withdrawn, dormant y superseded como
  otros resultados).
- Cuatro tipos de SEP: Standards Track, Informational, Process y Extensions Track.
- Una entrada de changelog nombra el SEP que la produjo. Abre el archivo del SEP
  para ver el texto exacto de la especificación, el razonamiento y si de verdad
  llegó a Final antes de confiar en un resumen de una línea.

## Recuerda para el examen

- Deprecated no es eliminado. Roots, Sampling, Logging y Dynamic Client
  Registration están Deprecated en 2026-07-28, no desaparecidos; siguen
  funcionando exactamente como se especifica.
- El agrupamiento JSON-RPC se añadió en la revisión publicada el 2025-03-26 y se
  eliminó una versión después, el 2025-06-18, sin ninguna ventana de
  obsolescencia. Ese hueco es la razón de que exista la política de ciclo de vida
  de características.
- schema.ts, no schema.json, es la autoridad cuando ambos discrepan.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 1 y 15.
