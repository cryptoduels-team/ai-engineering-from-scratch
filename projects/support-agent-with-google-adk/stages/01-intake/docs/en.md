# Valida antes de iniciar una sesión

> Para invoice for sam@example.invalid api_key=EXAMPLE_TOKEN, el texto usable del ticket queda como invoice for [email] api_key=[redacted]. Una cadena vacía falla antes del enrutamiento. El mismo texto limpio debe llegar tanto a la línea base como a la ruta ADK.

**Tipo:** Construcción
**Etapa:** 1 de 4
**Tiempo:** Unas 2 horas

## Alcance práctico

Una solicitud de soporte es una entrada externa. Exige un ID no vacío y entre 1 y 10.000 caracteres de texto antes de crear cualquier sesión. Sustituye el patrón de correo documentado por [email] y los valores de API key por [redacted]. Conserva el ID del ticket para que los eventos posteriores puedan referirse a él sin retener datos de contacto crudos.

```figure
pj-support-agent-with-google-adk-1
```

## Resuelve el ejemplo

Para invoice for sam@example.invalid api_key=EXAMPLE_TOKEN, el texto usable del ticket queda como invoice for [email] api_key=[redacted]. Una cadena vacía falla antes del enrutamiento. El mismo texto limpio debe llegar tanto a la línea base como a la ruta ADK.

Escribe los campos devueltos y el número esperado de efectos secundarios antes de programar. Guarda una segunda entrada que deba fallar para que el ejemplo correcto no se convierta en una respuesta fija.

## Define el contrato

Implementa `ticket(raw) in intake.py` en tu espacio de trabajo del aprendiz. Conserva los nombres exportados y sigue usando las etapas anteriores en lugar de duplicar sus políticas.

Las expresiones regulares cubren solo los patrones indicados. No garantizan que se hayan eliminado datos personales arbitrarios, contraseñas ni cualquier formato de credencial. Mantén el texto crudo fuera de las peticiones al modelo y de los informes exportados, y prueba los patrones conocidos en la frontera de integración final.

## Pistas

Sigue el valor desde la entrada cruda hasta el diccionario devuelto. Prueba un correo y una clave juntos, no solo por separado. No registres la entrada cruda al informar de un error de validación.

## Comprueba tu trabajo

```bash
python3 scripts/project_test.py support-agent-with-google-adk --init my-support-agent-with-google-adk
python3 scripts/project_test.py support-agent-with-google-adk --stage 1 --path my-support-agent-with-google-adk --strict
```

Inicializa una sola vez. Las pruebas acumulativas importan tu espacio de trabajo y conservan tu código anterior. Una ejecución de la solución de referencia verifica la implementación didáctica y nunca concede un certificado al aprendiz. Las comprobaciones opcionales del SDK requieren las dependencias y los comandos del README del proyecto.

## Examina el resultado

¿Qué partes de un ticket real siguen siendo sensibles después de estas dos sustituciones? ¿Dónde tendría que estar una política de minimización de datos en producción?

El proyecto completo produce una página HTML de revisión y support.json con el ticket censurado, la capacidad seleccionada, la guía de origen, la respuesta o la escalada y el historial de estado.

```bash
cd projects/support-agent-with-google-adk/solution
python3 main.py --ticket fixtures/ticket.json --out support-output
```

Sustituye la fixture por una entrada pequeña de tu propio flujo de trabajo. Conserva juntos los resultados esperados y la evidencia observada, y reserva después un conjunto aparte de casos para evaluar. Las pruebas de peticiones al proveedor establecen la serialización y el flujo de control; no establecen la calidad del modelo.

## Referencia principal

[Documentación oficial de la API](https://google.github.io/adk-docs/). La implementación, las decisiones de política y los ejemplos son originales.
