# On Analytics: plugins para Claude

Marketplace `on-analytics` de On Analytics (antes `on-analytics-secop`; se renombró el 2026-11-29 porque aquí irán todos los plugins, no solo los de SECOP). Hoy contiene un plugin: `radar-licitaciones` (versión en `plugins/radar-licitaciones/.claude-plugin/plugin.json`). Ver `README.md`.

## Decisiones (2026-11-28)

- Todo pasa por el chat. La página «Radar de Licitaciones» (`skills/instalar/assets/pagina.html`) **no consulta SECOP**: solo lee su base de datos de artefacto. Las skills la escriben.
- Los radares se crean, se cambian y se actualizan solo desde el chat (skill `radar`). La página no tiene formulario. Desde la página el usuario solo puede seguir o dejar de seguir un proceso; es su única escritura (`config/watchlist`). No hay botones de «marcar como visto».
- La primera versión incluye «Mis procesos» (skill `seguimiento`), con la misma lógica de comparación y freno de seguridad que la rutina del proyecto SECOP-Analista-Monitor.
- Sin duplicar plantillas: la skill `instalar` publica la página en la cuenta del usuario y la encuentra después por el título exacto «Radar de Licitaciones» (en claude.ai no hay `${CLAUDE_PLUGIN_DATA}`).
- El marketplace es nuevo a propósito. No mezclar con `secop-cc`, que es un experimento.
- `skills/*/references/esquema.md` es el contrato entre las skills y la página. Si cambia un campo, cambia también la página. Son dos copias idénticas (radar y seguimiento) para que cada skill se cargue sola: si cambias una, copia el archivo completo a la otra.
- Las skills fijan el objetivo («un radar que avise de lo que el usuario podría ofertar, sin ruido») y dejan que Claude juzgue, en vez de guiones de preguntas fijas. Claude propone ajustes al radar en la conversación cuando ve ruido; no hay botón de descartar.
- Visto y nuevo: un proceso del radar (o un cambio en «Mis procesos») es nuevo durante una sola actualización y pasa a visto en la siguiente, o antes si el usuario se lo pide a Claude. Solo Claude escribe `seen` y `lastSeen`. Cambiar un radar conserva `seen`.
- La fase sale normalizada del servidor (`fase`, con `fase_original`) en `procesos_abiertos` y `detalle_proceso`. Valores: Presentación de observaciones, Manifestación de interés o precalificación, Presentación de ofertas, Otra etapa. La página colorea por valor exacto.
- Un radar elige una `modalidad` o quita varias (`excluirModalidades`), no las dos.
- En la página: los nuevos van arriba y «Ya vistos» plegado; los cerrados se ocultan hasta la siguiente búsqueda. «Mis procesos» se agrupa por el radar de origen (campo `radar` de cada proceso seguido); un proceso sin estado propio muestra lo que trae su radar, sin escribirlo.

## Estado

- `claude plugin validate` pasa para el plugin y el marketplace.
- Probado en Claude Code siguiendo las skills a mano (sin instalar el plugin): instalar, crear y actualizar radares, seguir procesos. Falta probarlo instalado, y falta ver `seguimiento` detectar un cambio real (eventos, historial, freno de seguridad).
- Prueba instalado en Claude Code primero y después en Claude Desktop.
- Licencia MIT (`LICENSE` en la raíz, vale para todos los plugins; cada `plugin.json` declara `"license": "MIT"`). Para el directorio de Anthropic faltan ícono y `privacyPolicyUrl`.

## Pendientes

1. Probar: `/plugin marketplace add <ruta-a-este-repositorio>`, `/plugin install radar-licitaciones@on-analytics` (alcance de usuario), y en una sesión nueva: «instala mi radar de licitaciones», «crea un radar de licitaciones», «actualiza mi radar», «qué hay nuevo en mi radar», «sigue el proceso CO1.REQ…», «actualiza mis procesos».
2. Riesgo principal: en el chat de claude.ai o Desktop, no se sabe si la skill `instalar` puede publicar la página (los archivos de la skill quedan en el entorno de ejecución de código). Plan B: duplicar una plantilla pública.
3. Llevar a la skill `radar` la «Fase 0» de la skill de cuenta `licitaciones-secop`: sacar vocabulario real de los datos y validarlo con conteos antes de fijar las frases de un radar. Adaptarla a las herramientas actuales (`procesos_abiertos`, `buscar_procesos`).
4. La skill de cuenta `licitaciones-secop` se cruza con el radar («alerta de licitaciones», «qué hay nuevo»). El usuario la desactivará en claude.ai (Customize → Skills) mientras prueba; si al decir «crea un radar» se activa esa, ajustar las descripciones de las skills del plugin.
5. En Claude Code habrá dos servidores de SECOP con las mismas herramientas (`secop-colombia-prod` y el `secop-analista` del plugin). Vigilar que no confunda.
6. Idea, a decidir por el usuario: avisar por correo cuando haya varias actualizaciones seguidas, porque «nuevo» dura una sola actualización.

## Reglas al cambiar la página

- Sube la etiqueta `<meta name="radar-licitaciones-version">` de `pagina.html` y `version` en `plugin.json` juntas. La skill `instalar` compara la etiqueta para saber si debe republicar.
- La página no declara `mcp`, solo `db` con reglas `{"path": "", "read": "admin", "write": "admin"}`.
- Este repositorio se publicará en GitHub. No pongas aquí correos, ids de cuentas ni enlaces privados de artefactos.
