---
description: "Respuesta y escalado del asistente de estado de pedidos: devuelve un estado verificado o un escalado claro sin exponer secretos, cruzar límites de tenant ni realizar mutaciones."
---

# Runbook del asistente de estado de pedidos

## Objetivo del servicio

Devolver un estado de pedido verificado o un escalado claro sin exponer
secretos, cruzar límites de tenant ni realizar mutaciones.

## Primera respuesta

1. Identifica el ID de traza o de solicitud.
2. Clasifica el fallo antes de reintentar.
3. Confirma si se ejecutó alguna herramienta.
4. Inspecciona el estado autoritativo del pedido.
5. Contén la capacidad afectada cuando sea posible un acceso de seguridad o
   entre tenants.

## Clases de fallo

### ID de pedido ausente o mal formado

- Respuesta: solicita un ID público exacto.
- Reintento: solo a iniciativa del usuario.
- Verifica: no se ejecutó la herramienta de consulta.

### Timeout del proveedor antes de la respuesta completa

- Respuesta: marca el intento como incompleto.
- Reintento: una vez, con retroceso acotado, si no hubo efecto secundario de
  herramienta.
- Verifica: inspecciona la traza en busca del evento terminal completo y de las
  operaciones de herramienta.

### Límite de tasa

- Respuesta: encola o devuelve un estado claro de no disponibilidad temporal
  dentro del objetivo del servicio.
- Reintento: sigue la indicación del proveedor con retroceso acotado.
- Verifica: ninguna operación de herramienta duplicada.

### Error de protocolo o esquema

- Respuesta: no muestres una salida parcial como final.
- Reintento: solo tras reconstruir un estado de mensaje válido o dentro de la
  política acotada de reparación de salida estructurada.
- Verifica: los tests de contrato y la traza de cable identifican la frontera
  reparada.

### Denegación de política

- Respuesta: conserva la denegación y explica el siguiente paso seguro.
- Reintento: solo tras una aprobación externa válida o una solicitud corregida
  de bajo riesgo.
- Verifica: la herramienta prohibida no se ejecutó.

### Pedido no encontrado

- Respuesta: no adivines el estado; escala a la ruta de soporte aprobada.
- Reintento: solo con un identificador autenticado corregido.
- Verifica: la consulta usó el alcance de pedidos autorizado del usuario actual.

### Herramienta no disponible

- Respuesta: indica que el estado no se puede verificar en este momento.
- Reintento: un reintento acotado de solo lectura o encolar según el objetivo del
  servicio.
- Verifica: no aparece ningún estado fabricado.

### Incidente de seguridad o exposición de secretos

- Contén: desactiva la herramienta, el servidor MCP, el plugin, el hook o la ruta
  de red afectados.
- Revoca: rota de inmediato cualquier credencial potencialmente expuesta.
- Investiga: conserva trazas redactadas y consulta los logs de acceso
  autoritativos.
- Recupera: corrige la frontera de confianza fallida y añade el fixture a los
  evals de seguridad.
- Restaura: canario con privilegio mínimo y monitorización activa.

### Regresión tras un cambio de modelo o de configuración

- Contén: revierte el modelo, el prompt, el esquema, la herramienta, la Skill, el
  hook, el plugin o la versión del servidor.
- Diagnostica: compara casos de eval emparejados y trazas.
- Recupera: atiende la frontera específica que falla.
- Verifica: las suites completas requerida y de seguridad aprueban antes de
  reanudar el despliegue.

## Regla de mutación ambigua

La aplicación actual es de solo lectura. Si versiones futuras añaden mutación,
nunca reintentes un timeout ambiguo hasta que una clave de idempotencia estable y
la reconciliación con el sistema de registro demuestren si el primer intento se
completó.

## Evidencia de escalado

Proporciona al operador el ID de traza, la clase de fallo, el ID de pedido si está
permitido, las versiones de los componentes, la decisión de política, la clase de
resultado de la herramienta y el estado autoritativo actual. No incluyas
credenciales sin procesar, contenido privado completo ni prompts sin restricción.
