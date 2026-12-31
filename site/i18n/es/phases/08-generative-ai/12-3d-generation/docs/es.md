# Generación 3D

> El 3D es la modalidad donde el aprovechamiento de 2D a 3D es más fuerte. El avance de 2023 fue 3D Gaussian Splatting. El impulso generativo de 2024-2026 superpone difusión multivista + reconstrucción 3D para producir objetos y escenas a partir de un único prompt o una sola foto.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 4 (Visión), Fase 8 · 07 (Latent Diffusion)
**Tiempo:** ~45 minutos

## El problema

El contenido 3D duele:

- **Representación.** Mallas, nubes de puntos, rejillas de vóxeles, campos de distancia firmada (SDF), campos de radiación neural (NeRF), gaussianas 3D. Cada una tiene sus compromisos.
- **Escasez de datos.** ImageNet tiene 14M de imágenes. El mayor conjunto de datos 3D limpio (Objaverse-XL, 2023) tiene ~10M de objetos, la mayoría de baja calidad.
- **Memoria.** Una rejilla de vóxeles de 512³ son 128M de vóxeles; un NeRF de escena útil necesita 1M de muestras por rayo. Generar es más difícil que reconstruir.
- **Supervisión.** Para una imagen 2D tienes los píxeles. Para 3D normalmente tienes un puñado de vistas 2D y tienes que elevarlas a 3D.

El stack de 2026 separa los dos problemas. Primero, genera *imágenes 2D multivista* con un modelo de difusión. Segundo, ajusta una *representación 3D* (normalmente gaussian splatting) a esas imágenes.

## El concepto

![Generación 3D: difusión desde varias vistas y reconstrucción tridimensional](../assets/3d-generation.svg)

### Representación: 3D Gaussian Splatting (Kerbl et al., 2023)

Representa una escena como una nube de ~1M de gaussianas 3D. Cada una tiene 59 parámetros: posición (3), covarianza (6, o cuaternión 4 + escala 3), opacidad (1), color en armónicos esféricos (48 en grado 3, 3 en grado 0).

Renderizar = proyección + alpha-compositing. Rápido (~100 fps a 1080p en una 4090). Diferenciable. Se ajusta por descenso de gradiente contra fotos reales. Una escena se ajusta en 5-30 minutos en una GPU de consumo.

Dos innovaciones de 2023-2024 por encima:
- **Splats gaussianos generativos.** Modelos como LGM, LRM, InstantMesh predicen una nube gaussiana directamente a partir de una o pocas imágenes.
- **4D Gaussian Splatting.** Gaussianas con desplazamientos por frame para escenas dinámicas.

### Difusión multivista

Haz un ajuste fino de un modelo de difusión de imágenes preentrenado para generar múltiples vistas consistentes del mismo objeto a partir de un prompt de texto o de una única imagen. Zero123 (Liu et al., 2023), MVDream (Shi et al., 2023), SV3D (Stability, 2024), CAT3D (Google, 2024). Normalmente generan de 4 a 16 vistas alrededor del objeto, elevadas a 3D mediante gaussian splatting o NeRF.

### Pipelines de texto-a-3D

| Modelo | Entrada | Salida | Tiempo |
|-------|-------|--------|------|
| DreamFusion (2022) | texto | NeRF vía SDS | ~1 hora por recurso |
| Magic3D | texto | malla + textura | ~40 min |
| Shap-E (OpenAI, 2023) | texto | 3D implícito | ~1 min |
| SJC / ProlificDreamer | texto | NeRF / malla | ~30 min |
| LRM (Meta, 2023) | imagen | triplane | ~5 s |
| InstantMesh (2024) | imagen | malla | ~10 s |
| SV3D (Stability, 2024) | imagen | nuevas vistas | ~2 min |
| CAT3D (Google, 2024) | 1-64 imágenes | NeRF 3D | ~1 min |
| TripoSR (2024) | imagen | malla | ~1 s |
| Meshy 4 (2025) | texto + imagen | malla PBR | ~30 s |
| Rodin Gen-1.5 (2025) | texto + imagen | malla PBR | ~60 s |
| Tencent Hunyuan3D 2.0 (2025) | imagen | malla | ~30 s |

