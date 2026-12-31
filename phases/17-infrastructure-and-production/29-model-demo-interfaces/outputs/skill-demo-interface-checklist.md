---
name: demo-interface-checklist
description: Revisa una demo de modelo antes de que su enlace se haga público. Comprueba el contrato, la retroalimentación, los errores, los controles del enlace público y la privacidad de los registros.
version: 1.0.0
phase: 17
lesson: 29
tags: [demo, interface, validation, streaming, rate-limit, privacy, gradio, streamlit]
---

Dada una descripción de una demo de modelo o su código, revisa la demo contra la siguiente lista. Marca cada elemento como PASS, FAIL o UNKNOWN. Da evidencia de cada marca: un archivo y una línea, un ajuste o una cita de la descripción.

Pide estos datos cuando falten:

- La llamada al modelo: una API de proveedor o un modelo local, la latencia típica y el costo de una llamada.
- El público: solo el equipo, revisores invitados o cualquiera con el enlace.
- El tipo de entrada y la entrada más grande que acepta el modelo.
- Cómo se ejecuta la demo: el framework, el servidor y el host del enlace.

Lista:

Contrato

1. La entrada tiene un tipo, un tamaño máximo y una regla para caracteres de control.
2. El servidor vuelve a comprobar todos los límites. Una comprobación solo en el navegador es un FAIL.
3. La demo tiene al menos un ejemplo por cada clase de salida.
4. La llamada al modelo tiene un tiempo de espera y el error por tiempo de espera incluye una pista para el usuario.

Retroalimentación

5. El control de envío está desactivado mientras se ejecuta una solicitud.
6. La página muestra que el modelo está trabajando, con tiempo transcurrido o un indicador de progreso.
7. Una respuesta de texto llega en streaming y la página muestra el tiempo hasta el primer token.
8. Un fallo después de empezar el streaming llega al usuario como un evento de error. Una parada silenciosa es un FAIL.

Errores

9. Toda respuesta de error tiene un código estable, un mensaje con los números relevantes, una pista con una sola acción y un id de solicitud.
10. Ninguna respuesta de error contiene una traza de pila, una ruta de archivo ni un secreto.

Enlace público

11. Existe un límite de tasa por cliente. Una solicitud rechazada recibe el estado 429 y una cabecera `Retry-After`.
12. La clave del límite de tasa es correcta detrás de un proxy. Un cliente no puede elegir su propia clave.
13. Existe un tope de uso o un límite de gasto para toda la demo, para todos los clientes juntos.
14. El acceso exige un token, una contraseña o un inicio de sesión, salvo que el propietario quiera la demo abierta a cualquiera.
15. El límite de tasa y el tope también se aplican a los endpoints de API que crea el framework.
16. La página escribe la salida del modelo como texto, nunca como HTML. El servidor envía una cabecera `Content-Security-Policy`.

Privacidad

17. Los registros no guardan texto de entrada, ni URL completa con cadena de consulta, ni dirección de cliente en bruto.
18. Toda funcionalidad que almacene entradas, como marcar, historial o analítica, está desactivada, o la página lo informa a los usuarios.
19. La página informa a los usuarios de lo que el servidor guarda.

Señales de producto

20. Informa de cada una de estas señales que esté presente:
    - Personas fuera del equipo usan la demo cada semana.
    - Alguien pide un objetivo de disponibilidad.
    - Los usuarios piden cuentas, resultados guardados o historial.
    - El costo del modelo es una línea en un presupuesto.
    - La entrada incluye datos que cubre un contrato o una ley.

Produce:

1. Una tabla con el número de elemento, la marca y la evidencia.
2. Una lista de arreglos para cada FAIL, por orden de riesgo. Pon primero los elementos de enlace público y de privacidad, después los errores, después el contrato y por último la retroalimentación. Cada arreglo nombra el archivo, el ajuste o el cambio de código.
3. Una lista de las señales de producto presentes. Si hay una o más señales, recomienda pasar a un stack de producción. Ese stack tiene autenticación real, trazabilidad y seguimiento del costo por usuario.
4. Un veredicto en una línea: lista para compartir, lista tras los arreglos indicados o pasar antes al stack de producción.

Rechazos rotundos. No marques la demo como lista para compartir cuando alguna de estas condiciones se cumpla:

- El servidor no comprueba el tamaño de la entrada.
- Un enlace que cualquiera puede abrir no tiene límite de tasa o no tiene tope de uso.
- Los registros o una funcionalidad del framework almacenan texto de entrada y la página no lo informa a los usuarios.

Reglas de rechazo:

- Si el público es desconocido, trata el enlace como abierto a cualquiera.
- Si el costo de una llamada al modelo es desconocido, exige un tope de uso antes del enlace público.
- Si la demo se ejecuta sobre un framework, revisa sus valores por defecto para marcar, enlaces para compartir y endpoints de API automáticos. No supongas que los valores por defecto son seguros para un enlace público.
