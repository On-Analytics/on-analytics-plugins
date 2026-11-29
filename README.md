# On Analytics: plugins para Claude

Marketplace de plugins de On Analytics (`on-analytics`). Cada plugin vive en `plugins/<nombre>/`.

## Instalar

```
/plugin marketplace add <usuario-de-github>/on-analytics-plugins
/plugin install <plugin>@on-analytics
```

## Plugins

### radar-licitaciones

Contratación pública de Colombia (SECOP). Una página privada, «Radar de Licitaciones», en la cuenta de cada usuario, que Claude crea y actualiza desde el chat:

- **Radar:** búsquedas guardadas de procesos abiertos (hasta 5). Claude las crea conversando, las actualiza y dice qué procesos son nuevos.
- **Mis procesos:** procesos concretos que el usuario sigue. Claude los actualiza y dice qué cambió.

La página no consulta SECOP: solo muestra lo que Claude guarda en su base de datos.

Contiene:

| Pieza | Qué hace |
|---|---|
| `skills/instalar` | Publica o actualiza la página (`assets/pagina.html`) en la cuenta del usuario. |
| `skills/radar` | Crea, cambia, borra, lista y actualiza radares; responde qué hay nuevo. |
| `skills/seguimiento` | Agrega o quita procesos y los actualiza. |
| `.mcp.json` | Conector SECOP-Analista (`https://secop-analista.onanalytics.co/mcp`). |

## Probar en Claude Code

```
claude plugin validate ./plugins/radar-licitaciones
/plugin marketplace add <ruta-a-este-repositorio>
/plugin install radar-licitaciones@on-analytics
```

Después, en una sesión nueva: «instala mi radar de licitaciones», «crea un radar de licitaciones», «actualiza mi radar».

Tras editar archivos del plugin: `/reload-plugins`.

## Versiones

Sube `version` en `plugins/radar-licitaciones/.claude-plugin/plugin.json` y la etiqueta `radar-licitaciones-version` de `pagina.html` cuando cambie la página. La skill `instalar` compara esa etiqueta para saber si debe republicar.
