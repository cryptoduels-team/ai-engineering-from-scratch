---
id: video-3d-generation
title: Video and 3D Generation
code: V3
subtitle: Video DiT patches and divided attention, world models, Gaussian splats, NeRF and multi-view 3D. Formulas and fixes.
hue: 170
sources: phases/08-generative-ai/10-video-generation, phases/08-generative-ai/12-3d-generation, phases/04-computer-vision/22-3d-gaussian-splatting, phases/04-computer-vision/28-world-models-video-diffusion
source_hash: 25b0ab34ed437c9b
---

## Pipeline de difusión de video
type: architecture
from: phases/08-generative-ai/10-video-generation/docs/en.md, phases/04-computer-vision/28-world-models-video-diffusion/docs/en.md

```arch
node | vid | 1,1 | Video | T frames | client
node | vae | 2,1 | 3D VAE | spatiotemporal compression | model
node | patch | 3,1 | Patchify | t_p, h_p, w_p patches | process
node | txt | 1,2 | Prompt | dense re-captions | client
node | te | 2,2 | Text encoder | T5-XXL | model
node | dit | 3,2 | Video DiT | 3D positions, divided attention | gpu
node | lat | 4,2 | Denoised latent | ε or v prediction | store
node | out | 4,1 | Frames | VAE decode | client
edge | vid | vae |
edge | vae | patch | latent
edge | patch | dit | tokens
edge | txt | te |
edge | te | dit | cross-attention
edge | dit | lat | each step
edge | lat | out |
```

## Renderizar y ajustar Gaussian splats
type: flow
from: phases/04-computer-vision/22-3d-gaussian-splatting/docs/en.md

1. **Proyectar**: mapea cada Gaussian 3D a 2D con las extrínsecas e intrínsecas de la cámara.
2. **Tile**: asigna cada Gaussian 2D a tiles de pantalla de 16x16.
3. **Ordenar**: ordena los Gaussians por profundidad en cada tile.
4. **Componer**: mezcla de delante hacia atrás en el color del píxel.
5. **Loss**: compara el render con la foto ground-truth.
6. **Backprop**: actualiza `(mu, q, s, alpha, c_lm)` por descenso de gradiente.
7. **Densificar**: clona los Gaussians pequeños y parte los grandes donde el gradiente es alto.
8. **Podar**: elimina Gaussians con opacidad baja. Entrena ~30 000 iteraciones.

## Fórmulas y números
type: concepts
from: phases/04-computer-vision/22-3d-gaussian-splatting/docs/en.md, phases/04-computer-vision/28-world-models-video-diffusion/docs/en.md, phases/08-generative-ai/10-video-generation/docs/en.md

- **Covarianza**: $\Sigma = R S S^T R^T$ desde el cuaternión y las escalas.
- **Proyección**: $\Sigma' = J W \Sigma W^T J^T$, una covarianza 2 × 2.
- **Composición**: $C = \sum_i \alpha_i T_i c_i$ con $T_i = \prod_{j < i} (1 - \alpha_j)$. NeRF usa la misma ecuación.
- **Color SH**: el grado L da $(L+1)^2$ términos por canal. El grado 3 da 16 términos.
- **Tamaño de Gaussian**: unos 60 floats. Cinco millones de Gaussians usan 240 MB.
- **Tokens de video**: $(T / P_t) \cdot (H / P_h) \cdot (W / P_w)$
- **Divided attention**: $(HW) \cdot T^2 + T \cdot (HW)^2$ en vez de $O((THW)^2)$.
- **Video crudo**: 10 s de 1080p a 24 fps son 240 frames, unos 1.5 GB.

## Video DiT diminuto
type: annotated-code
lang: python
from: phases/04-computer-vision/28-world-models-video-diffusion/code/main.py, phases/04-computer-vision/28-world-models-video-diffusion/docs/en.md

