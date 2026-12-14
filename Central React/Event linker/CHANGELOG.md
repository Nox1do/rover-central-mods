# Cambios de Event linker

## 0.0.12

- Filtra las carteleras de ESPN por la fecha del editor en hora de Nueva York. En CFB, evita mezclar partidos de distintos días cuando ESPN devuelve toda la temporada de bowls.

## 0.0.11

- Detecta IBB en Central y muestra su calendario de EuroLeague desde Flashscore.
- Permite buscar por nombre o código de Rover para los 20 equipos. Verifica los enlaces por partido y conserva las alertas de fecha, hora y localía.

## 0.0.10

- Activa el panel al llegar a Central de Deportes mediante navegación interna. El panel y las consultas se habilitan únicamente en `/deportes/eventos/central`.

## 0.0.9

- Vincula los nombres y abreviaturas de los seis equipos de LIDOM en Central con sus IDs de Flashscore, incluidas las variantes con prefijo G2.
- Distingue G1 y G2 por hora entre los mismos equipos en la misma fecha. Cada partido conserva su propio enlace. Si comparten hora o aparecen más de dos, muestra los IDs de Flashscore para identificarlos.

## 0.0.8

- Detecta la LVBP de Venezuela y carga sus partidos desde Flashscore. Reconoce «La Guaria» de Central como La Guaira.

## 0.0.7

- Detecta LIDOM y LMP al abrir un partido de sus tablas en Central y carga la cartelera de cada liga desde Flashscore.
- Verifica los enlaces de béisbol por el ID del partido y admite nombres alternativos de Flashscore para buscar y comparar la localía.

## 0.0.6

- Cambia «Fútbol» por «Soccer» en el selector de deportes.

## 0.0.5

- Muestra un aro de carga centrado sobre el fondo verde mientras se consulta el partido vinculado. Al recibir los datos, aparecen los equipos y el horario.

## 0.0.4

- Muestra el banner desde que se abre el editor con un enlace reconocido. Presenta los datos de Central mientras consulta la fuente.

## 0.0.3

- Limita la ejecución del userscript a la ruta exacta de Central de Deportes, `/deportes/eventos/central`.

## 0.0.2

- Recupera el banner verde del partido vinculado con fecha y hora de inicio en Nueva York y el botón × para quitar el enlace.

## 0.0.1

- Primera adaptación de Link Events ESPN 0.3.46 para el editor de Central React.
- Búsqueda multideporte, respaldo del enlace «Actual», alertas de fecha, hora y localía, y lanzadores probables de MLB.
