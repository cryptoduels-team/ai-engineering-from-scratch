---
description: "Define un flujo de trabajo acotado asistido por Claude con una herramienta in-process de solo lectura, política determinista, validación estricta de salida y escalado explícito."
---

# Registro de arquitectura del asistente de estado de pedidos

## Decisión

Usa un flujo de trabajo acotado asistido por Claude con una herramienta
in-process de solo lectura, política determinista, validación estricta de salida
y escalado explícito.

## Contexto

El usuario necesita un estado de pedido verificado a partir de un ID público
exacto. La ruta es conocida y el coste de una acción fabricada es alto. Hoy una
sola aplicación es responsable de la capacidad.

## Componentes

1. El validador de entrada extrae el formato del ID público.
2. La frontera de confianza marca el contenido del usuario y el recuperado como
   no confiable.
3. Claude puede proponer `lookup_order` mediante un contrato de herramienta
   tipado.
4. La puerta de política permite solo la llamada de solo lectura con un
   argumento.
5. El código de integración confiable vincula la identidad autenticada del
   usuario y del tenant.
6. El servicio de pedidos devuelve un estado verificado y minimizado.
7. Claude produce una respuesta final estructurada.
8. La aplicación valida el esquema, la evidencia, el estado de enrutamiento y la
   traza.

## Decisiones y compensaciones

### Flujo de trabajo en vez de agente autónomo

La secuencia es conocida. Un agente general añadiría riesgo de selección de
herramientas y de bucle sin mejorar el resultado principal para el usuario.

### Herramienta directa en vez de MCP

Un host usa una capacidad. Un manejador tipado directo tiene menos fronteras
operativas. Migra a MCP cuando dos o más hosts aprobados necesiten
descubrimiento y gobernanza compartidos.

### Capacidad automática de solo lectura

La consulta puede ejecutarse automáticamente tras las comprobaciones de esquema
y política. El reembolso, la cancelación, el cambio de dirección y los mensajes
externos requieren herramientas separadas, aprobación externa, idempotencia y
nuevos evals.

### Salida estructurada más validación local

La generación restringida por el proveedor reduce los errores de sintaxis. Las
comprobaciones locales de esquema, semántica y autorización siguen siendo
obligatorias.

### Sin razonamiento extendido por defecto

El flujo de trabajo es una consulta directa. Un presupuesto de razonamiento
añadido requiere una mejora de calidad medida antes de adoptarse.

## Alternativas rechazadas

- Herramienta de shell o base de datos en formato libre: autoridad excesiva y
  validación difícil.
- Una única herramienta amplia `manage_order`: mezcla permisos de lectura y de
  mutación.
- Texto de conversación como aprobación: no autenticado y vulnerable a
  inyección.
- Reintentos ilimitados: crea ambigüedad de coste y de efectos secundarios.
- MCP en la primera versión: el beneficio de interoperabilidad todavía no
  justifica las operaciones de servidor.

## Frontera de seguridad

- Las credenciales permanecen en el código de integración confiable.
- Los argumentos del modelo nunca establecen identidad ni tenant.
- El contenido no confiable no puede conceder capacidad.
- Las herramientas desconocidas y los campos de argumento desconocidos fallan en
  cerrado.
- Los resultados de herramientas se minimizan antes de entrar en el contexto del
  modelo.
- Las trazas contienen resúmenes tipados, versiones y huellas en vez de secretos.

## Verificación

- Los tests unitarios cubren la validación, la política, el comportamiento de la
  herramienta, la forma del contrato y el escalado.
- Los evals de comportamiento cubren casos conocidos, desconocidos, de entrada
  ausente y de inyección.
- Un despliegue en producción debe añadir tests de serialización de la API en
  vivo, comprobaciones de propiedad autenticadas, manejo de límites de tasa y
  evaluación canaria.

## Aviso sobre detalles de producto

Los IDs de modelo, los métodos del SDK, los campos de salida estructurada, los
motivos de parada y las superficies de configuración deben comprobarse contra la
documentación oficial vigente durante la implementación y las actualizaciones.
