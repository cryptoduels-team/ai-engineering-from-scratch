---
id: generative-evaluation
title: Evaluating Generative Models
code: EG
subtitle: FID, puntuación CLIP, CMMD, Elo, WER, MOS, SECS, EER y FAD. Código, tamaños de muestra y limitaciones de cada métrica.
hue: 45
sources: phases/08-generative-ai/14-evaluation-fid-clip-score, phases/06-speech-and-audio/17-audio-evaluation-metrics, phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified
source_hash: 90f888ea41e1551e
---

## FID y puntuación CLIP
type: architecture
from: phases/08-generative-ai/14-evaluation-fid-clip-score/docs/en.md

```arch
node | real | 1,1 | Imágenes reales | conjunto reservado | store
node | gen | 1,2 | Imágenes generadas | 10k o más | store
node | inc | 2,1 | Inception-v3 | características de 2048-D | model
node | gauss | 3,1 | Ajuste gaussiano | media y covarianza | process
node | fid | 4,1 | FID | menor es mejor | client
node | prompt | 1,3 | Prompt | | client
node | clip | 2,3 | Codificadores CLIP | imagen y texto | model
node | cos | 3,3 | Coseno | por imagen | process
node | score | 4,3 | CLIP score | mayor es mejor | client
edge | real | inc |
edge | gen | inc |
edge | inc | gauss | dos conjuntos
edge | gauss | fid | distancia de Fréchet
edge | gen | clip |
edge | prompt | clip |
edge | clip | cos |
edge | cos | score | media sobre 30k
```

## Informe de evaluación de producción
type: flow
from: phases/08-generative-ai/14-evaluation-fid-clip-score/docs/en.md

1. **Calidad de muestra**: FID sobre 10-30k muestras contra un conjunto real reservado.
2. **Correspondencia**: calcula la puntuación CLIP o CMMD para las mismas muestras y sus prompts.
3. **Preferencia**: tasa de victorias en una arena ciega contra el modelo anterior.
4. **Auditoría de fallos**: revisa 50 salidas aleatorias de manos, texto y conteo de objetos.
5. **Seeds**: corre mínimo 3 seeds. Reporta la desviación estándar.
6. **Por PR**: mide FID y la puntuación CLIP con 500 muestras. Calcula unos 30 min.
7. **Nocturno**: FID completo de 10k, HPSv2 y Elo.

## Fórmulas
type: concepts
from: phases/08-generative-ai/14-evaluation-fid-clip-score/docs/en.md, phases/06-speech-and-audio/17-audio-evaluation-metrics/docs/en.md, phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified/docs/en.md

- **FID**: $\lVert \mu_r - \mu_g \rVert^2 + \mathrm{Tr}(\Sigma_r + \Sigma_g - 2 (\Sigma_r \Sigma_g)^{0.5})$
- **Puntuación CLIP**: similitud coseno entre `CLIP_image(x_gen)` y `CLIP_text(prompt)`.
- **Elo esperado**: $E_a = 1 / (1 + 10^{(r_b - r_a)/400})$
- **Actualización de Elo**: $r_a \leftarrow r_a + k (s_a - E_a)$. B se mueve la misma cantidad en el sentido opuesto.
- **WER**: $(S + D + I) / N$ tras normalización. CER usa caracteres.
- **DER**: (FA + Miss + Confusion) / tiempo total del hablante.
- **EER**: el umbral donde FAR iguala FRR.
- **Ratio de máscara de Show-o**: $\cos\left(\frac{\pi t}{2T}\right)$, de 1.0 en el paso 0 a 0 en el paso T.

## Métricas de imagen en el código
type: annotated-code
lang: python
from: phases/08-generative-ai/14-evaluation-fid-clip-score/code/main.py

```python
mu_r = mean_vec(real_features)
mu_g = mean_vec(gen_features)
cov_r = covariance(real_features, mu_r)
mean_sq = sum((a - b) ** 2 for a, b in zip(mu_r, mu_g))
sqrt_prod = jacobi_sqrt(prod)                    # raíz cuadrada de la matriz
return mean_sq + trace(cov_r) + trace(cov_g) - 2 * trace(sqrt_prod)
score = clip_like(image, prompt)                 # coseno, cuanto mayor, mejor
expected_a = 1 / (1 + 10 ** ((r_b - r_a) / 400))
actual_a = 1.0 if winner == "a" else 0.0
delta = k * (actual_a - expected_a)              # k=32
return r_a + delta, r_b - delta
```

## Métricas de audio en el código
type: annotated-code
lang: python
from: phases/06-speech-and-audio/17-audio-evaluation-metrics/docs/en.md

```python
transform = Compose([ToLowerCase(), RemovePunctuation(), Strip()])
score = wer(truth="<ref>", hypothesis="<hyp>",
            truth_transform=transform, hypothesis_transform=transform)
sv = EncoderClassifier.from_hparams("speechbrain/spkrec-ecapa-voxceleb")
emb_ref = sv.encode_batch(load_wav("reference.wav"))
emb_clone = sv.encode_batch(load_wav("cloned.wav"))
secs = torch.nn.functional.cosine_similarity(emb_ref, emb_clone, dim=-1).item()
fad = FrechetAudioDistance()
score = fad.get_fad_score("generated_folder/", "reference_folder/")
```

## Funciones de métrica
type: task-table
from: phases/08-generative-ai/14-evaluation-fid-clip-score/code/main.py, phases/06-speech-and-audio/17-audio-evaluation-metrics/code/main.py, phases/06-speech-and-audio/17-audio-evaluation-metrics/docs/en.md

