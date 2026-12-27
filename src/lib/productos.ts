export type ProductoCapy = {
  id: string;
  clase: string;
  nombreEs: string;
  nombreEn: string;
  detalleEs: string;
  detalleEn: string;
  precio: string;
  precioPromo?: string;
  href: string;
  imagen: string;
  imagenAlt: string;
  ctaEs: string;
  ctaEn: string;
};

export const productosCapy: ProductoCapy[] = [
  {
    id: "capy-mini",
    clase: "producto-mini",
    nombreEs: "Mini-Cuaderno Gratis",
    nombreEn: "Free Mini-Pack",
    detalleEs: "1 PDF · 7 páginas · 4 páginas para colorear · bilingüe",
    detalleEn: "1 PDF · 7 pages · 4 coloring pages · bilingual",
    precio: "USD 0+",
    href: "https://creameeditorial.gumroad.com/l/capy-mini-cuaderno-gratis-mini-free-pack",
    imagen: "/imagenes/conoce-a-los-amigos.png",
    imagenAlt: "Página para colorear «Meet your new friends / Conoce a tus nuevos amigos»",
    ctaEs: "Descargar gratis",
    ctaEn: "Download free",
  },
  {
    id: "capy-pdf",
    clase: "producto-libro",
    nombreEs: "Libro para colorear bilingüe",
    nombreEn: "Bilingual coloring book",
    detalleEs: "1 PDF imprimible · 38 páginas · inglés y español en cada página",
    detalleEn: "1 printable PDF · 38 pages · English and Spanish on every page",
    precio: "USD 6.99",
    precioPromo: "USD 4.99 con CAPYGUMROAD",
    href: "https://creameeditorial.gumroad.com/l/capy-libro-para-colorear-coloring-printable-book",
    imagen: "/imagenes/muestra-colorear-una-pequena-ayuda.png",
    imagenAlt: "Página para colorear «Oh, No! / ¡Oh, no!»",
    ctaEs: "Comprar en Gumroad",
    ctaEn: "Buy on Gumroad",
  },
  {
    id: "capy-ilustrado",
    clase: "producto-cuento",
    nombreEs: "Cuento ilustrado a color",
    nombreEn: "Full-color illustrated story",
    detalleEs: "2 PDF · cuento de 35 páginas + Cuaderno de Actividades Extra de 8 páginas",
    detalleEn: "2 PDFs · 35-page story + 8-page Extra Activity Book",
    precio: "USD 9.99",
    precioPromo: "USD 7.99 con CAPYGUMROAD",
    href: "https://creameeditorial.gumroad.com/l/capy-cuento-ilustrado",
    imagen: "/imagenes/muestra-ilustrada-una-pequena-ayuda.png",
    imagenAlt: "Página del cuento ilustrado «A Little Help / Una pequeña ayuda»",
    ctaEs: "Comprar en Gumroad",
    ctaEn: "Buy on Gumroad",
  },
  {
    id: "capy-paquete",
    clase: "producto-duo",
    nombreEs: "Paquete Dúo",
    nombreEn: "Duo Pack",
    detalleEs: "2 PDF · libro para colorear + cuento ilustrado",
    detalleEn: "2 PDFs · coloring book + illustrated story",
    precio: "USD 11.99",
    precioPromo: "USD 9.99 con CAPYGUMROAD",
    href: "https://creameeditorial.gumroad.com/l/capy-paquete",
    imagen: "/imagenes/portada-capy.jpg",
    imagenAlt: "Portada de Capy: Better Together! / Capy: ¡Juntos es Mejor!",
    ctaEs: "Comprar en Gumroad",
    ctaEn: "Buy on Gumroad",
  },
  {
    id: "capy-aula",
    clase: "producto-aula",
    nombreEs: "Licencia de aula",
    nombreEn: "Classroom license",
    detalleEs:
      "3 PDF · libro para colorear + cuento ilustrado + Guía Docente de 11 páginas con teorías pedagógicas y educación en valores · 1 docente / 1 aula / hasta 30 estudiantes",
    detalleEn:
      "3 PDFs · coloring book + illustrated story + 11-page Teacher Guide with pedagogical theories and values education · 1 teacher / 1 classroom / up to 30 students",
    precio: "USD 19.99",
    precioPromo: "USD 17.99 con CAPYGUMROAD",
    href: "https://creameeditorial.gumroad.com/l/capy-licencia-de-aula",
    imagen: "/imagenes/prueba-tus-colores.png",
    imagenAlt: "Página para colorear «Try your colors here! / ¡Prueba tus colores aquí!»",
    ctaEs: "Comprar en Gumroad",
    ctaEn: "Buy on Gumroad",
  },
];
