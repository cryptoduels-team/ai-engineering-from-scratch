---
id: vision-edge-deployment
title: Vision Pipelines and Edge Deployment
code: VP
subtitle: Mide, cuantiza y exporta un modelo de visión. Estima la velocidad de decodificación de un LLM en el dispositivo.
hue: 25
sources: phases/04-computer-vision/15-real-time-edge, phases/04-computer-vision/16-vision-pipeline-capstone, phases/17-infrastructure-and-production/12-edge-inference
source_hash: bbe79d292f291682
---

## Etapas del pipeline de visión
type: architecture
from: phases/04-computer-vision/16-vision-pipeline-capstone/docs/en.md

```arch
node | req | 1,1 | Solicitud HTTP | bytes de imagen | client
node | load | 2,1 | Decodificación | preprocesamiento | process
node | det | 3,1 | Detector | YOLO o Mask R-CNN | gpu
node | crop | 4,1 | Recorte y ajuste | por detección | process
node | cls | 4,2 | Clasificador | ConvNeXt-Tiny | gpu
node | agg | 3,2 | Agregación | detecciones y clases | process
node | schema | 2,2 | Pydantic | validación | process
node | resp | 1,2 | Respuesta JSON | | client
edge | req | load |
edge | load | det |
edge | det | crop |
edge | crop | cls |
edge | cls | agg |
edge | agg | schema |
edge | schema | resp |
```

## Tareas en código
type: task-table
from: phases/04-computer-vision/15-real-time-edge/docs/en.md, phases/04-computer-vision/15-real-time-edge/code/main.py, phases/04-computer-vision/16-vision-pipeline-capstone/code/main.py

| Tarea | Código |
|---|---|
| Percentiles de latencia | `measure_latency(model, input_shape)` |
| Contar parámetros | `parameter_count(model)` |
| Estimar FLOPs | `flops_estimate(model, input_shape)` |
| Cuantización INT8 estática | `quantise_ptq(model, calibration_loader)` |
| Exportar a ONNX | `export_onnx(model, sample_input)` |
| Comparar 4 arquitecturas base | `compare_backbones(resolution=160)` |
| Ejecutar el pipeline | `pipe.run(img, image_id="demo")` |
| Cronometrar cada etapa | `benchmark(pipe, num_runs=10)` |

## Medir latencia correctamente
type: annotated-code
lang: python
from: phases/04-computer-vision/15-real-time-edge/code/main.py, phases/04-computer-vision/15-real-time-edge/docs/en.md

```python
model = model.to(device).eval()
with torch.no_grad():
    for _ in range(warmup):                 # 5 en el código, 10 en la documentación
        model(x)
    torch.cuda.synchronize()                # antes y después, solo en cuda
    t0 = time.perf_counter()
    model(x)
    times.append((time.perf_counter() - t0) * 1000)  # milisegundos
times.sort()
p50 = times[len(times) // 2]
p95 = times[int(len(times) * 0.95)]         # informa de percentiles, no de la media
```

## Cuantizar y exportar
type: annotated-code
lang: python
from: phases/04-computer-vision/15-real-time-edge/docs/en.md

```python
import torch.ao.quantization as tq
model.qconfig = tq.get_default_qconfig(backend)  # backend="x86"
tq.prepare(model, inplace=True)                  # inserta observadores
for x, _ in calibration_loader:
    model(x)                                     # calibra con datos reales
tq.convert(model, inplace=True)                  # fusiona y cuantiza
torch.onnx.export(model, sample_input, path,
    input_names=["input"], output_names=["output"],
    dynamic_axes={"input": {0: "batch"}, "output": {0: "batch"}},  # cualquier tamaño de lote
    opset_version=17)                            # valor por defecto seguro en 2026
```

## Servir y ejecutar
type: command-table
from: phases/04-computer-vision/16-vision-pipeline-capstone/docs/en.md, phases/04-computer-vision/15-real-time-edge/docs/en.md, phases/04-computer-vision/15-real-time-edge/code/main.rs, phases/17-infrastructure-and-production/12-edge-inference/docs/en.md

