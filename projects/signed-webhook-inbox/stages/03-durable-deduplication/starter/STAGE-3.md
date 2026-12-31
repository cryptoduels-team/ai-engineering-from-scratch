`Accept(dir,id,body,now)(Entry,created,error)`; `LoadEntry(dir,id)(Entry,error)`. La entrada guarda schemaVersion, deliveryId, el cuerpo en base64, sha256 y acceptedAt. `ErrConflict` identifica identificadores de entrega reutilizados. Los registros almacenados corruptos fallan de forma cerrada.

Persiste la identidad y el cuerpo aceptados antes de confirmar la entrega.
