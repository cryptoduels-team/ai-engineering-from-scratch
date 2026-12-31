# Envía datos WAV reales a la interfaz de reconocimiento

> Un timeout del proveedor seguido de un acierto registra attempts=2. Cada fila de salida conserva start, end, text y el SHA256 del segmento codificado exacto. Un segundo segmento no puede solaparse con el anterior, y los índices de muestra fraccionarios no son válidos.

**Tipo:** Construcción
**Etapa:** 3 de 4
**Tiempo:** Unas 2 horas

## Alcance práctico

Codifica cada intervalo seleccionado como un WAV completo antes de llamar al proveedor. El adaptador HTTP real envía datos de formulario multiparte con los campos model y file a un endpoint audio/transcriptions configurado explícitamente. Analiza el texto devuelto y rechaza un resultado vacío o mal formado. La elección del endpoint es la frontera explícita de subida.

```figure
pj-voice-note-transcriber-pipeline-3
```

## Resuelve el ejemplo

Un timeout del proveedor seguido de un acierto registra attempts=2. Cada fila de salida conserva start, end, text y el SHA256 del segmento codificado exacto. Un segundo segmento no puede solaparse con el anterior, y los índices de muestra fraccionarios no son válidos.

Escribe los campos devueltos y el número esperado de efectos secundarios antes de programar. Guarda una segunda entrada que deba fallar para que el ejemplo correcto no se convierta en una respuesta fija.

## Define el contrato

Implementa `transcribe(...) in transcribe.py; http_recognizer(endpoint, model, api_key, timeout) in provider.py` en tu espacio de trabajo del aprendiz. Conserva los nombres exportados y sigue usando las etapas anteriores en lugar de duplicar sus políticas.

Permite de cero a cinco reintentos, reintenta solo ante TimeoutError y cuenta los intentos. El adaptador exige HTTPS en remoto y solo admite HTTP para localhost o una dirección IPv4/IPv6 de bucle local explícita. Valida el nombre de host y el puerto, rechazando credenciales en la URL, fragmentos y espacios en blanco. Rechaza todas las redirecciones con un opener dedicado de urllib cuyo HTTPRedirectHandler.redirect_request devuelve None; las credenciales y el audio quedan ligados al endpoint seleccionado. También comprueba la firma WAV, un límite de subida de 20 MB, un límite de respuesta de 1 MB y un timeout de 120 segundos como máximo. TRANSCRIPTION_API_KEY aporta la autenticación opcional. Las pruebas de transporte controladas verifican la serialización multiparte real; no miden la exactitud del reconocimiento.

## Pistas

Captura la petición saliente en una prueba y confirma que contiene los bytes WAV y no una cadena con el nombre del archivo. Devuelve una frase reservada distinta desde el endpoint de prueba. Mantén los hashes de origen junto al texto para poder relacionar una transcripción revisada con su audio real.

## Comprueba tu trabajo

```bash
python3 scripts/project_test.py voice-note-transcriber-pipeline --init my-voice-note-transcriber-pipeline
python3 scripts/project_test.py voice-note-transcriber-pipeline --stage 3 --path my-voice-note-transcriber-pipeline --strict
```

Inicializa una sola vez. Las pruebas acumulativas importan tu espacio de trabajo y conservan tu código anterior. Una ejecución de la solución de referencia verifica la implementación didáctica y nunca concede un certificado al aprendiz. Las comprobaciones opcionales del SDK requieren las dependencias y los comandos del README del proyecto.

## Examina el resultado

¿Por qué debería un error de autenticación fallar de inmediato en lugar de consumir el presupuesto de reintentos por timeout? ¿Qué establece el hash del audio y qué no establece?

El proyecto completo produce audio.wav, captions.vtt, transcript.json y una página HTML con reproducción incrustada y botones para saltar a cada cue.

```bash
cd projects/voice-note-transcriber-pipeline/solution
python3 pipeline.py --input fixtures/repair-note.wav --transcript-file fixtures/reference.json --out voice-output
```

Sustituye la fixture por una entrada pequeña de tu propio flujo de trabajo. Conserva juntos los resultados esperados y la evidencia observada, y reserva después un conjunto aparte de casos para evaluar. Las pruebas de peticiones al proveedor establecen la serialización y el flujo de control; no establecen la calidad del modelo.

## Referencia principal

[Documentación oficial de la API](https://docs.python.org/3/library/wave.html). La implementación, las decisiones de política y los ejemplos son originales.