| Tarea | Código |
|---|---|
| FID de imagen | `fid(real_features, gen_features)` |
| Elo desde un par | `elo_update(r_a, r_b, winner, k=32)` |
| Tasa de error de palabras | `wer(ref, hyp)` |
| Tasa de error de caracteres | `cer(ref, hyp)` |
| Tasa de error igual | `eer_from_scores(same, diff)` |
| Distancia con forma de FAD | `embedding_fad_like(real_embeds, fake_embeds)` |
| Exactitud de opción múltiple | `mmau_accuracy(predictions, golds)` |
| WER de ida y vuelta TTS | `ttr_wer(tts_model, asr_model, texts)` |

## Métricas de imagen, lado a lado
type: comparison
from: phases/08-generative-ai/14-evaluation-fid-clip-score/docs/en.md
span: 2

| Factor | FID | Puntuación CLIP | CMMD | Preferencia humana |
|---|---|---|---|---|
| Mide | calidad de muestra | adherencia al prompt | calidad, diferencias sutiles | preferencia general |
| Características | Inception-v3, 2048-D | CLIP de imagen y texto | CLIP | humanos o un juez LLM |
| Mínimo | 10k vs real reservado | 30k | 5k | 200 pares ciegos |
| Punto débil | N chico, dominios lejos de ImageNet | composición débil, prompts cortos | sin cobertura | varianza del juez, elección del prompt |

## Costo de muestreo de modelos unificados
type: comparison
from: phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified/docs/en.md

| Factor | Chameleon, Emu3 | Transfusion | Show-o |
|---|---|---|---|
| Decodificación | tokens autorregresivos | difusión continua | difusión discreta enmascarada |
| Pasos | 1024-4096 pasadas | ~20 | ~16 |
| Por paso | un token | pasada completa del transformer | se fijan los K mejores tokens |

## Números de audio a batir
type: concepts
from: phases/06-speech-and-audio/17-audio-evaluation-metrics/docs/en.md

- **WER**: bajo 5% es paridad humana en habla leída.
- **UTMOS**: correlaciona ~0.9 con el MOS humano. F5-TTS 3.95, verdad de referencia 4.08.
- **SECS**: sobre 0.75 es un clon reconocible.
- **CLAP**: sobre 0.3 es un alineamiento texto-audio razonable.
- **EER**: ECAPA en VoxCeleb1-O da 0.87%.
- **FAD**: MusicGen-small en MusicCaps 4.5. Menor es mejor.
- **MMAU-Pro**: la probabilidad aleatoria es 25% en 4 opciones.
- **Barge-in**: objetivo bajo 150 ms.

## Valores por defecto
type: defaults
from: phases/08-generative-ai/14-evaluation-fid-clip-score/docs/en.md, phases/08-generative-ai/14-evaluation-fid-clip-score/code/main.py, phases/06-speech-and-audio/17-audio-evaluation-metrics/docs/en.md, phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `k` de Elo | 32 | `elo_update` |
| Rating inicial de Elo | 1000 | Ambos modelos |
| Muestras de FID | 10k | El FID de bajo N no es confiable |
| Muestras para CLIP | 30k | Calcula la media |
| Entrada de Inception | 299×299 | Igualar resoluciones |
| Escuchadores MOS | 20+ | 100+ muestras por modelo |
| Pasos `T` de Show-o | 8 | Schedule coseno |
| Piso del ratio de retención | 0.15 | `keep_ratio` por paso |

## Solución de problemas
type: troubleshooting
from: phases/08-generative-ai/14-evaluation-fid-clip-score/docs/en.md, phases/06-speech-and-audio/17-audio-evaluation-metrics/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| FID bajo con pocas muestras | Un N chico subestima la covarianza | Usa N de 10k o más |
| FID sin sentido en caras o arte | Inception entrenado en ImageNet | Extractor de dominio, por ejemplo FD-DINO |
| El FID cambia entre resoluciones | Redimensiona a 299×299 | Compara a resolución igualada |
| Mejora la puntuación CLIP, no las imágenes | "high quality, 4k, masterpiece" | Verifica la correspondencia y la saturación |
| Elo incoherente | Los modelos ya vieron los prompts | Reserva algunos para evaluar |
| Un 5% de WER oculta un 30% por acento | WER agregado | Desglosa por grupo demográfico |
| Mal UTMOS en audio clonado | Entrenado con habla limpia | Usa un panel MOS de dominio |
| FAD no comparable | Distintos sets de referencia | Mismo set de referencia para todos los modelos |

## Reglas
type: tips
from: phases/08-generative-ai/14-evaluation-fid-clip-score/docs/en.md, phases/06-speech-and-audio/17-audio-evaluation-metrics/docs/en.md

- Normaliza el texto antes del WER. Reporta la regla de normalización.
- Reporta distribuciones. P50/P95/P99 para latencia, por clase, por categoría.
- Usa una prueba pública y otra interna con datos reservados.
- Guarda en caché las características de los datos reales en un archivo `.npz`.
- Genera evaluaciones en lote con `num_images_per_prompt=8`.
- Usa tres métricas que coincidan, más una revisión cualitativa.

## Preguntas
type: qa
from: phases/08-generative-ai/14-evaluation-fid-clip-score/docs/en.md, phases/06-speech-and-audio/17-audio-evaluation-metrics/docs/en.md, phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified/docs/en.md

- **¿Por qué CMMD?** Usa características de CLIP y MMD. Es menos sesgado y no asume gaussianidad.
- **¿SECS alto, MOS bajo?** El timbre es correcto pero la voz no es natural.
- **¿EER o minDCF?** minDCF es más relevante para producción. Pondera el costo en un punto de operación.
- **¿Cuánto tardan 10k muestras de SDXL?** Unas 11 horas en una L4 si procesas una solicitud a la vez.
- **¿Por qué Show-o hace inpaint gratis?** Su entrenamiento predice tokens enmascarados.