# Carga un plan versionado sin exponer valores sensibles

La etapa 1 de 4. Conserva los marcadores unknown y sensitive mientras descartas los campos sin procesar del plan.

## Construye el mecanismo

La contraseña de la base de datos pasa a ser [sensitive], incluidas las contraseñas anidadas en arreglos. Su endpoint calculado pasa a ser [unknown] aunque el objeto after omita esa clave.

```figure
pj-infrastructure-plan-explainer-1
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. Lo visual explica esta etapa; la evaluación ejecuta tus funciones de Python.

## Contrato exacto

Implementa load_plan(document). Acepta el formato mayor 1; ignora los campos no relacionados y conserva solo la evidencia de recursos saneada más las referencias de dependencias.

Lee [API.md](../../../API.md), incluidos los campos devueltos y el comportamiento ante fallos. El primer esqueleto aporta la entrada y salida de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores, porque las etapas posteriores se componen de ellas.

## Comprueba el resultado

```bash
python3 scripts/project_test.py infrastructure-plan-explainer --stage 1 --path learning-artifacts/infrastructure-plan-explainer --strict
```

Las pruebas de la etapa incluyen entradas reservadas independientes de la demostración, fronteras, datos mal formados y un caso adversario. Inspecciona la aserción que falla antes de cambiar una regla.

## Condiciones de fallo y posibles mejoras

Un plan guardado puede incluir secretos. Lee el artefacto saneado exportado; nunca copies variables sin procesar ni prior_state en el informe.

Cuando hayas completado las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo del aprendiz. Sustituye la ruta de la muestra por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor que describe el README del proyecto.
