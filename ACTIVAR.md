# Activar Mini Car Collection

El proyecto está **preparado**: tiene su carpeta, su contrato, su plan y su estado, pero no produce solo. Para que produzca solo hay que cumplir esta lista. Lo marcado (Miguel) o (Nacho) solo lo puede hacer esa persona.

## Requisitos

### Decisiones y tareas de las personas
- [ ] (Miguel) **T-5008 es una decisión, no una tarea.** Conviene pasarla a dos archivos en `estado/decisiones/pendiente/`: D-5000, cómo se cierra el trato sin pasarela (`docs/hoja-de-ruta.md` §5), y D-5001, si se muestran anuncios de eBay (§7). Ojo: la app ya tiene tratos guiados (fase 1 de la hoja de ruta), así que la primera quizá ya esté decidida de hecho.
- [ ] (Miguel) Tareas del §6 del plan (`estado/para_miguel.csv`). Ninguna bloquea la fase A, la actual. Bloquean más adelante:
  - C1 y C4 (3D): T-5000 (sesión en Hugging Face) y T-5001 (licencia de DINOv3). C2: T-5002 (vistas de cuatro coches).
  - B16 (publicación) y B8 (recuperar la contraseña): T-5003 (alojamiento y dominio), T-5004 (correo) y T-5005 (datos del titular; sin abogado desde el 9/12).
  - Fase D (pagos): T-5006 (alta fiscal y pasarela). E2 y E3 (tiendas): T-5007 (cuentas de desarrollador).
- [ ] (Miguel y Nacho) **Papel de Nacho.** El plan no le asigna tareas ni decisiones. Falta decir qué hace, qué puede aprobar y cómo le llega lo suyo. Los acuerdos entre socios se guardan aquí, no en otra carpeta.
- [ ] (Miguel) Objetivos de las métricas de `proyecto.yaml` (hoy todos `null`).
- [ ] (Miguel) Acciones: N1 ninguna; N2 publicar, altas y contactar usuarios; N3 pagos, dominios y alta de empresa. Aprobar o cambiar.

### Calidad
- [x] 5 casos en `pruebas/casos/` (P-01 a P-05), escritos a partir de las auditorías y el plan.
- [ ] (Miguel) Validar los 5 casos (hoy dicen «sin validar por Miguel») y hacer un `/probar`.
- [x] `investigacion.md` escrito.
- [x] Guardia probada el 2026-12-05: escribir fuera sale 2 (bloqueado), escribir dentro sale 0.
- [ ] Prueba de exportabilidad: copiada a una carpeta temporal fuera de `sistema`, `/resumen` genera un `resumen.json` válido sin rutas `..\`.

### Herramientas
- [x] (Miguel, 2026-12-05: abierto solo el navegador de vista previa; `mcp__*` pasa a una lista de denegados servidor a servidor. Falta comprobarlo con `/mcp` en una sesión de esta carpeta. Un conector que se instale después no está en la lista: hay que añadirlo) **Navegador de vista previa.** `.claude/settings.json` niega todos los MCP (`mcp__*`), también el navegador de la app (`mcp__Claude_Browser__*`). Sin él no se pueden recorrer pantallas ni medir el móvil (A2, A3, A8, A11 y los casos P-01 a P-04). Se activa según `_base/README.md` («Activar conectores»): cambiar `mcp__*` por una lista servidor a servidor y comprobarlo con `/mcp`.
- [ ] (Miguel) **Rehacer `tools/3d/.venv`.** Se copió de `C:\Users\Miguel\proyectos\hotwheels`. Comprobado el 2026-12-05:
  - `python.exe` funciona desde la ruta nueva.
  - Los ejecutables (`hf.exe`, `pip.exe`…) apuntan a la ruta vieja.
  - El paquete `idol` está instalado en modo editable desde la carpeta vieja: hoy se carga el código de la copia vieja, y en cuanto se archive dejará de importarse.

  Arreglo rápido, desde `C:\Users\Miguel\sistema\proyectos\hotwheels\tools\3d`:
  ```
  .venv\Scripts\python.exe -m pip install --no-deps --force-reinstall -e idol-sdk
  .venv\Scripts\python.exe -m pip install --no-deps --force-reinstall huggingface_hub==2.5.0
  .venv\Scripts\python.exe -c "import importlib.util as u; print(u.find_spec('idol').origin)"
  ```
  La última línea tiene que enseñar la ruta nueva. Si algo falla, recrear el entorno desde cero según `tools/3d/README.md` («Instalación desde cero») y añadir `pip install -e idol-sdk`.

### Para subir al panel
- [ ] **`equipo.md`** en la raíz, con el formato que lee la puerta (`business/puerta/README.md`):
  - Una tabla de papeles con las columnas **Papel, Misión, Agente, Cuándo, Revisa** (y «Entrega» si se quiere). Los agentes son los de `.claude/agents/` (`productor`, `revisor`, `investigador`). Si un papel enlaza un archivo de `roles/`, tiene que existir.
  - Una o varias tablas de pasos con las columnas **#, Paso, Quién** y dónde queda el resultado. Cada tabla es una etapa y toma el título de su sección.
  - Una sección cuyo título diga **«interviene Miguel»**, con una lista numerada o una tabla.
  - «Ritmo», opcional.
- [ ] `negocio_panel` en `proyecto.yaml` y, en `business`, `sube_al_panel: si` en `proyectos.csv`.
- [ ] `estado/tareas.md` solo apunta al plan. La puerta saca el detalle de cada línea de su sección en `tareas.md` (`## garaje164`). Decidir si se copian ahí las tareas abiertas del plan con `← siguiente`, o si la línea sube sin detalle.

## Puesta en marcha
1. `proyecto.yaml`: `estado: activo` y `ciclo.programado` con una hora que no se solape con las tareas de `business` ni con otras empresas.
2. Tarea programada de escritorio con carpeta en `C:\Users\Miguel\sistema\proyectos\hotwheels` y el prompt «Ejecuta /ciclo» (con el OK de Miguel).
3. En `business`: el proyecto pasa a `activo` en `proyectos.csv` (y en `negocios/negocios.csv` si sube al panel).
4. Primer ciclo vigilado: Miguel lee el informe del día en `informes/`.

## Notas
- `public/hero3d/` no está en git: Miguel decide si se versiona.
- La copia vieja (`C:\Users\Miguel\proyectos\hotwheels`) se va a archivar. Antes, rehacer `tools/3d/.venv` (arriba).
