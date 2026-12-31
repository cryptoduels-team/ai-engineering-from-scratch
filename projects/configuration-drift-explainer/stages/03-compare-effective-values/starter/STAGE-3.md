`Compare(in Input) Report` devuelve `schemaVersion:1`, `drift:boolean` y `changes` ordenadas. Cada fila tiene `key`, `kind`, `expected`, `observed`, `history` y `redacted`. Las claves sensibles coinciden con password/secret/token/api-key/credential sin distinguir mayúsculas de minúsculas, o con la lista explícita de claves sensibles.

Distingue las claves iguales, cambiadas, ausentes e inesperadas.