| Comando | Qué hace |
|---|---|
| `uvicorn main:app --host 0.0.0.0 --port 8000` | Arranca el servicio FastAPI |
| `curl -F 'file=@dog.jpg' http://localhost:8000/detect` | Envía una subida de imagen |
| `rustc --edition 2021 -O code/main.rs` | Construye la prueba comparativa edge en Rust |
| `code/main.py` (lección 17.12) | Imprime los techos de decodificación por objetivo edge |
| `trtexec` | Números de la CLI independiente de TensorRT |
| `benchmark_app` | Números de la CLI independiente de OpenVINO |

## Disciplina de medición
type: flow
from: phases/04-computer-vision/15-real-time-edge/docs/en.md

1. **Calienta**: ejecuta 5-10 pasadas de avance de relleno. Ignóralas.
2. **Sincroniza**: llama `torch.cuda.synchronize()` antes y después del bloque cronometrado.
3. **Fija el tamaño de entrada**: usa la resolución de producción. 224x224 no es 512x512.
4. **Cronometra**: usa `time.perf_counter()` alrededor de cada pasada.
5. **Informa**: da p50, p95 y p99. La media esconde la cola.
6. **Decide**: usa FLOPs para la búsqueda de arquitectura. Usa la latencia en el dispositivo para enviar.

## Valores por defecto y números
type: defaults
from: phases/04-computer-vision/15-real-time-edge/docs/en.md, phases/04-computer-vision/15-real-time-edge/code/main.py, phases/04-computer-vision/16-vision-pipeline-capstone/docs/en.md, phases/04-computer-vision/16-vision-pipeline-capstone/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `opset_version` | 17 | Exportación ONNX |
| Bucle de latencia | `warmup=10, iters=50` | La documentación. El código usa 5 y 20 |
| `min_crop` | 32 | La documentación. El código usa 16. Las cajas menores se saltan el clasificador |
| Tamaño del recorte | 224 | La documentación. El código usa 64 |
| `backend` | x86 | configuración de cuantización de PTQ |
| Ventana de microlote | 20 ms | Recoge peticiones y luego las agrupa en lotes |
| Pérdida de exactitud INT8 | 0.1-1 | Puntos porcentuales con PTQ estático |
| Tiempos de etapa en CPU | 300-500 ms | Detección. El preprocesamiento son unos 3 ms |

## Objetivos edge y formatos
type: concepts
from: phases/17-infrastructure-and-production/12-edge-inference/docs/en.md

- **Apple ANE**: 38 TOPS, memoria unificada. Pesos INT4 + activaciones FP16 vía Core ML.
- **Qualcomm Hexagon**: 45 TOPS. QNN INT8 / INT4 vía los convertidores de AI Hub.
- **WebGPU / WebLLM**: Q4 MLC (`q4f16_1`) con `mlc_llm convert_weight`. GGUF no está soportado.
- **Jetson Orin Nano**: Q4 GGUF o TRT-LLM INT4. Ligado a memoria.
- **Jetson AGX / Thor**: NVFP4 + KV FP8 en la ruta Edge-LLM.
- **Entornos de ejecución de visión**: exporta PyTorch a ONNX y luego elige ONNX Runtime, TensorRT, Core ML o TFLite.

## El ancho de banda limita la decodificación
type: concepts
from: phases/17-infrastructure-and-production/12-edge-inference/docs/en.md, phases/17-infrastructure-and-production/12-edge-inference/code/main.py, phases/04-computer-vision/15-real-time-edge/docs/en.md

- **Techo**: $\text{tok/s} = \frac{\text{ancho de banda (GB/s)}}{\text{tamaño del modelo (GB)}}$. La decodificación lee todos los pesos por token.
- **Móvil**: 3.5 GB a 50 GB/s tardan 70 ms. El techo es ~14 tok/s.
- **Centro de datos**: la HBM3 a 3 TB/s despeja 3.5 GB en 1.2 ms. El techo es 830 tok/s.
- **Brecha**: el ancho de banda del centro de datos al edge es 30-50x.
- **Contexto en teléfono**: modelo de 4 GB + 2 GB de caché KV para 32K tokens con 8 GB de RAM = OOM. Mantén 4K-8K.
- **FLOPs de convolución**: $2 \, c_{in} \, c_{out} \, k_h \, k_w \, h \, w$ para una capa de convolución.
- **INT8**: el tamaño del modelo y el ancho de banda de memoria bajan 4x. El cómputo baja 2-4x.