```python
vid = torch.randn(1, 4, 8, 16, 16)                # (N, C, T, H, W)
model = TinyVideoDiT(in_channels=4, dim=64, depth=2, heads=2)
out, grid = model(vid)                            # grid (4, 8, 8), out (1, 256, 32)
tokens, grid = self.patch(x)                      # Conv3d, stride equals kernel
xt = x.view(n, T, H * W, d).permute(0, 2, 1, 3).reshape(n * H * W, T, d)
a, _ = self.time_attn(self.ln1(xt), self.ln1(xt), self.ln1(xt), need_weights=False)
xs = xt.view(n, T, H * W, d).reshape(n * T, H * W, d)
a, _ = self.space_attn(self.ln2(xs), self.ln2(xs), self.ln2(xs), need_weights=False)
xs = xs + self.mlp(self.ln3(xs))                  # MLP after time and space
```

## Ajustar splats 2D a una imagen
type: annotated-code
lang: python
from: phases/04-computer-vision/22-3d-gaussian-splatting/docs/en.md, phases/04-computer-vision/22-3d-gaussian-splatting/code/main.py

```python
model = Splats2D(num_splats=64, image_size=64)
opt = torch.optim.Adam(model.parameters(), lr=0.05)
for step in range(200):
    pred = model((64, 64))                        # rasterise_2d inside
    loss = F.mse_loss(pred, target)
    opt.zero_grad(); loss.backward(); opt.step()
alphas = alphas.clamp(0.0, 0.99)                  # in rasterise_2d
order = torch.argsort(depths)                     # learned depth scalar in 2D
out = out + (T * a)[..., None] * colours_sorted[i][None, None, :]
T = T * (1.0 - a)                                 # transmittance
```

## Funciones en las lecciones
type: task-table
from: phases/04-computer-vision/28-world-models-video-diffusion/code/main.py, phases/04-computer-vision/28-world-models-video-diffusion/docs/en.md, phases/04-computer-vision/22-3d-gaussian-splatting/code/main.py, phases/08-generative-ai/10-video-generation/code/main.py

| Tarea | Código |
|---|---|
| Contar tokens de video | `count_tokens(T, H, W, p_t=2, p_h=8, p_w=8)` |
| Añadir posiciones 3D | `rope_3d(tokens, t_dim, h_dim, w_dim, grid)` |
| Bloque de tiempo y luego espacio | `DividedAttentionBlock(dim=64, heads=2)` |
| Patch más embed temporal | `patchify_with_pos(noisy)` |
| Medir flicker | `frame_deltas(clip)` |
| Densidad gaussiana | `eval_2d_gaussian(means, covs, points)` |
| Construir covarianzas | `R @ S @ R.transpose(-1, -2)` |
| Color dependiente de la vista | `eval_sh_degree_3(sh_coeffs, dirs)` |

## nerfstudio y exportación
type: command-table
from: phases/04-computer-vision/22-3d-gaussian-splatting/docs/en.md

| Comando | Qué hace |
|---|---|
| `pip install nerfstudio gsplat` | Instala el trainer y el rasterizador CUDA |
| `ns-download-data example` | Descarga los datos de ejemplo |
| `ns-train splatfacto --data path/to/data` | Entrena 3DGS. 10-30 minutos en una RTX 4090 |
| `.ply` | Nube gaussiana cruda. Portable, el archivo mayor |
| `.splat` | Formato cuantizado |
| `KHR_gaussian_splatting` | Estándar glTF, portable entre visores |
| `UsdVolParticleField3DGaussianSplat` | Schema OpenUSD 26.03 |

## Representaciones 3D lado a lado
type: comparison
from: phases/08-generative-ai/12-3d-generation/docs/en.md, phases/04-computer-vision/22-3d-gaussian-splatting/docs/en.md
span: 2

