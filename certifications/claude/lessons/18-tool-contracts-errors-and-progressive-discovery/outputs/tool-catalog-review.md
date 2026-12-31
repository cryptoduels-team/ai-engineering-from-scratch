---
description: El rol de política recibe búsqueda de política activa y consulta de fuente, pero no herramientas de cuenta ni capacidad de escritura.
---

# Revisión del catálogo de herramientas: evidencia de soporte

## Límite del catálogo

El rol de política recibe búsqueda de política activa y consulta de fuente. No
recibe herramientas de cuenta ni capacidad de escritura. Cada herramienta tiene
un alcance de ejecución por tenant.

## Contratos de herramienta

`search_active_policy`: úsala cuando una política de soporte gobierna la
respuesta; no la uses para datos de cuenta ni investigación pública.
`read_assigned_account`: úsala cuando el caso autenticado necesita datos de
cuenta; no la uses para políticas ni para otros tenants.

## Matriz de errores

La validación solo es reintentable después de cambiar la entrada. La
autorización no es reintentable hasta que cambien el acceso o la aprobación. Un
timeout de dependencia es reintentable una vez y conserva cualquier resultado
parcial junto con el ID de traza.

## Descubrimiento progresivo

La superficie inicial expone la búsqueda de nombres de capacidad permitidos para
el rol. Las definiciones especializadas se cargan solo después de un
descubrimiento acotado; los nombres restringidos no se revelan.

## Autorización

El descubrimiento nunca concede ejecución. El servicio comprueba el principal,
el tenant, el alcance actual, la propiedad del objeto y la aprobación vinculada
en cada llamada.

## Fixtures de selección

Doce fixtures cubren preguntas de política frente a preguntas de cuenta,
investigación pública, respuestas sin herramienta, validación, autorización,
conflicto, timeout y resultados parciales.
