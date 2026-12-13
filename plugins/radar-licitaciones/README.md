# Radar de Licitaciones

Plugin de On Analytics para encontrar licitaciones abiertas de SECOP (contratación pública de Colombia) y seguirlas desde el chat de Claude. Todo se pide en el chat; los resultados se ven en una página privada llamada «Radar de Licitaciones».

## Qué hace

- **Radar:** búsquedas guardadas de procesos abiertos. Claude lee la descripción de cada proceso, guarda los que encajan con lo que ofrece el usuario (con el porqué) y en cada actualización dice cuáles son nuevos.
- **Mis procesos:** procesos concretos que el usuario decide seguir. Claude los actualiza y dice qué cambió.
- **Perfil de la empresa:** qué ofrece, dónde trabaja, tamaño de contratos, experiencia y certificaciones. Se arma con lo que dice el usuario o con sus contratos en SECOP (por NIT). Sirve para buscar mejor y ordenar resultados; no filtra por requisitos ni afirma que la empresa los cumpla.

## Qué ejecuta, envía y consulta

Este plugin no incluye código ejecutable propio: no hay hooks, scripts ni paquetes que se instalen. Solo trae instrucciones para Claude (skills), un agente y una página HTML.

- **Servidor SECOP-Analista** (`https://secop-analista.onanalytics.co/mcp`, declarado en `.mcp.json`). Es de On Analytics y solo consulta datos abiertos de contratación pública: procesos abiertos, detalle de procesos y contratos. Claude envía los filtros de la búsqueda (departamento, valor, modalidad) y, si el usuario lo pide, un NIT o el id de un proceso. Para usarlo, el usuario inicia sesión una vez con su correo (el inicio de sesión lo gestiona WorkOS) y el servidor, alojado en Railway, guarda su correo, su plan y un registro de las herramientas que usa, y envía un correo de bienvenida (con Resend). El registro técnico del servidor guarda el nombre de la herramienta y de sus parámetros, sin los valores de la consulta. Hoy el servicio es gratis. El plugin no pide ni guarda contraseñas. La política de privacidad está en https://onanalytics.co/secop/privacidad/.
- **Página «Radar de Licitaciones».** La skill `instalar` publica `skills/instalar/assets/pagina.html` como artefacto privado en la cuenta de claude.ai del usuario. La página no hace consultas a SECOP ni a ningún otro servicio: solo lee la base de datos del artefacto. En esa base, Claude guarda los radares, los procesos que encajan, la lista de procesos seguidos y el perfil de la empresa. Lo único que escribe la página es seguir o dejar de seguir un proceso.
- **Agente `lector-procesos`.** En Claude Code y Cowork, la skill `radar` reparte la lectura de procesos entre varios subagentes. Cada uno consulta el mismo servidor SECOP-Analista y devuelve los procesos que encajan. No tiene otro destino de datos.
- **Lo que no hace:** no envía datos a otros servidores, no lee archivos ni credenciales del equipo del usuario, no cambia permisos de Claude y no guarda nada fuera de la página del usuario. Los datos que sí guarda el servidor son los de arriba: el correo de inicio de sesión y el registro de consultas.

## Instalar

En Claude Desktop o claude.ai: Plugins → Añadir → **Añadir marketplace**, y pega `https://github.com/On-Analytics/on-analytics-plugins`.

En Claude Code:

```
/plugin marketplace add On-Analytics/on-analytics-plugins
/plugin install radar-licitaciones@on-analytics
```

Luego pide, por ejemplo: «instala mi radar de licitaciones», «busca licitaciones de software en Antioquia» o «qué hay nuevo en mis radares».

## Contenido

| Pieza | Qué hace |
|---|---|
| `skills/instalar` | Publica o actualiza la página en la cuenta del usuario. |
| `skills/radar` | Crea, cambia, borra, lista y actualiza radares; responde qué hay nuevo. |
| `skills/seguimiento` | Agrega o quita procesos seguidos y los actualiza. |
| `skills/perfil` | Crea, muestra o cambia el perfil de la empresa. |
| `skills/aviso` | Para una alerta programada: actualiza los radares y envía por correo solo los procesos nuevos. Necesita el conector de Gmail. |
| `agents/lector-procesos` | Lee una parte de los procesos abiertos y devuelve los que encajan. |
| `.mcp.json` | Conector SECOP-Analista. |

## Límites

Los datos vienen de los datos abiertos del Estado y tienen una ventana temporal: que un proceso no aparezca no significa que no exista. Claude no ve los pliegos, así que nunca asegura que una empresa cumpla los requisitos de un proceso. Cada proceso trae el enlace al portal oficial para verificarlo.

## Privacidad

Qué datos guarda el servidor, para qué y por cuánto tiempo: https://onanalytics.co/secop/privacidad/

## Licencia

MIT. Ver `LICENSE` en la raíz del repositorio.
