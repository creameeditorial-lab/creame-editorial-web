import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";

const imagen = z.object({
  src: z.string(),
  alt: z.string(),
  pie: z.string().optional(),
});

const producto = z.object({
  id: z.string(),
  nombre: z.string(),
  detalle: z.string().optional(),
  paginas: z.number().optional(),
  formato: z.string().optional(),
  precio: z.string().optional(),
  nota: z.string().optional(),
  enlaceCompra: z.string().optional(),
  plataforma: z.string().optional(),
  textoBoton: z.string().optional(),
  imagen: imagen.optional(),
});

const pregunta = z.object({
  pregunta: z.string(),
  respuesta: z.string(),
});

const libros = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./contenido/libros" }),
  schema: z.object({
    titulo: z.string(),
    subtitulo: z.string().optional(),
    idiomas: z.string().optional(),
    edad: z.string().optional(),
    paginas: z.number().optional(),
    serie: z.string().optional(),
    numero: z.number().optional(),
    personajes: z.string().optional(),
    valores: z.string().optional(),
    descripcionCorta: z.string(),
    portada: z.string(),
    portadaAlt: z.string(),
    muestras: z.array(imagen).default([]),
    productos: z.array(producto).default([]),
    preguntas: z.array(pregunta).default([]),
    orden: z.number().default(99),
    publicado: z.boolean().default(true),
  }),
});

const blog = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./contenido/blog" }),
  schema: z.object({
    titulo: z.string(),
    tituloSeo: z.string().optional(),
    extracto: z.string(),
    categoria: z.enum([
      "Actividades para familias",
      "Para docentes",
      "Detrás de Capy",
    ]),
    fecha: z.string(),
    imagen: z.string(),
    imagenAlt: z.string(),
    video: z.string().optional(),
    publicado: z.boolean().default(true),
  }),
});

export const collections = { libros, blog };
