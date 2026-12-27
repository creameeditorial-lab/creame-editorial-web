# CreaMe Editorial

Sitio web de CreaMe Editorial, el sello editorial de Mycaela Cabrera en Quito, Ecuador. Es un sitio estático: no usa base de datos ni servidor propio. Los textos visibles están en español.

## Enlaces oficiales en Gumroad

- Tienda general: [https://creameeditorial.gumroad.com](https://creameeditorial.gumroad.com)
- Libro para colorear bilingüe (PDF, 38 pp., USD 6.99 · cupón `CAPYGUMROAD` a USD 4.99 para las primeras 20 personas): [https://creameeditorial.gumroad.com/l/capy-libro-para-colorear-coloring-printable-book](https://creameeditorial.gumroad.com/l/capy-libro-para-colorear-coloring-printable-book)
- Mini-Cuaderno bilingüe Gratis (PDF, 7 pp., USD 0): [https://creameeditorial.gumroad.com/l/capy-mini-cuaderno-gratis-mini-free-pack](https://creameeditorial.gumroad.com/l/capy-mini-cuaderno-gratis-mini-free-pack)
- Cuento ilustrado a color (USD 9.99, incluye Cuaderno de Actividades Extra): [https://creameeditorial.gumroad.com/l/capy-cuento-ilustrado](https://creameeditorial.gumroad.com/l/capy-cuento-ilustrado)
- Paquete Dúo (USD 11.99): [https://creameeditorial.gumroad.com/l/capy-paquete](https://creameeditorial.gumroad.com/l/capy-paquete)
- Licencia de aula (USD 19.99, pack de 3 PDF con Guía Docente): [https://creameeditorial.gumroad.com/l/capy-licencia-de-aula](https://creameeditorial.gumroad.com/l/capy-licencia-de-aula)

Los PDFs completos se venden y entregan únicamente desde Gumroad (nunca se suben a este repositorio).

El PDF completo de los libros **no** forma parte de este repositorio ni de la web. En la web solo aparecen la portada y las páginas de muestra autorizadas.

## Qué hay en el sitio

- Inicio
- Colorear (taller de color en línea)
- Libros y recursos
- Ficha de cada libro, con muestra ampliable
- Blog y vlog
- Preguntas frecuentes
- Sobre la editorial
- Contacto

Si un correo, una red social o un video está vacío, ese dato no se muestra. En la ficha de cada libro, la sección **Formatos y versiones** sí se ve siempre. Si una versión todavía no tiene enlace de compra, aparece la insignia **Próximamente**, que no se puede pulsar. Si el precio está vacío, no se muestra precio.

## Dónde editar

| Qué | Archivo |
| --- | --- |
| Correo, tienda, enlaces de compra, redes, videos y enlace de la muestra | `configuracion.json` |
| Un libro o recurso | `contenido/libros/` |
| Una entrada del blog o del vlog | `contenido/blog/` |
| Modelos para copiar | `contenido/plantillas/libro.md` y `contenido/plantillas/entrada.md` |
| Imágenes | `public/imagenes/` |

### Configuración central

Abre `configuracion.json`. Deja un valor entre comillas vacías `""` si todavía no existe.

```json
"correo": "creameholding@gmail.com",
"tienda": "https://creameeditorial.gumroad.com",
"muestraDescarga": "https://creameeditorial.gumroad.com/l/capy-mini-cuaderno-gratis-mini-free-pack",
"enlacesCompra": {
  "capy-mini": "https://creameeditorial.gumroad.com/l/capy-mini-cuaderno-gratis-mini-free-pack",
  "capy-pdf": "https://creameeditorial.gumroad.com/l/capy-libro-para-colorear-coloring-printable-book",
  "capy-ilustrado": "https://creameeditorial.gumroad.com/l/capy-cuento-ilustrado",
  "capy-paquete": "https://creameeditorial.gumroad.com/l/capy-paquete",
  "capy-amazon": "",
  "capy-aula": "https://creameeditorial.gumroad.com/l/capy-licencia-de-aula"
},
"videos": {
  "vlog01": ""
}
```

Cuando tengas un dato nuevo, escríbelo entre las comillas. Deja `""` en redes o plataformas que todavía no estén confirmadas, para que no aparezcan botones vacíos.

El `id` de cada producto del libro debe coincidir con la clave de `enlacesCompra`. También puedes poner el enlace en el campo `enlaceCompra` del propio libro; si ese campo tiene valor, se usa ese.

`urlSitio` puede quedar vacío hasta que exista la dirección pública. Cuando la tengas, escríbela completa, por ejemplo `https://www.ejemplo.com`.

### Precios y enlaces de cada versión

Abre `contenido/libros/capy.md`. Cada versión está en la lista `productos`.

| Versión | `id` | Dónde va el enlace |
| --- | --- | --- |
| Mini-Cuaderno bilingüe gratis | `capy-mini` | `configuracion.json` → `enlacesCompra.capy-mini` |
| Libro para colorear bilingüe (PDF) | `capy-pdf` | `enlacesCompra.capy-pdf` |
| Cuento ilustrado a color en PDF | `capy-ilustrado` | `enlacesCompra.capy-ilustrado` |
| Paquete Dúo | `capy-paquete` | `enlacesCompra.capy-paquete` |
| Libro para colorear en tapa blanda | `capy-amazon` | `enlacesCompra.capy-amazon` |
| Licencia de aula | `capy-aula` | `enlacesCompra.capy-aula` |

El Mini-Cuaderno es gratis (USD 0). El libro para colorear cuesta USD 6.99. El cuento ilustrado a color cuesta USD 9.99. El Paquete Dúo cuesta USD 11.99. La licencia de aula cuesta USD 19.99. En el lanzamiento, el código `CAPYGUMROAD` da $2 de descuento y está limitado a las primeras 20 personas.

La página `/colorear` ofrece un taller de color en línea para probar una escena de Capy y Tone. No publica ningún PDF.

Para publicar una versión:

1. Escribe el precio en el campo `precio` de esa versión, en `capy.md`. Ejemplo: `precio: "USD 6.99"`.
2. Escribe el nombre de la tienda en `plataforma`. Ejemplo: `plataforma: "Gumroad"` o `plataforma: "Amazon"`.
3. Pega el enlace de compra en `configuracion.json`, en la clave del mismo `id`. También puedes pegarlo en `enlaceCompra` de esa versión; si ese campo tiene valor, se usa ese.
4. Guarda y vuelve a generar el sitio.

Cuando el enlace existe, la tarjeta muestra el botón **Comprar en** seguido del nombre de la plataforma. Si `plataforma` está vacío, el botón dice **Comprar**.

Si el precio está vacío, la tarjeta no muestra precio. Si el enlace está vacío, muestra **Próximamente** y no hay botón. No inventes un precio ni un enlace: publícalos solo cuando estén confirmados.

El PDF completo no se sube a esta carpeta ni a la web.

### Cómo agregar un libro

1. Copia `contenido/plantillas/libro.md`.
2. Pégalo en `contenido/libros/` con un nombre corto, sin espacios. Ejemplo: `contenido/libros/nuevo-libro.md`.
3. Borra las líneas que empiezan con `#`.
4. Completa título, subtítulo, idiomas, edad, páginas, serie, número, portada, muestras, la lista de versiones en `productos` y las preguntas. Cada versión lleva `id`, `nombre`, `detalle`, `formato`, `precio`, `enlaceCompra` y `plataforma`.
5. Pon `publicado: true` cuando quieras que se vea.
6. Copia la portada y las muestras a `public/imagenes/`.
7. Si el libro tiene compra, agrega su `id` en `enlacesCompra` dentro de `configuracion.json`.

La ficha nueva queda en `/libros/nuevo-libro`.

### Cómo agregar una entrada

1. Copia `contenido/plantillas/entrada.md`.
2. Pégalo en `contenido/blog/` con un nombre corto. Ejemplo: `contenido/blog/nueva-entrada.md`.
3. Completa título, extracto, categoría, fecha, imagen y texto.
4. Categorías posibles: `Actividades para familias`, `Para docentes`, `Detrás de Capy`.
5. Si hay video, crea una clave en `videos` de `configuracion.json` y pon esa clave en el campo `video` de la entrada. Puedes pegar el enlace de YouTube o solo el código del video.
6. Pon `publicado: true`.

El video se muestra con YouTube sin cookies, sin reproducción automática y con carga diferida. Si la clave está vacía, no aparece ningún reproductor.

## Cómo previsualizar en tu computadora

Necesitas [Node.js](https://nodejs.org/) 22 o superior.

```bash
npm install
npm run dev
```

Abre la dirección que aparece en la terminal, normalmente `http://localhost:4321`.

Para revisar la versión final:

```bash
npm run build
npm run preview
```

## Cómo guardar el código en tu GitHub privado

1. Entra a [https://github.com](https://github.com) con tu cuenta.
2. Pulsa **New repository**.
3. Pon un nombre, por ejemplo `creame-editorial`.
4. Marca **Private**.
5. No marques la opción de crear un README, porque este proyecto ya tiene uno.
6. Pulsa **Create repository**.
7. En la carpeta de este proyecto, ejecuta estos comandos y cambia `TU-USUARIO` por tu usuario de GitHub:

```bash
git init
git add .
git commit -m "Sitio de CreaMe Editorial"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/creame-editorial.git
git push -u origin main
```

8. Si GitHub pide iniciar sesión, usa el navegador o un token personal. No compartas ese token.
9. Abre el repositorio y confirma que dice **Private**.

Si más adelante cambias un texto, un precio o un enlace:

```bash
git add .
git commit -m "Actualiza contenido de la web"
git push
```

## Respaldo de Gumroad y códigos QR

La carpeta `gumroad-y-qr/` guarda copias de la landing del mini-cuaderno, la landing del libro para colorear, el bloque de códigos QR para WordPress y los SVG de los QR. Esos archivos no forman parte de las páginas públicas del sitio. El PDF completo de los libros no se guarda en este repositorio.

## Publicación en GitHub Pages

El sitio está preparado para publicarse en:

[https://creameeditorial-lab.github.io/creame-editorial-web/](https://creameeditorial-lab.github.io/creame-editorial-web/)

`astro.config.mjs` usa `site: "https://creameeditorial-lab.github.io"` y `base: "/creame-editorial-web"`. Los enlaces internos y las imágenes se generan con ese prefijo.

El flujo `.github/workflows/deploy.yml` construye y publica el sitio al hacer push a `main`, o de forma manual con **workflow_dispatch**. En GitHub, abre **Settings → Pages** y elige **GitHub Actions** como fuente.

Para revisar la versión con el mismo prefijo en tu computadora:

```bash
npm run build
npm run preview
```

Luego abre `http://localhost:4321/creame-editorial-web/`.