Dirección en 2025-2026: modelos directos de texto-a-malla con materiales PBR aptos para motores de juego. El paso intermedio de difusión multivista sigue siendo la receta con mejor rendimiento para objetos generales.

### NeRF (para contexto)

Neural Radiance Field (Mildenhall et al., 2020). Una MLP diminuta toma `(x, y, z, view direction)` y devuelve `(color, density)`. Se renderiza integrando a lo largo de los rayos. Supera en calidad a la síntesis de nuevas vistas basada en mallas, pero es 100-1000x más lenta al renderizar. Sustituida por el gaussian splatting en la mayoría de los usos en tiempo real, aunque sigue dominante en investigación.

```figure
v4-3d-multiview
```

## Constrúyelo

`code/main.py` implementa un ajuste 2D de «gaussian splatting» de juguete: representa una imagen sintética objetivo (un degradado suave) como una suma de splats gaussianos 2D. Optimiza posiciones, colores y covarianzas por descenso de gradiente para coincidir con el objetivo. Ves las dos operaciones centrales: render forward (splat + alpha-composite) y ajuste por descenso de gradiente.

### Paso 1: splat gaussiano 2D

```python
def gaussian_at(x, y, gaussian):
    px, py = gaussian["pos"]
    sigma = gaussian["sigma"]
    d2 = (x - px) ** 2 + (y - py) ** 2
    return math.exp(-d2 / (2 * sigma * sigma))
```

### Paso 2: renderizar sumando splats

```python
def render(image_size, gaussians):
    img = [[0.0] * image_size for _ in range(image_size)]
    for g in gaussians:
        for y in range(image_size):
            for x in range(image_size):
                img[y][x] += g["color"] * gaussian_at(x, y, g)
    return img
```

El gaussian splatting 3D real ordena las gaussianas por profundidad y hace alpha-compositing en ese orden. Nuestro juguete 2D simplemente suma.

### Paso 3: ajuste por descenso de gradiente

```python
for step in range(steps):
    pred = render(size, gaussians)
    loss = mse(pred, target)
    gradients = compute_grads(pred, target, gaussians)
    update(gaussians, gradients, lr)
```

## Errores comunes

- **Inconsistencia entre vistas.** Si generas 4 vistas de forma independiente y no coinciden sobre la estructura del objeto, el ajuste 3D queda borroso. Solución: difusión multivista con atención compartida.
- **Alucinación del lado oculto.** De una sola imagen a 3D hay que inventar el lado no visible. La calidad varía muchísimo.
- **Explosión de splats gaussianos.** El entrenamiento sin restricciones crece hasta 10M de splats y sobreajusta. Las heurísticas de densificación + poda (del paper original de 3D-GS) son esenciales.
- **Problemas de topología.** Las mallas procedentes de campos implícitos (SDF) suelen tener agujeros o autointersecciones. Pasa un remesher (p. ej., el voxel remesh de Blender) antes de lanzar.
- **Licencia de los datos de entrenamiento.** Objaverse tiene licencias mixtas; el uso comercial varía según el modelo.

## Úsalo

| Tarea | Elección para 2026 |
|------|-----------|
| Reconstrucción de escena desde fotos | Gaussian splatting (3DGS, Gsplat, Scaniverse) |
| Objeto texto-a-3D para juegos | Meshy 4 o Rodin Gen-1.5 (salida PBR) |
| Imagen-a-3D | Hunyuan3D 2.0, TripoSR, InstantMesh |
| Síntesis de nuevas vistas desde pocas imágenes | CAT3D, SV3D |
| Reconstrucción de escena dinámica | 4D Gaussian Splatting |
| Avatar / persona con ropa | Gaussian Avatar, HUGS |
| Investigación / SOTA | Lo que se haya publicado la semana pasada |

Para llevar 3D a producción en un pipeline de videojuegos o e-commerce: Meshy 4 o Rodin Gen-1.5 producen mallas PBR que entran directamente en Unity / Unreal.

## Lánzalo

