# On Analytics: plugins para Claude

Marketplace `on-analytics`. Cada plugin vive en `plugins/<nombre>/`. Hoy hay uno: `radar-licitaciones` (versión en su `plugin.json`). Ver `README.md`.

## radar-licitaciones

Radares de procesos abiertos de SECOP y seguimiento de procesos, en una página privada («Radar de Licitaciones») que Claude crea y actualiza desde el chat. Skills: `instalar`, `radar`, `seguimiento`, `perfil`. Conector: `.mcp.json`.

### Cómo está hecho

- **Todo pasa por el chat.** La página (`skills/instalar/assets/pagina.html`) no consulta SECOP: solo lee su base de datos de artefacto, que escriben las skills. Los radares se crean, cambian y actualizan solo desde el chat.
- **La página casi no escribe.** Su única escritura es seguir o dejar de seguir un proceso (`config/watchlist`). No tiene formulario ni botones de «marcar como visto» ni de descartar.
- **Instalación sin plantillas duplicadas.** La skill `instalar` publica la página en la cuenta del usuario y la encuentra después por el título exacto «Radar de Licitaciones».
- **El esquema es el contrato.** `skills/*/references/esquema.md` define los campos entre skills y página. Son tres copias idénticas (radar, seguimiento y perfil) para que cada skill se cargue sola: si cambias una, copia el archivo completo a las otras, y si cambia un campo que la página muestra, cambia también la página.
- **Las skills fijan objetivos, no guiones.** Dicen qué se busca («un radar que avise de lo que el usuario podría ofertar, sin ruido») y dejan que Claude juzgue. Claude propone ajustes al radar en la conversación cuando ve ruido.
- **El usuario ve resultados, no el proceso.** Claude busca, prueba y afina por su cuenta y no narra las pruebas ni el ruido descartado. Muestra una lista ordenada por lo que le sirve al usuario y pregunta solo lo que cambia el resultado. Instalar la página y guardar el radar son parte del flujo: no se piden aparte.
- **Visto y nuevo.** Al crear un radar, todo sale como nuevo: mostrar algo no lo marca como visto. Un proceso del radar, o un cambio en «Mis procesos», es nuevo durante una sola actualización y pasa a visto en la siguiente, o antes si el usuario se lo pide a Claude. «Mis procesos» solo tiene lo que el usuario eligió seguir. Solo Claude escribe `seen` y `lastSeen`. Cambiar un radar conserva `seen`.
- **Fase.** Sale normalizada del servidor (`fase`, con `fase_original`) en `procesos_abiertos` y `detalle_proceso`. Valores: Presentación de observaciones, Manifestación de interés o precalificación, Presentación de ofertas, Otra etapa. La página colorea por valor exacto.
- **Un radar lee, no busca por palabras.** Guarda su guía de lectura (`busco`: lo que hace el usuario, en sus palabras; `comoLoLlaman`: cómo lo suele llamar el Estado, guía y no filtro; `noCuenta`; `ejemplos`) y filtros fijos (departamentos, valor, modalidad), sin filtrar por tipo de contrato. Un radar puede tener varios departamentos (`departamentos`): Claude cuenta y lee cada uno en su llamada, porque el servidor acepta uno solo. Claude cuenta con `solo_resumen` y lee la descripción completa de cada proceso, por páginas de 50 con `desplazamiento` (el orden del servidor es fijo: cierre y luego id). Tope: 150 leyendo solo, 3.000 con lectores; si hay más, lee los publicados más recientemente, por semanas (`por_semana_de_publicacion` del resumen), sin preguntar. Guarda solo los que juzga `alta` o `media`, con un `motivo`. Nada de `frases_incluir`, `frases_excluir` ni `texto`, tampoco como respaldo. Al actualizar, lee solo lo publicado desde la última vez.
- **Lectores (subagentes).** El plugin trae el agente `lector-procesos` (`agents/lector-procesos.md`): lee una parte (unos filtros y un rango de desplazamiento, 150 procesos o menos), juzga cada proceso y devuelve solo los `alta` y `media` en JSON, con los ids que de verdad leyó. Donde hay subagentes (Claude Code y Cowork), la skill `radar` los lanza en un solo mensaje y sin segundo plano, espera a todos y solo entonces responde; el tope es 3.000. El chat de claude.ai y de Desktop ignora los agentes de un plugin: ahí Claude lee solo, con tope de 150, y si el usuario pidió todo el país le pregunta en qué departamentos concentrarse.
- **Juicio igual para todos.** La guía se escribe al crear o cambiar un radar y se usa tal cual al actualizar. Con ella y el perfil, Claude arma un bloque que copia idéntico a cada lector, sin indicaciones propias; el lector devuelve su `busco` y `ejemplos_recibidos` para comprobarlo. El criterio («otras palabras sí; suposiciones no») está igual en `skills/radar/SKILL.md` y en `agents/lector-procesos.md`, entre marcas `<!-- criterio -->`: si cambias uno, cambia el otro (`npm test` lo revisa).
- **Pregunta al principio, confirma, después reporta.** Una pregunta inicial (qué ofrece, dónde, y lo opcional) y una confirmación de qué se va a buscar (qué busca, qué no incluye, dónde, valor y tipo de proceso), solo al crear o cambiar un radar o en una búsqueda, nunca al actualizar; si el usuario corrige, Claude ajusta y lee sin volver a preguntar. Después, nada de preguntas, propuestas, explicaciones del sistema, narración ni descartados: una línea de cobertura por departamento y los procesos que encajan.
- **Perfil.** `perfil/empresa` es un solo documento con lo que ofrece la empresa. Lo escribe la skill `perfil`, y `radar` cuando aprende algo de la empresa al crear o cambiar un radar; la página no lo muestra. No es un requisito: nadie llena un formulario antes de ver licitaciones. Experiencia, certificaciones y capacidad no filtran, ordenan, y Claude nunca dice que el usuario cumple requisitos (no ve los pliegos). Cambiar el perfil no cambia radares: Claude propone el ajuste.
- **Modalidad.** Un radar elige una `modalidad` o quita varias (`excluirModalidades`), no las dos.
- **La página.** Cada proceso muestra su departamento, en el radar y en «Mis procesos». En el radar, los nuevos van arriba y «Ya vistos» plegado; los cerrados se ocultan hasta la siguiente búsqueda. «Mis procesos» se agrupa por el radar de origen (campo `radar` de cada proceso seguido); un proceso sin estado propio muestra lo que trae su radar, sin escribirlo.

