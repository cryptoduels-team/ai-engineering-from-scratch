---
name: skill-3dgs-export-router
description: Elige el formato de exportación 3DGS correcto (.ply / .splat / glTF KHR_gaussian_splatting / USD) dado el visor o motor posterior
version: 1.0.0
phase: 4
lesson: 22
tags: [3d-gaussian-splatting, export, glTF, OpenUSD, pipeline]
---

# Enrutador de exportación 3DGS

Mapea un objetivo posterior al formato de archivo 3DGS correcto. Ahorra horas de depuración de "no carga".

## Cuándo usarlo

- Después de entrenar una escena 3DGS, antes de compartirla con un pipeline de contenido.
- Elegir entre formatos de grado investigación (.ply) y de grado producción (glTF / USD).
- Traspaso de pipeline: equipo de captura -> ingeniero 3DGS -> diseñador de juegos / artista VFX / desarrollador web.

## Entradas

- `target_engine`: unreal | unity | omniverse | blender | vision_pro | three_js | babylon_js | cesium | playcanvas | supersplat
- `priority`: portability | file_size | quality_preservation
- `include_sh_degree`: 0 | 1 | 2 | 3

## Decisión de formato

| Target | Recommended format | Why |
|--------|--------------------|-----|
| Unreal Engine (producción virtual) | Plugin de Volinga o glTF KHR_gaussian_splatting | Ruta nativa del SDK de Unreal |
| Unity (XR / juego) | .ply mediante el plugin Aras-P Unity-GaussianSplatting | Pipeline de Unity estándar en la comunidad |
| NVIDIA Omniverse, herramientas de Pixar | OpenUSD 26.03 (UsdVolParticleField3DGaussianSplat) | Tipo de prim nativo de USD |
| Apple Vision Pro | OpenUSD 26.03 | Nativo en visionOS 2.x |
| Blender | .ply + complemento KIRI Engine | El complemento comunitario lee splats crudos |
| Visor web Three.js | glTF KHR_gaussian_splatting o .splat | Estándar del navegador, funciona con `GaussianSplats3D` |
| Babylon.js V9+ | glTF KHR_gaussian_splatting | V9 añadió soporte nativo |
| Cesium (CesiumJS 1.139+, Cesium for Unreal 2.23+) | glTF KHR_gaussian_splatting | Soporte explícito ya publicado |
| PlayCanvas | .splat | Formato cuantizado nativo de PlayCanvas |
| SuperSplat (editor) | .ply o .splat | Importación + exportación |

## Compromisos de cuantización

- `.ply` a precisión completa: el archivo más grande, sin pérdida, cualquier visor.
- `.splat`: 4x-8x más pequeño, ligera pérdida de calidad en los coeficientes SH3, estándar del ecosistema PlayCanvas.
- glTF KHR: configurable mediante EXT_meshopt_compression; el más pequeño con la mayor compatibilidad.
- USD: comprimido por el empaquetado USDZ; el más pequeño para pipelines de Apple.

## Informe de salida

```
[export plan]
  target:         <engine>
  format:         <name>
  sh degree:      <0|1|2|3>
  compression:    <none|meshopt|quantisation|usdz>
  expected size:  <MB>
  compatible with: <list of viewers>

[pipeline]
  1. source: <.ply from training>
  2. optional: SuperSplat cleanup pass
  3. convert: <tool + CLI or API call>
  4. package: <.gltf / .glb / .usd / .usdz / .splat / .ply>
  5. validate: <viewer sanity check>
```

## Reglas

- Nunca elimines los coeficientes SH3 en silencio: cambia visiblemente los reflejos especulares.
- Si `priority == file_size`, recomienda `.splat` o glTF con meshopt; avisa de la pérdida de calidad.
- Para plataformas de Apple, prefiere USD / USDZ sobre glTF en 2026; USDZ tiene soporte de primera clase en visionOS.
- Si el soporte 3DGS del visor objetivo es preestándar (antes de febrero de 2026), recomienda `.ply` y el cargador propio del visor; el glTF estándar de Khronos aún no se reconocerá.
- Valida siempre el archivo exportado en al menos un visor antes de entregarlo; la corrupción silenciosa ocurre durante la cuantización.
