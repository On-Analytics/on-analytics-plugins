---
name: instalar
description: Instala o actualiza la página «Radar de Licitaciones», un artefacto privado de claude.ai, en la cuenta del usuario. Úsala cuando el usuario pida instalar, abrir, encontrar o actualizar su radar de licitaciones o la página del radar, o cuando las skills radar, seguimiento o perfil de este plugin no encuentren la página. No crea radares; eso lo hace la skill radar.
---

# Instalar la página «Radar de Licitaciones»

La página es un artefacto privado de claude.ai con base de datos. Muestra los radares de licitaciones del usuario y los procesos que sigue. **No consulta SECOP**: la llenan las skills `radar`, `seguimiento` y `perfil` de este plugin desde el chat.

## Qué necesitas

- La herramienta para publicar artefactos (`Artifact`). Si no está en este entorno, dile al usuario: «Aquí no puedo publicar la página. Pídemelo desde Claude Code o desde la app de escritorio de Claude.» y detente. No pegues el HTML en el chat ni lo publiques por otro medio.
- El archivo `assets/pagina.html`, junto a este SKILL.md. En Claude Code y Cowork está en `${CLAUDE_SKILL_DIR}/assets/pagina.html`.

## Cómo se ve

La página trae el diseño de On Analytics: un solo tema oscuro y cálido (no sigue el tema del visor), titulares en Cormorant Garamond, texto en Karla (las dos desde Google Fonts, con tipos de respaldo), un único acento naranja y bordes casi rectos, sin sombras. Está dentro de `pagina.html`: no hay nada que instalar aparte ni que configurar.

## Pasos

1. **Busca si ya existe.** Lista los artefactos del usuario (`action: "list"`, `scope: "mine"`, `limit: 100`) y busca el título exacto «Radar de Licitaciones».
   - **Una:** es una actualización. Ve al paso 3.
   - **Varias:** muestra la lista con su fecha y pregunta cuál usar. No crees otra.
   - **Ninguna:** es una instalación nueva. Ve al paso 2.

2. **Instalación nueva.**
   1. Lee el archivo completo. Es obligatorio antes de publicar.
   2. Publica con:
      - `file_path`: el archivo. Si la herramienta no acepta publicar desde la carpeta del plugin, copia el archivo **sin cambios** a tu carpeta temporal y publica la copia.
      - `icon`: `"radar"`
      - `description`: `"Radares de licitaciones de SECOP y procesos que sigues, actualizados desde el chat con Claude."`
      - `capabilities`: exactamente `{"db": {"rules": [{"path": "", "read": "admin", "write": "admin"}]}}`
   3. No escribas nada en la base de datos. La página arranca vacía.

3. **Actualización.**
   1. Lee el artefacto publicado (`action: "read"` con su `url`).
   2. Compara la versión de la etiqueta `<meta name="radar-licitaciones-version" content="…">` del artefacto con la del archivo. Si son iguales, no publiques: di que ya está al día y da el enlace.
   3. Si son distintas, lee el archivo y publica con `url` = la del artefacto y `file_path` = el archivo. No pases `capabilities` ni `icon`, para que se conserven. La base de datos (radares, resultados, procesos y perfil) se conserva.

4. **Responde** con:
   - el enlace;
   - que la página es privada: solo el usuario la ve hasta que la comparta;
   - el siguiente paso: «dile a Claude *crea un radar de licitaciones*».

   Si te llamó otra skill del plugin (por ejemplo `radar`, al crear un radar), no respondas aparte: vuelve a esa tarea sin preguntar, y el enlace va en su respuesta final.

## Reglas

- Publica `pagina.html` tal cual. No le hagas cambios ni «mejoras», tampoco de colores, fuentes o tema: el diseño es parte del archivo.
- No publiques la página con otro título. Las skills `radar`, `seguimiento` y `perfil` la encuentran por el título. Si el usuario la renombró, pídele el enlace.
- No borres artefactos.
