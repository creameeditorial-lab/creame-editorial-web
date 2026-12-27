import configuracion from "../../configuracion.json";

export type Configuracion = {
  nombre: string;
  lema: string;
  ciudad: string;
  anio: string;
  urlSitio: string;
  correo: string;
  tienda: string;
  muestraDescarga: string;
  enlacesCompra: Record<string, string>;
  redes: Record<string, string>;
  videos: Record<string, string>;
};

export const sitio = configuracion as Configuracion;

export function conBase(ruta: string): string {
  if (!ruta) return ruta;
  if (/^(https?:|mailto:|tel:|#)/i.test(ruta)) return ruta;
  const base = import.meta.env.BASE_URL.endsWith("/")
    ? import.meta.env.BASE_URL.slice(0, -1)
    : import.meta.env.BASE_URL;
  if (!ruta.startsWith("/")) return ruta;
  if (!base) return ruta;
  if (ruta === base || ruta.startsWith(`${base}/`)) return ruta;
  return `${base}${ruta}`;
}

export function rutaSinBase(pathname: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  if (base && (pathname === base || pathname.startsWith(`${base}/`))) {
    const resto = pathname.slice(base.length);
    return resto ? (resto.startsWith("/") ? resto : `/${resto}`) : "/";
  }
  return pathname || "/";
}

export function texto(valor: string | undefined | null): string {
  return (valor ?? "").trim();
}

export function tieneTexto(valor: string | undefined | null): boolean {
  return texto(valor).length > 0;
}

export function enlaceSeguro(valor: string | undefined | null): string {
  const limpio = texto(valor);
  if (!limpio) return "";
  try {
    const url = new URL(limpio);
    if (url.protocol === "https:" || url.protocol === "http:") {
      return limpio;
    }
  } catch {
    return "";
  }
  return "";
}

export function enlaceCompra(
  idProducto: string,
  enlaceDelLibro?: string,
): string {
  return (
    enlaceSeguro(enlaceDelLibro) ||
    enlaceSeguro(sitio.enlacesCompra[idProducto])
  );
}

export function correoContacto(): string {
  const correo = texto(sitio.correo);
  if (!correo || !correo.includes("@") || correo.includes(" ")) return "";
  return correo;
}

export function tiendaOficial(): string {
  return enlaceSeguro(sitio.tienda);
}

export function enlaceProducto(idProducto: string): string {
  return enlaceCompra(idProducto);
}

export function redesPublicas(): { nombre: string; url: string }[] {
  const etiquetas: Record<string, string> = {
    instagram: "Instagram",
    facebook: "Facebook",
    youtube: "YouTube",
    tiktok: "TikTok",
  };
  return Object.entries(sitio.redes)
    .map(([clave, url]) => ({
      nombre: etiquetas[clave] ?? clave,
      url: enlaceSeguro(url),
    }))
    .filter((red) => red.url.length > 0);
}

export function idYoutube(valor: string | undefined | null): string {
  const limpio = texto(valor);
  if (!limpio) return "";
  if (/^[\w-]{11}$/.test(limpio)) return limpio;
  try {
    const url = new URL(limpio);
    const host = url.hostname.replace(/^www\./, "");
    if (host === "youtu.be") {
      const id = url.pathname.split("/").filter(Boolean)[0] ?? "";
      return /^[\w-]{11}$/.test(id) ? id : "";
    }
    if (host === "youtube.com" || host === "youtube-nocookie.com" || host === "m.youtube.com") {
      const porQuery = url.searchParams.get("v") ?? "";
      if (/^[\w-]{11}$/.test(porQuery)) return porQuery;
      const partes = url.pathname.split("/").filter(Boolean);
      const candidato = partes[1] ?? partes[0] ?? "";
      return /^[\w-]{11}$/.test(candidato) ? candidato : "";
    }
  } catch {
    return "";
  }
  return "";
}

export function videoPublico(clave: string | undefined | null): {
  id: string;
  url: string;
} | null {
  const claveLimpia = texto(clave);
  if (!claveLimpia) return null;
  const bruto = texto(sitio.videos[claveLimpia]) || claveLimpia;
  const id = idYoutube(bruto);
  if (id) {
    return { id, url: `https://www.youtube.com/watch?v=${id}` };
  }
  const url = enlaceSeguro(bruto);
  if (url) return { id: "", url };
  return null;
}

export const navegacion = [
  { href: "/", etiquetaEs: "Inicio", etiquetaEn: "Home" },
  { href: "/colorear", etiquetaEs: "Colorear", etiquetaEn: "Color" },
  { href: "/libros", etiquetaEs: "Libros y recursos", etiquetaEn: "Books and resources" },
  { href: "/blog", etiquetaEs: "Blog y vlog", etiquetaEn: "Blog and vlog" },
  { href: "/sobre", etiquetaEs: "Sobre la editorial", etiquetaEn: "About the publisher" },
  { href: "/contacto", etiquetaEs: "Contacto", etiquetaEn: "Contact" },
] as const;

export function rutaActual(pathname: string, href: string): boolean {
  const ruta = rutaSinBase(pathname).replace(/\/$/, "") || "/";
  const destino = rutaSinBase(href).replace(/\/$/, "") || "/";
  if (destino === "/") return ruta === "/";
  return ruta === destino || ruta.startsWith(`${destino}/`);
}

export function urlAbsoluta(ruta: string): string {
  const relativa = conBase(rutaSinBase(ruta));
  const sitioPublico = texto(import.meta.env.SITE) || enlaceSeguro(sitio.urlSitio);
  if (!sitioPublico) return relativa;
  return new URL(relativa, sitioPublico.endsWith("/") ? sitioPublico : `${sitioPublico}/`).toString();
}
