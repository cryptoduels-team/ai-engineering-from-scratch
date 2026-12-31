---
description: Una referencia de una página para el dominio "Use Cases and Ecosystem" de MCPA, alineada a MCP 2026-07-28.
---

# Matriz de roles y responsabilidades

Una referencia de una página para el dominio "Use Cases and Ecosystem" de MCPA, alineada a MCP 2026-07-28.

## Los seis roles

| Rol | Responsable de |
|------|-------------|
| Autor del servidor | La implementación: herramientas, esquemas, server/discover, ausencia de estado |
| Desarrollador de host y cliente | La aplicación y su cliente: declaraciones de capacidades, el cliente OAuth, la superficie de consentimiento |
| Operador de plataforma o pasarela | El proceso en ejecución: entorno de stdio, terminación de conexiones, política de red, comprobaciones de cabeceras en el borde |
| Responsable de seguridad y gobernanza | Requisitos transversales que ningún implementador por sí solo posee: manejo de tokens, protección de requestState, política de consentimiento |
| Publicador del registro | server.json, verificación del espacio de nombres, lo que un registro sirve sobre el servidor |
| Usuario final | El consentimiento; la parte responsable de lo que el host hace en su nombre |

## Tres rutas de adopción

| Ruta | Qué cambia |
|------|------------|
| stdio local | No hay cliente OAuth que construir; el operador suministra las credenciales del entorno antes de que arranque el proceso |
| Streamable HTTP remoto con OAuth | El autor del servidor implementa directamente Protected Resource Metadata y la validación de Origin; el desarrollador de host y cliente implementa el cliente OAuth y los Resource Indicators |
| Empresa con pasarela al frente y extensiones | La validación de Origin y las comprobaciones de cabeceras pasan al operador de plataforma o pasarela; el responsable de seguridad y gobernanza fija la política que la pasarela aplica; el soporte de extensiones pasa a ser una lista de permitidos organizativa |

## Ejemplo trabajado: validación de Origin

El transporte Streamable HTTP establece que los servidores MUST validar la cabecera Origin en todas las conexiones entrantes para prevenir ataques de DNS rebinding. HTTP simple: es del autor del servidor, porque el código del propio servidor es lo primero a lo que llega una petición. Con pasarela al frente: es del operador de plataforma o pasarela, porque la pasarela termina la conexión primero. El requisito nunca se movió en la especificación. El responsable se movió con la forma del despliegue.

## Gobernanza en una página

- Tutela: un proyecto de la Agentic AI Foundation.
- Jerarquía: Lead Maintainers (veto final) sobre Core Maintainers (dirección de la especificación y del proyecto) sobre Maintainers (un área cada uno) sobre Contributors, y los Contributors sostenidos pasan primero a ser Members.
- Working Group: construye un entregable concreto, normalmente un SEP más una implementación de referencia.
- Interest Group: discute un problema y produce recomendaciones no vinculantes, no un diseño.
- Ruta de estado de un SEP: draft, in-review, luego accepted o rejected, y final cuando aterrizan la implementación de referencia y cualquier prueba de conformidad requerida.
- Ciclo de vida de una característica: Active, luego opcionalmente Deprecated (ruta de migración obligatoria, ventana mínima de doce meses), y finalmente Removed.

## Niveles de SDK como decisión de adopción

| Nivel | Conformidad | Nuevas características | Errores críticos |
|-------|-------------|------------------------|------------------|
| Tier 1 | 100 por ciento | antes o con una publicación de la especificación | corregidos en 7 días |
| Tier 2 | 80 por ciento | en 6 meses | corregidos en 2 semanas |
| Tier 3 | sin mínimo | sin compromiso de plazo | sin requisito |

## Recuerda para el examen

- Host, cliente y servidor describen la topología de red. Los seis roles de arriba describen quién responde por un requisito en un despliegue real; las dos listas responden preguntas distintas.
- El mismo MUST puede tener un responsable distinto según la forma del despliegue; una pasarela absorbe responsabilidades que antes no tenía que llevar.
- Un MUST sin responsable en la matriz de tu equipo es una laguna que cerrar, no un detalle que saltar.

Fuente: `certifications/mcpa/research/mcp-2026-07-28-brief.md`; documentación de la comunidad MCP (governance, working-interest-groups, sep-guidelines, sdk-tiers).
