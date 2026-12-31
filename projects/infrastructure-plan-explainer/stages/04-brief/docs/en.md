# Exporta explicaciones de revisión enlazadas por dirección

La etapa 4 de 4. Publica identidades exactas de recursos junto a evidencia de cambios saneada.

## Construye el mecanismo

Un reemplazo conserva su dirección y un ancla de sección estable. Quien revisa puede conectar esa sección con el grafo de impacto de recursos mediante el id.

```figure
pj-infrastructure-plan-explainer-4
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. Lo visual explica esta etapa; la evaluación ejecuta tus funciones de Python.

## Contrato exacto

Pasa el JSON de Terraform guardado directamente: terraform show -json saved.plan > input.json, y luego python3 cli.py input.json --output review. Se generan change-brief.md, resource-impact.json y review.html. El consumidor posterior carga resource-impact.json y sigue graph.edges de from a to dentro de resources por id. No se necesita el binario de Terraform ni credenciales del proveedor para explicar un archivo JSON existente.

Lee [API.md](../../../API.md), incluidos los campos devueltos y el comportamiento ante fallos. El primer esqueleto aporta la entrada y salida de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores, porque las etapas posteriores se componen de ellas.

## Comprueba el resultado

```bash
python3 scripts/project_test.py infrastructure-plan-explainer --stage 4 --path learning-artifacts/infrastructure-plan-explainer --strict
```

Las pruebas de la etapa incluyen entradas reservadas independientes de la demostración, fronteras, datos mal formados y un caso adversario. Inspecciona la aserción que falla antes de cambiar una regla.

## Condiciones de fallo y posibles mejoras

La herramienta nunca aplica un plan. No predice la duración de una interrupción, el orden de ejecución completo, los costos ni el descubrimiento de dependencias en tiempo de ejecución; las referencias de configuración son evidencia con elementos sin resolver explícitos.

Cuando hayas completado las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo del aprendiz. Sustituye la ruta de la muestra por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor que describe el README del proyecto.
