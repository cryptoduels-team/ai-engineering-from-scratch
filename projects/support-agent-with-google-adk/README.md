# Agente de soporte con Google ADK

Prepara una respuesta de soporte redactada o una escalada a una persona y después ejecuta las mismas reglas de enrutamiento y capacidad mediante agentes ADK reales. El resultado útil es una página HTML de revisión y JSON con la guía de origen, el texto de respuesta conservado y el historial de traspaso.

Python 3.10 o posterior. Empieza con diccionarios, excepciones y módulos; la etapa opcional añade eventos asíncronos de modelo. El núcleo requerido usa la biblioteca estándar y una guía de soporte creada para este proyecto.

```bash
python3 scripts/project_test.py support-agent-with-google-adk --init my-support
python3 scripts/project_test.py support-agent-with-google-adk --stage 1 --path my-support --strict
python3 scripts/project_test.py support-agent-with-google-adk --all --solution --strict
cd projects/support-agent-with-google-adk/solution
python3 main.py --ticket fixtures/ticket.json --out support-output
```

Abre support-output/index.html. El archivo de ticket tiene los campos id y text. Los temas desconocidos y los empates escalan; un especialista seleccionado solo puede leer la guía local permitida. No hay ningún sistema de facturación, servicio de cuentas ni correo saliente conectado.

1. [Valida antes de iniciar una sesión](stages/01-intake/docs/en.md): acota la entrada y elimina los patrones documentados de correo y clave de API.
2. [Enruta y autoriza](stages/02-routing/docs/en.md): distingue la puntuación de dominio de una lista blanca de capacidad de lectura.
3. [Conserva la respuesta real](stages/03-handoff/docs/en.md): aplica las transiciones recibido, enrutado, respondido y escalado.
4. [Reutiliza la política dentro de ADK](stages/04-adk-adapter/docs/en.md): compón los contratos anteriores antes de construir agentes reales.

Los patrones de redacción son deliberadamente reducidos. No garantizan la eliminación de cada valor sensible. La respuesta predeterminada proviene de un registro de guía local creado para este proyecto, no de un modelo de lenguaje.

## Comparación real con el SDK

Desde la raíz del repositorio:

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r projects/support-agent-with-google-adk/requirements-framework.txt
.venv/bin/python scripts/project_test.py support-agent-with-google-adk --all --solution --optional --strict
.venv/bin/python projects/support-agent-with-google-adk/solution/framework_demo.py
```

El adaptador está fijado a google-adk 2.10.0. Ejecuta un par real Workflow y LlmAgent con fixtures BaseLlm locales y deterministas. Las pruebas inspeccionan autores de eventos, estado final, solicitudes de modelo redactadas, capacidades bloqueadas y escalada a una persona. La composición independiente del framework también se ejecuta sin el paquete. Las dependencias faltantes producen SKIP; la calificación opcional estricta falla ante un skip.

Para tu propio ticket redactado a través del SDK:

```bash
.venv/bin/python projects/support-agent-with-google-adk/solution/main.py --ticket YOUR_TICKET.json --adk --out support-adk-output
```

Añadir --model YOUR_ADK_MODEL selecciona explícitamente un modelo en vivo y requiere las credenciales documentadas de ese proveedor. El modelo recibe el ticket limpio y la guía de origen seleccionada. Su respuesta sigue siendo un borrador para revisión; el prompting por sí solo no puede probar la fundamentación. Las puertas deterministas de enrutamiento y capacidad no pueden ser anuladas por una propuesta de ruta del modelo.

Una extensión útil es un adaptador real de conocimiento de soporte de solo lectura con ids de origen. Mantén la recepción de tickets y la autorización antes de ese adaptador y después evalúa las respuestas no fundamentadas en forma separada de las pruebas de flujo de control del SDK.

[Documentación oficial de ADK](https://google.github.io/adk-docs/). Todas las implementaciones, los ejemplos y la guía de los fixtures del proyecto son originales.