## Solución de problemas
type: troubleshooting
from: phases/04-computer-vision/15-real-time-edge/docs/en.md, phases/04-computer-vision/16-vision-pipeline-capstone/docs/en.md, phases/17-infrastructure-and-production/12-edge-inference/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Las primeras mediciones son lentas | Cachés frías y compilación JIT | Calienta 5-10 pasadas |
| La latencia de GPU parece diminuta | Mides el despacho de núcleos | Sincroniza alrededor del bloque cronometrado |
| Los recortes vuelven vacíos | Cajas en (cx, cy, w, h) | Valida (x1, y1, x2, y2) con Pydantic |
| El recorte falla en el edge | Cajas fuera de límites | Limita al tamaño de la imagen |
| La subida corrupta da 500 | Sin comprobación de decodificación | Devuelve 400 con un error con nombre |
| La primera petición falla | El modelo carga tarde | Carga en el arranque del servicio |
| El teléfono hace OOM con contexto largo | Caché KV para 32K tokens | Mantén el contexto en 4K-8K |
| Pérdida de exactitud de PTQ demasiado alta | El PTQ estático no basta | Usa QAT con datos etiquetados |

## Abreviaturas
type: glossary
from: phases/04-computer-vision/15-real-time-edge/docs/en.md, phases/17-infrastructure-and-production/12-edge-inference/docs/en.md

- **PTQ**: cuantización posterior al entrenamiento. Cuantiza un modelo entrenado sin reentrenar.
- **QAT**: entrenamiento con conocimiento de cuantización. Mejor exactitud. Necesita datos etiquetados.
- **ONNX**: el formato de modelo neutro. Todo entorno de ejecución convencional lo lee.
- **FLOPs**: operaciones de punto flotante por pasada de avance. Un indicador aproximado de cómputo.
- **ANE**: motor neuronal de Apple. NPU en el dispositivo con memoria unificada.
- **QNN**: SDK de redes neuronales de Qualcomm. Da acceso a Hexagon.
- **Memoria unificada**: CPU y NPU ven la misma RAM. Sin sobrecoste de copia.

## Preguntas
type: qa
from: phases/04-computer-vision/15-real-time-edge/docs/en.md, phases/04-computer-vision/16-vision-pipeline-capstone/docs/en.md, phases/17-infrastructure-and-production/12-edge-inference/docs/en.md

- **¿Qué modelo para menos de 3M parámetros?** MobileNetV3-Small. Compila en todas partes.
- **¿Qué modelo para 10-20M parámetros?** ConvNeXt-Tiny. Se lleva bien con la CPU.
- **¿Por qué más FLOPs puede correr más rápido?** Las convoluciones en profundidad compilan bien. Las convoluciones grandes 7x7 no.
- **¿A dónde va la latencia del pipeline?** Al preprocesamiento en CPU. El detector toma el 70-90% del tiempo de GPU.
- **¿Por qué la decodificación edge es lenta?** La decodificación está limitada por memoria. El cómputo es secundario.

## Consejos
type: tips
from: phases/04-computer-vision/15-real-time-edge/docs/en.md, phases/04-computer-vision/16-vision-pipeline-capstone/docs/en.md

- Cuantiza cada modelo edge a INT8 salvo que tengas una razón específica.
- Mide cada celda de la tabla en el dispositivo objetivo, no en la estación de trabajo.
- Registra el nombre del modelo y el hash de los pesos en cada respuesta.
- Registra cada medición de etapa con un identificador de traza por petición.
- Si el clasificador hace timeout, devuelve detecciones sin clasificaciones.