### Reglas al cambiar la página

- Sube juntas la etiqueta `<meta name="radar-licitaciones-version">` de `pagina.html` y `version` en `plugin.json`. La skill `instalar` compara la etiqueta para saber si debe republicar.
- Sube la versión con **cualquier** cambio del plugin (skills, esquema, página), no solo de la página: la sincronización de los usuarios puede guiarse por el número de versión. `npm test` exige que las dos versiones coincidan.
- La página no declara `mcp`, solo `db` con reglas `{"path": "", "read": "admin", "write": "admin"}`.
- Corre `npm test` antes de publicar. Carga la página en jsdom con una base de datos falsa y revisa cada vista; una revisión de sintaxis no basta. Si cambias una vista o agregas un caso, agrega su prueba en `tests/`.

## Para todo el repositorio

- `claude plugin validate .` y `claude plugin validate ./plugins/<nombre>` deben pasar, y `npm test` también.
- `main` está protegida: todo cambio va por rama y PR, y el check `validar` (`.github/workflows/validar.yml`) debe pasar. Lo que llega a `main` se sincroniza solo a los usuarios que agregaron el marketplace.
- El repositorio es público: no pongas correos, ids de cuentas, rutas personales ni enlaces privados de artefactos. Las notas internas van en `CLAUDE.local.md`, que no se sube.
