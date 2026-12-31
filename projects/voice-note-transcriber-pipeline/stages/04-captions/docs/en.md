# Exporta una transcripción que puedas escuchar y corregir

> La CLI de la fixture empareja el clip hablado original con el texto de referencia suministrado y etiqueta el método con claridad. El reconocimiento real usa en cambio --endpoint. Después de revisar la reproducción, edita las filas de transcript.json y ejecuta --review-file para volver a renderizar; el informe debe coincidir con el hash del audio original.

**Tipo:** Construcción
**Etapa:** 4 de 4
**Tiempo:** Unas 2 horas

## Alcance práctico

Renderiza los tiempos de los segmentos como WebVTT en la frontera de salida. Valida que los cues sean finitos, estén ordenados, no se solapen y tengan texto no vacío. Guarda el WAV original y un informe JSON, y construye después una página local de revisión con el audio incrustado y botones que saltan a cada segmento. Los subtítulos describen los límites de los segmentos, no una alineación de palabras inferida.

```figure
pj-voice-note-transcriber-pipeline-4
```

## Resuelve el ejemplo

La CLI de la fixture empareja el clip hablado original con el texto de referencia suministrado y etiqueta el método con claridad. El reconocimiento real usa en cambio --endpoint. Después de revisar la reproducción, edita las filas de transcript.json y ejecuta --review-file para volver a renderizar; el informe debe coincidir con el hash del audio original.

Escribe los campos devueltos y el número esperado de efectos secundarios antes de programar. Guarda una segunda entrada que deba fallar para que el ejemplo correcto no se convierta en una respuesta fija.

## Define el contrato

Implementa `stamp, captions in captions.py; export_transcript and the CLI in pipeline.py` en tu espacio de trabajo del aprendiz. Conserva los nombres exportados y sigue usando las etapas anteriores en lugar de duplicar sus políticas.

Escribe audio.wav, captions.vtt, transcript.json e index.html. Rechaza los cues que terminen después de la duración del audio. Escapa el texto de la transcripción y las etiquetas de método en HTML. Un transcript-file suministrado es un modo de referencia ligado a un hash y no se puede combinar con el segmentado. No hay ninguna llamada al proveedor en el modo de referencia ni en el de revisión.

`export_transcript` devuelve el mismo objeto que se escribe en transcript.json: `schema_version=1`, el `method` suministrado, `audio_sha256` de los bytes WAV originales, `duration_seconds` y las `rows` sin cambios. Cada fila contiene start y end en segundos además de text; las filas del proveedor pueden llevar también hashes de segmento y recuentos de intentos. Conserva esos campos extra al exportar. Calcula la duración a partir del recuento de muestras decodificadas dividido por la tasa de muestreo real. Incrusta el WAV como fuente de audio en base64 para que la reproducción siga funcionando al abrir el HTML en local.

## Pistas

Abre la página exportada, reproduce el audio real y haz clic en un cue. Compara la fila del JSON con su marca de tiempo de WebVTT. Cambia un subtítulo por una cadena con aspecto de HTML en una prueba y confirma que se renderiza como texto.

## Comprueba tu trabajo

```bash
python3 scripts/project_test.py voice-note-transcriber-pipeline --init my-voice-note-transcriber-pipeline
python3 scripts/project_test.py voice-note-transcriber-pipeline --stage 4 --path my-voice-note-transcriber-pipeline --strict
```

Inicializa una sola vez. Las pruebas acumulativas importan tu espacio de trabajo y conservan tu código anterior. Una ejecución de la solución de referencia verifica la implementación didáctica y nunca concede un certificado al aprendiz. Las comprobaciones opcionales del SDK requieren las dependencias y los comandos del README del proyecto.

## Examina el resultado

¿Qué campos habría que actualizar después de recortar el audio? ¿Por qué una transcripción de referencia editable es una prueba de integración útil aunque no sea un benchmark de reconocimiento de voz?

El proyecto completo produce audio.wav, captions.vtt, transcript.json y una página HTML con reproducción incrustada y botones para saltar a cada cue.

```bash
cd projects/voice-note-transcriber-pipeline/solution
python3 pipeline.py --input fixtures/repair-note.wav --transcript-file fixtures/reference.json --out voice-output
```

Sustituye la fixture por una entrada pequeña de tu propio flujo de trabajo. Conserva juntos los resultados esperados y la evidencia observada, y reserva después un conjunto aparte de casos para evaluar. Las pruebas de peticiones al proveedor establecen la serialización y el flujo de control; no establecen la calidad del modelo.

## Referencia principal

[Documentación oficial de la API](https://docs.python.org/3/library/wave.html). La implementación, las decisiones de política y los ejemplos son originales.