Guarda `outputs/skill-3d-pipeline.md`. El skill recibe un brief 3D (entrada: texto / una imagen / pocas imágenes; salida: malla / splat / NeRF; uso: render / juego / VR) y devuelve: pipeline (difusión multivista + ajuste, o modelo directo de malla), modelo base, presupuesto de iteraciones, post-procesado de topología, canales de material necesarios.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py` con 4, 16 y 64 gaussianas. Reporta el MSE final frente al objetivo.
2. **Medio.** Extiéndelo a gaussianas de color (RGB). Confirma que la reconstrucción coincide con el patrón de color objetivo.
3. **Difícil.** Con gsplat o Nerfstudio, reconstruye un objeto real a partir de una captura de 50 fotos. Reporta el tiempo de ajuste y el SSIM final en vistas reservadas.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| 3D Gaussian Splatting | "3DGS" | Escena como una nube de gaussianas 3D; render con alpha-composite diferenciable. |
| NeRF | "Neural radiance field" | MLP que devuelve color + densidad en un punto 3D; se renderiza integrando rayos. |
| Triplane | "Tres planos 2-D" | Factoriza el 3D en tres rejillas de features 2-D alineadas con los ejes; más barato que lo volumétrico. |
| SDS | "Score distillation sampling" | Entrena un modelo 3D usando el score de la difusión 2D como pseudogradiente. |
| Difusión multivista | "Muchas vistas a la vez" | Modelo de difusión que devuelve un batch de vistas de cámara consistentes. |
| PBR | "Physically-based rendering" | Material con canales de albedo, roughness, metallic y normal. |
| Densificación | "Hacer crecer los splats" | Heurística de entrenamiento de 3DGS: dividir / clonar splats en regiones de gradiente alto. |

## Nota de producción: el 3D aún no tiene un sustrato común

A diferencia de la imagen (latent diffusion + DiT) y del vídeo (DiT espaciotemporal), el 3D no tiene un único runtime dominante en 2026. El árbol de decisión de producción se bifurca según la representación:

- **NeRF / triplane.** La inferencia es ray-marching + un forward de la MLP por muestra. Un render de 512² requiere millones de forward de la MLP. Agrupa las muestras de rayo de forma agresiva; aquí también aplica SDPA/xformers.
- **Difusión multivista + reconstrucción con LRM.** Pipeline de dos etapas. La etapa 1 (DiT multivista) es un servidor de difusión igual que la Lección 07. La etapa 2 (transformer LRM) es un único forward pass sobre las vistas. El perfil de latencia global es «difusión + one-shot»: elige las primitivas de serving de cada etapa en consecuencia.
- **SDS / DreamFusion.** Optimización por recurso, no inferencia. Construye jobs, no manejadores de peticiones.

Para la mayoría de productos de 2026, la respuesta correcta es «ejecutar un modelo de difusión multivista bajo demanda, reconstruir a 3DGS de forma asíncrona y servir el 3DGS para visualizarlo en tiempo real». Esto reparte la carga con limpieza entre un servidor de inferencia en GPU (rápido) y un optimizador offline (lento).

## Lectura adicional

- [Mildenhall et al. (2020). NeRF: Representing Scenes as Neural Radiance Fields](https://arxiv.org/abs/2003.08934) — NeRF.
- [Kerbl et al. (2023). 3D Gaussian Splatting for Real-Time Radiance Field Rendering](https://arxiv.org/abs/2308.04079) — 3DGS.
- [Poole et al. (2022). DreamFusion: Text-to-3D using 2D Diffusion](https://arxiv.org/abs/2209.14988) — SDS.
- [Liu et al. (2023). Zero-1-to-3: Zero-shot One Image to 3D Object](https://arxiv.org/abs/2303.11328) — Zero123.
- [Shi et al. (2023). MVDream](https://arxiv.org/abs/2308.16512) — difusión multivista.
- [Hong et al. (2023). LRM: Large Reconstruction Model for Single Image to 3D](https://arxiv.org/abs/2311.04400) — LRM.
- [Gao et al. (2024). CAT3D: Create Anything in 3D with Multi-View Diffusion Models](https://arxiv.org/abs/2405.10314) — CAT3D.
- [Stability AI (2024). Stable Video 3D (SV3D)](https://stability.ai/research/sv3d-novel-multi-view-synthesis-and-3d-generation-from-a-single-image-using-latent-video-diffusion) — SV3D.