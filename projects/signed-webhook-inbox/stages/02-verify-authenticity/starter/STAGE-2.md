`Sign(key []byte,id string,timestamp int64,body []byte)string`; `Verify(Delivery,key,now,skew)error`. Las claves requieren al menos 16 bytes; skew debe estar entre 0 y 1 hora. El receptor usa cinco minutos. Este formato es original y no es compatible con ningún proveedor de webhooks concreto.

Autentica la identidad, la marca de tiempo y los bytes sin procesar con un esquema didáctico explícito.