| Factor | NeRF | Gaussian splats 3D | Triplane | Mesh |
|---|---|---|---|---|
| Almacena | Pesos del MLP | Gaussians explícitos | tres grids 2-D de features | superficie más material PBR |
| Render | integración de rayos | rasterizar y alpha-componer | ray-marching más un MLP | game engine |
| Velocidad | 100-1000x más lento que el mesh | ~100 fps a 1080p en una 4090 | LRM da uno en ~5 s | TripoSR da uno en ~1 s |
| Edición | reentrenar | mueve un subconjunto de Gaussians | no cubierto | remeshea antes de enviar |

## Familias de world models
type: comparison
from: phases/04-computer-vision/28-world-models-video-diffusion/docs/en.md

| Factor | Generación de video | Condicionado a acción | World model de RL |
|---|---|---|---|
| Entrada | prompt de texto o imagen | frames pasados + acción | estado + acción |
| Salida | frames de video | frames siguientes | latent siguiente + reward |
| Dirigir a mitad del rollout | no | sí, acciones latentes | sí |
| Ejemplo | Sora 2 | Genie 3 | DreamerV3 |

## Valores por defecto en el código
type: defaults
from: phases/04-computer-vision/28-world-models-video-diffusion/code/main.py, phases/04-computer-vision/22-3d-gaussian-splatting/docs/en.md, phases/04-computer-vision/22-3d-gaussian-splatting/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `patch_t`, `patch_h`, `patch_w` | 2 | `VideoPatch3D` divide T, H y W por la mitad |
| `dim` | 64 | Anchura del token |
| `heads` | 2 | Cada atención del bloque |
| `p_h`, `p_w` en `count_tokens` | 8 | `p_t` es 2 |
| `num_splats` | 64 | `Splats2D` en el archivo de código |
| `lr` de Adam | 0.05 | El archivo de código usa 0.08 |
| Clamp de alpha | 0.99 | Límite superior por Gaussian |
| Gaussians iniciales | ~100k | Sembrados desde puntos SfM |

## Solución de problemas
type: troubleshooting
from: phases/08-generative-ai/10-video-generation/docs/en.md, phases/08-generative-ai/12-3d-generation/docs/en.md, phases/04-computer-vision/28-world-models-video-diffusion/code/main.py, phases/04-computer-vision/28-world-models-video-diffusion/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Los frames titilan | Cada frame muestreado solo | Acopla frames por atención o ruido compartido |
| Sin memoria | Atención 3D completa | Factorízala en espacial y temporal |
| Clips de más de 10 s derivan | Los errores se acumulan | Ventanas deslizantes y anclas de keyframe |
| Los objetos desaparecen o se funden | Sin modelo de objeto persistente | Corre chequeos de object permanence antes de enviar |
| Ajuste 3D borroso | Las vistas discrepan sobre la estructura | Difusión multi-vista con atención compartida |
| 10M splats, overfit | Sin control de densificar y podar | Usa heurísticas de densificación y pruning |
| El mesh tiene huecos | Topología del campo implícito | Corre un remesher antes de enviar |
| `ValueError` en `rope_3d` | `t_dim+h_dim+w_dim` no es D | Reparte D entre los tres ejes |

## Preguntas
type: qa
from: phases/04-computer-vision/22-3d-gaussian-splatting/docs/en.md, phases/08-generative-ai/10-video-generation/docs/en.md, phases/08-generative-ai/12-3d-generation/docs/en.md, phases/04-computer-vision/28-world-models-video-diffusion/docs/en.md

- **¿Por qué 3DGS reemplazó a NeRF?** Renderiza a 100+ fps, entrena en minutos y se edita directamente.
- **¿Por qué 3DGS iguala la calidad de NeRF?** Ambos integran la misma ecuación de campo de radiancia.
- **¿Qué limita a un video DiT en serve time?** El ancho de banda de memoria, no los FLOPs.
- **¿Qué mejoró más a Sora?** Unas 10x más de captions detallados.
- **¿Cómo funciona el stack 3D de 2026?** La difusión hace imágenes multi-vista. Luego sigue un ajuste 3D, a menudo splats.
- **¿Cómo se mide la calidad de video?** FVD para lo visual, CLIPScore por frame para la alineación con el prompt.