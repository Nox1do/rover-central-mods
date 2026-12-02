# Event linker

Link Events ESPN React funciona en el editor de eventos de [Central de Deportes](https://central.roversport.net/deportes/eventos/central) con Firefox y Tampermonkey. [Instalar o actualizar la versión vigente](https://raw.githubusercontent.com/Nox1do/rover-central-mods/main/Central%20React/Event%20linker/Link-Events-ESPN-React.user.js).

El buscador aparece al pulsar **Editar**. Usa Flashscore para **CFL**, **LIDOM**, **LMP** y **LVBP**, y ESPN para las demás ligas compatibles. Después de colocar o quitar un enlace, pulsa **Guardar cambios** en Central para aplicarlo.

## Control de versiones

| Archivo | Función |
| --- | --- |
| [Link-Events-ESPN-React.user.js](Link-Events-ESPN-React.user.js) | Fuente que se edita y archivo que instala Tampermonkey desde la rama principal. |
| [versions/](versions/) | Copias de cada versión publicada con las actualizaciones automáticas desactivadas. |
| [CHANGELOG.md](CHANGELOG.md) | Cambios por versión. |
| [version.mjs](version.mjs) | Genera la copia de una versión nueva y valida que coincida con el archivo vigente. Usa Node.js y funciona sin dependencias externas. |

Para preparar una versión, edita el script vigente, incrementa su @version y añade una entrada en el registro de cambios. Ejecuta estos comandos desde la raíz del repositorio.

    node "Central React/Event linker/version.mjs" archive
    node "Central React/Event linker/version.mjs" check

Incluye el script vigente, la copia generada y el registro de cambios en el mismo commit. Para volver temporalmente a una versión anterior, abre su archivo Raw en Tampermonkey e instálalo manualmente. Para publicar una corrección basada en esa versión, recupera su código en el archivo vigente y asigna un número nuevo.
