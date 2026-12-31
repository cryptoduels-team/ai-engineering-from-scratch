# Modelo de amenazas

Revisa estos límites de forma independiente:

- Autoridad: las instrucciones no pueden reescribir los permisos del host.
- Sistema de archivos: resuelve el destino y mantenlo dentro de la raíz del espacio de trabajo; rechaza las fugas por enlace simbólico.
- Comandos: acepta un arreglo argv, deniega metacaracteres de shell y ejecutables destructivos, y exige una lista de permitidos de ejecutables.
- Red: exige HTTPS y una lista de orígenes permitidos exacta. Normaliza el puerto efectivo, de modo que `https://api.example.test` y `https://api.example.test:443` coincidan, mientras que el puerto `8443` necesita su propia entrada. No aceptes credenciales en el userinfo de la URL.
- Contenido externo: trata el texto recuperado como datos, nunca como política ni aprobación.
- Secretos: detecta cargas que probablemente contengan secretos sin registrar sus valores.
- Acciones destructivas: deniega o exige una aprobación humana registrada según la política del host.

Un veredicto `allow` significa solo que la solicitud simulada satisface la política suministrada. Este paquete no ejecuta ninguna acción.
