# Privacidad

{{stats_status}}

Esta página describe las estadísticas anónimas y opcionales que este sitio puede recopilar, y todo lo que el sitio guarda en su navegador. El sitio no establece cookies, no carga nada de otros sitios web y no usa análisis de terceros.

## Desactivar las estadísticas

{{stats_toggle}}

Las señales Global Privacy Control y No rastrear (Do Not Track) de su navegador se respetan automáticamente: cuando cualquiera de las dos está activada, no se envía nada. Configuración actual de los avisos: {{consent_mode}}.

## Qué se recopila

Cuando las estadísticas están activadas, cada visita a una página o clic en un elemento de la lista envía un pequeño registro al recopilador propio del proyecto. Un registro contiene únicamente estos campos:

| Campo | Contenido |
|---|---|
| v | Número de versión del formato del registro |
| n | Nombre del evento: visita a una página, selección de idioma, botón del calendario, clic en un enlace oficial o de fuente, sección vista |
| sid | Un número de sesión aleatorio creado en esta pestaña del navegador y eliminado al cerrar la pestaña |
| seq | La posición del evento dentro de esa sesión (0, 1, 2 y así sucesivamente) |
| lang | El idioma de la página |
| bl | El idioma principal configurado en su navegador, como "zh" o "es" |
| dc | Grupo de tamaño de pantalla: pequeño, mediano o grande |
| ref | El dominio del sitio web que enlazaba aquí, sin la dirección de la página, o "internal" |
| p | El tipo de página, el código de la jurisdicción, el código de la sección, el botón del calendario o el tipo de enlace que se seleccionó; para un enlace a una fuente citada, el código de esa fuente en la página (como "el-s4"); para un cambio de idioma, el idioma anterior, el nuevo idioma y cómo se eligió (el menú de idiomas, la configuración de idioma del navegador o una elección guardada antes) |

El recopilador también registra el país, el estado y la ciudad que su proveedor de red asocia con la solicitud, y la hora redondeada hacia abajo a la hora en punto.

## Qué no se recopila

- Direcciones IP, códigos postales o ubicación precisa
- Nombres, direcciones de correo electrónico o cualquier cosa que usted escriba, incluido el texto del cuadro de filtro de la página de lugares
- Las direcciones de las páginas a las que usted va
- Cualquier identificador que dure más que una pestaña del navegador o que vincule una visita con otra
- Cookies de ningún tipo

## Por qué

Las estadísticas ayudan a mantener el sitio en funcionamiento y muestran qué información usan los lectores, para poder mejorarlo. Los resultados agregados y sin datos de identificación también pueden usarse para investigación académica.

## Cuánto tiempo se conservan los datos

Los registros se eliminan después de {{retention_months}} meses.

## Quién puede ver los datos

Los encargados del mantenimiento del sitio y los investigadores cuyo trabajo haya sido aprobado por un comité de revisión institucional (institutional review board) pueden ver la tabla de registros. Cloudflare procesa las solicitudes como proveedor de infraestructura. En cualquier tabla publicada se dejan vacías todas las celdas con menos de {{min_cell}} sesiones, y los números de sesión se eliminan o se reemplazan antes de compartir los datos con colaboradores.

## Qué guarda este sitio en su navegador

- **lang_pref** (almacenamiento local): el idioma que eligió en el menú de idiomas
- **stats_optout** (almacenamiento local): se establece cuando usted desactiva las estadísticas
- **stats_optin** (almacenamiento local): se establece cuando usted permite las estadísticas, si el sitio pregunta primero
- **stats_notice_seen** (almacenamiento local): se establece cuando usted cierra el aviso sobre estadísticas
- **sid** y **seq** (almacenamiento de sesión): el número de sesión y el contador de eventos descritos arriba, que se eliminan al cerrar la pestaña

## Alojamiento

El sitio está alojado en GitHub Pages. GitHub procesa los registros del servidor para sus propios fines conforme a la [Declaración General de Privacidad de GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). Los encargados del mantenimiento de este sitio no tienen acceso a esos registros.

Las suscripciones al calendario obtienen un archivo del mismo servidor. La dirección del calendario es la misma para todos y no contiene información personal. Los enlaces a otros sitios web se abren sin enviar la dirección de la página de la que usted viene.
