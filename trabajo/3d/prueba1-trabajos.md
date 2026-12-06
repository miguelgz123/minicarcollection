# Prueba 1 del F50 en fal.ai (2026-12-06)

| # | Modelo | submission_key | request_id |
|---|---|---|---|
| 0 | fal-ai/hyper3d/rodin/v2.5 (5 vistas, Gen-2.5-High, PBR, 150K tri, HD) | f50-prueba1-rodin25-a7k2 | 01a24afb-8999-78f1-8a71-1fc60ad7d205 |
| 1 | fal-ai/hunyuan-3d/v3.1/pro/image-to-3d (6 vistas, PBR, 300K caras) | f50-prueba1-hunyuan31-b3m8 | 01a24afb-8a05-72b0-9a9f-6eed32596896 |
| 2 | tripo3d/h3.5/multiview-to-3d (4 vistas, detailed, PBR) | f50-prueba1-tripo35-c9q1 | 01a24afb-89fe-76c2-8e2b-88b8f93764f9 |
| 3 | fal-ai/meshy/v6/multi-image-to-3d (4 vistas, PBR, 100K) | f50-prueba1-meshy6-d4w7 | 01a24afb-89ff-7811-89d6-265cf96f0ee5 |
| 4 | fal-ai/trellis-2 (1 foto, 1536, textura 2K) | f50-prueba1-trellis2-e6r5 | 01a24afb-89fe-76c2-8e2b-88c24d85653d |

Entradas: `trabajo/3d/f50-entrada/` (vistas de `data/3d/refs/f50/` recortadas a 1024 px; la izquierda es la derecha reflejada). Cinco de las seis vistas las generó Gemini; la de tres cuartos delantera es la foto original.

# Prueba 2 (Tripo mejorado, 2026-12-06 15:05)

| # | Modelo | submission_key | request_id |
|---|---|---|---|
| 0 | tripo3d/h3.5/multiview-to-3d (4 vistas con escala común, `f50-entrada-v2/`, 300K caras) | f50-prueba2-tripo-mv-escala-k3p9 | 01a24bab-8e34-7911-a396-3d6fe0d02f9a |
| 1 | tripo3d/h3.5/image-to-3d (solo la foto real de tres cuartos, 300K caras) | f50-prueba2-tripo-foto-real-m7x2 | 01a24bab-8e36-7230-914a-37449c4cb441 |
