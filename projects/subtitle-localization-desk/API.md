# API pública

Todas las funciones viven en `main.py`. Las entradas inválidas lanzan `ValueError` salvo que se indique otra cosa. Los fallos de la CLI salen con código distinto de cero; las entradas fuente se conservan.

### `parse_vtt`

```python
def parse_vtt(text):
```

Analiza texto WebVTT UTF-8 en cues {id,start,end,settings,text,duration}. Conserva las cadenas de marca de tiempo y los ID suministrados; asigna cue-N a los ID ausentes. Permite cues solapados con inicios no decrecientes. Ignora los bloques NOTE; rechaza bloques STYLE/REGION y cues mal formados, duplicados o vacíos.

### `propose`

```python
def propose(cues, translations, glossary):
```

Devuelve propuestas de cue con texto propuesto, needs_translation y required_terms. translations mapea ID de cue conocidos a texto destino no vacío. glossary mapea frases fuente a frases destino requeridas; reemplaza los términos fuente residuales de mayor a menor longitud en las propuestas suministradas. Las traducciones ausentes conservan el texto fuente y permanecen sin aprobar.

### `inspect`

```python
def inspect(proposals, cps=17):
```

Devuelve filas de revisión con characters, cps, budget y flags. Cuenta puntos de código Unicode visibles no blancos tras quitar las etiquetas de cue; budget=floor(duration*cps). Las flags identifican traducciones ausentes, términos requeridos ausentes y desbordamiento del presupuesto de lectura. cps debe ser positivo y finito.

### `export_localized`

```python
def export_localized(proposals, decisions=None, cps=17):
```

Devuelve {schema_version,fingerprint,cues,all_reviewed,vtt}. La revisión {fingerprint,cues:{id:{text,approved,override_budget?}}} está vinculada a las propuestas y al presupuesto de lectura. El texto aprobado debe satisfacer el glosario y la sintaxis estructural; una aprobación por encima del presupuesto necesita override_budget=true explícito. vtt es None hasta que todos los cues están aprobados.

## Archivos e integración

La entrada JSON contiene vtt, translations, glossary y cps opcional. Salidas: review.html y translation-decisions.json. Descarga decisions.json, edita el texto de los cues y las flags approved, luego vuelve a ejecutar con --decisions decisions.json. reviewed.vtt solo se crea cuando todos los cues están aprobados; un cue por encima del presupuesto necesita además override_budget=true. Consume reviewed.vtt con parse_vtt o con una pista WebVTT de un reproductor de vídeo.
