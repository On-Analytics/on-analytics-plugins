# On Analytics: plugins para Claude

Marketplace de plugins de On Analytics (`on-analytics`). Cada plugin vive en `plugins/<nombre>/`.

## Instalar

**Claude Desktop o claude.ai:** Plugins → Añadir → **Añadir marketplace**, pega esta URL y deja activado «Sync automatically» para recibir las actualizaciones:

```
https://github.com/On-Analytics/on-analytics-plugins
```

Luego instala el plugin que quieras de la lista.

**Claude Code:**

```
/plugin marketplace add On-Analytics/on-analytics-plugins
/plugin install <plugin>@on-analytics
```

## Plugins

### radar-licitaciones

Contratación pública de Colombia (SECOP). Una página privada, «Radar de Licitaciones», en la cuenta de cada usuario, que Claude crea y actualiza desde el chat:

- **Radar:** búsquedas guardadas de procesos abiertos (hasta 5), una por departamento. Claude lee la descripción de cada proceso abierto, guarda los que encajan con lo que ofrece el usuario (con el porqué) y en cada actualización dice cuáles son nuevos.
- **Mis procesos:** procesos concretos que el usuario sigue. Claude los actualiza y dice qué cambió.
- **Perfil de la empresa:** qué ofrece, dónde trabaja, tamaño de contratos, experiencia y certificaciones. Claude lo arma con lo que dice el usuario o con sus contratos en SECOP (por NIT) y lo usa para crear radares y ordenar resultados. La página lo muestra en una pestaña «Perfil», solo de lectura: se cambia desde el chat.

La página no consulta SECOP: solo muestra lo que Claude guarda en su base de datos.

Contiene:

| Pieza | Qué hace |
|---|---|
| `skills/instalar` | Publica o actualiza la página (`assets/pagina.html`) en la cuenta del usuario. |
| `skills/radar` | Crea, cambia, borra, lista y actualiza radares; responde qué hay nuevo. |
| `skills/seguimiento` | Agrega o quita procesos y los actualiza. |
| `skills/perfil` | Crea, muestra o cambia el perfil de la empresa (`perfil/empresa`). |
| `skills/aviso` | Para una alerta programada: actualiza los radares y envía por correo, con Gmail, solo los procesos nuevos. |
| `agents/lector-procesos` | Subagente que lee una parte de los procesos abiertos y devuelve los que encajan. La skill `radar` reparte la lectura entre varios en Claude Code y Cowork; el chat no carga subagentes. |
| `.mcp.json` | Conector SECOP-Analista (`https://secop-analista.onanalytics.co/mcp`). |

## Desarrollo

Pruebas (lo mismo que corre en cada PR):

```
npm ci
npm test
claude plugin validate .
claude plugin validate ./plugins/radar-licitaciones
```

Para probar una copia local en Claude Code antes de abrir el PR:

```
/plugin marketplace add <ruta-a-este-repositorio>
/plugin install radar-licitaciones@on-analytics
```

Después, en una sesión nueva: «instala mi radar de licitaciones», «crea un radar de licitaciones», «actualiza mi radar».

Tras editar archivos del plugin: `/reload-plugins`.

## Versiones

Sube `version` en `plugins/radar-licitaciones/.claude-plugin/plugin.json` y la etiqueta `radar-licitaciones-version` de `pagina.html` cuando cambie la página. La skill `instalar` compara esa etiqueta para saber si debe republicar.
