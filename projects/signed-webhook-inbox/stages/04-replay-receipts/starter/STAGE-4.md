`Replay(dir,id,run,now)(Processing,created,error)`; campos schemaVersion, deliveryId, runId, businessEventId, bodySHA256, processedAt y payload. Los modos de CLI demo, serve, sign, inspect y replay componen los contratos. El procesador escribe un artefacto local y no llama a ningún servicio externo con efectos secundarios.

Haz explícita una nueva ejecución de procesamiento sin romper la deduplicación del transporte.
