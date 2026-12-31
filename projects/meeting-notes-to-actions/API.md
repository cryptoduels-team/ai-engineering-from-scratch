# Contrato público de implementación

Usa el recibo actions.json con schema_version 1, con ids de acción estables y líneas fuente originales. Las columnas CSV son id, owner, due y task, y contienen solo acciones aprobadas.

Las decisiones deben ser un objeto JSON que mapee los ids de acción actuales a `pending`, `approved` o `rejected`. Los ids desconocidos u obsoletos rechazan toda la entrada antes de exportar cualquier artefacto. Cambiar las líneas fuente cambia los ids, así que regenera la bandeja y revisa de nuevo. Los selectores HTML conservan las decisiones existentes cuando descargas otro archivo de decisiones.

Las líneas ACTION son candidatos autorizados; NAME will TASK by YYYY-MM-DD es una gramática de propuesta conservadora. Las sugerencias no estructuradas fuera de esas gramáticas quedan sin asignar. La revisión HTML no publica tareas ni envía mensajes.

### main.py

```python
def parse_notes(text)
def validate_action(action)
def deduplicate(actions)
def publish(actions, today)
```

Las pruebas de etapa especifican resultados ordinarios y entradas rechazadas. No reemplaces las importaciones del aprendiz por importaciones de referencia. La etapa final también ejecuta el controlador de entrada provisto contra tu implementación acumulativa.
