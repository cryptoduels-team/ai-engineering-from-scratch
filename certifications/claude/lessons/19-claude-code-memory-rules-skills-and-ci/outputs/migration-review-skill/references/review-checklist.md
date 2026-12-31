---
description: "Lista de verificación de revisión de migración: avance, reversión y evidencia para decidir si un cambio de esquema es seguro."
---

# Lista de verificación de revisión de migración

## Avance

- Identifica la transición de esquema y de datos.
- Comprueba la compatibilidad con la versión de aplicación desplegada en ese
  momento.
- Estima los bloqueos, la duración de la transacción y el volumen de filas
  afectadas.

## Reversión

- Indica si la reversión es segura, con pérdida de datos o imposible.
- Mantén la limpieza destructiva separada de la migración de compatibilidad.
- Nombra la ruta de restauración o compensación cuando la reversión no sea
  posible.

## Evidencia

- Registra el comando de validación exacto y su resultado.
- Enlaza cada riesgo a un archivo y a una sentencia.
- Deja la decisión bloqueada cuando falte evidencia de volumen de producción o de
  compatibilidad.
