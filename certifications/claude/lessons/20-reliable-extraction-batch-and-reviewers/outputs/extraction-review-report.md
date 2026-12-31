---
description: Cada registro incluye ID de política, fecha de vigencia o `null`, región, tipo de acción, umbral o `null`, fragmento de evidencia, versión de la fuente y estado de revisión.
---

# Informe de revisión de extracción: cambios de política de soporte

## Contrato de extracción

Cada registro incluye ID de política, fecha de vigencia o `null`, región, tipo
de acción, umbral o `null`, fragmento de evidencia, versión de la fuente y
estado de revisión. Lo desconocido es representable y los campos adicionales se
rechazan.

## Manifiesto de lote

El trabajo `policy-w32-review` contiene 40 entradas unidas por el `custom_id`
estable, la versión de la fuente, el esquema `policy-change-2` y la salida
esperada. El fixture devuelve resultados desordenados con dos fallos de
dependencia y conserva 38 registros correctos. El supuesto de planificación
fechado es una reducción de coste del 50% en Message Batches, una ventana de
servicio de hasta 24 horas y ningún SLA de latencia garantizado; el despliegue
debe volver a comprobar la documentación actual de la API.

## Capas de validación

La sintaxis analizó 40 de 40. El esquema aceptó 40. La validación semántica
rechazó una fecha límite anterior a la fecha de vigencia de su fuente. La
validación de procedencia rechazó un umbral inventado ausente de su fragmento de
evidencia.

## Hallazgos del revisor

Un revisor independiente devolvió los hallazgos estables `REV-017` y `REV-018`
con campo, fragmento de la fuente, motivo y disposición. No reescribió la salida
en silencio.

## Resolución

El responsable de política cualificado fijó el umbral no respaldado en `null`,
confirmó la excepción de la fecha límite y registró códigos de motivo. La
ambigüedad repetida escala en vez de entrar en otro reintento.

## Métricas

Precisión de campo: 0.98. Tasa de respaldo en evidencia: 1.00 tras la
resolución. Falsos positivos de alto riesgo: 0. Desacuerdo del revisor: 2 de
40. Coste por registro aceptado: 0.014 unidades.
