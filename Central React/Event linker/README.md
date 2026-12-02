# Event linker

Link Events ESPN React funciona en el editor de eventos de [Central de Deportes](https://central.roversport.net/deportes/eventos/central) con Firefox y Tampermonkey. [Instalar o actualizar la versión vigente](https://raw.githubusercontent.com/Nox1do/rover-central-mods/main/Central%20React/Event%20linker/Link-Events-ESPN-React.user.js).

El buscador aparece al pulsar **Editar**. Usa Flashscore para **EuroLeague (IBB)**, **CFL**, **LIDOM**, **LMP** y **LVBP**, y ESPN para las demás ligas compatibles. Después de colocar o quitar un enlace, pulsa **Guardar cambios** en Central para aplicarlo.

El script escucha la navegación interna en el dominio de Central para activar el panel al entrar en `/deportes/eventos/central`. En esa ruta se habilitan el panel y las consultas a las fuentes.

En EuroLeague puedes buscar por nombre o código de Rover, como `Lyon-Villeurbanne` o `11794`.

En LIDOM puedes buscar por nombres y abreviaturas de Central, como `GC` o `Tigres Licey`. Si Flashscore lista dos partidos entre los mismos equipos en la misma fecha con horas distintas, el primero aparece como **G1** y el segundo como **G2**. Puedes filtrar escribiendo `G2-Gigante Cibao`. Si el horario deja el orden sin resolver, la lista muestra los IDs de Flashscore para distinguir los partidos.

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
