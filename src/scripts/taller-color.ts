type Modo = "relleno" | "pincel" | "borrador";

const UMBRAL_LINEA = 176;
const UMBRAL_HALO = 228;
const CURSOR_LAPIZ =
  'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'32\' height=\'32\' viewBox=\'0 0 32 32\'%3E%3Cpath d=\'M2.4 29.6 L6.8 21.8 L23.6 5.1 L28.1 9.6 L11.3 26.3 Z\' fill=\'%23fffdf8\' stroke=\'%23fffdf8\' stroke-width=\'3.4\' stroke-linejoin=\'round\' stroke-linecap=\'round\'/%3E%3Cpath d=\'M2.6 29.4 L6.2 23.4 L9.4 26.6 Z\' fill=\'%231b140f\' stroke=\'%231b140f\' stroke-width=\'0.8\' stroke-linejoin=\'round\'/%3E%3Cpath d=\'M6.4 22.6 L9.8 26.8 L12.4 24.2 L9.0 20.0 Z\' fill=\'%23f4e2b8\' stroke=\'%231b140f\' stroke-width=\'1.15\' stroke-linejoin=\'round\'/%3E%3Cpath d=\'M9.2 19.8 L23.4 5.6 L27.2 9.4 L13.0 23.6 Z\' fill=\'%23f0c12e\' stroke=\'%231b140f\' stroke-width=\'1.15\' stroke-linejoin=\'round\'/%3E%3Cpath d=\'M11.4 19.4 L23.0 7.8\' fill=\'none\' stroke=\'%23fff4b0\' stroke-width=\'1.3\' stroke-linecap=\'round\'/%3E%3Cpath d=\'M22.6 4.8 L25.6 1.8 L29.8 6.0 L26.8 9.0 Z\' fill=\'%23ef8ea4\' stroke=\'%231b140f\' stroke-width=\'1.15\' stroke-linejoin=\'round\'/%3E%3Cpath d=\'M24.8 3.4 L28.2 6.8\' fill=\'none\' stroke=\'%23fffdf8\' stroke-width=\'1.1\' stroke-linecap=\'round\'/%3E%3C/svg%3E") 3 28, crosshair';

function hexARgb(color: string): [number, number, number] {
  const limpio = color.trim();
  if (limpio.startsWith("#") && limpio.length === 7) {
    return [
      parseInt(limpio.slice(1, 3), 16),
      parseInt(limpio.slice(3, 5), 16),
      parseInt(limpio.slice(5, 7), 16),
    ];
  }
  return [196, 162, 101];
}

function luminancia(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

export function iniciarTaller(raiz: HTMLElement): void {
  const imagen = raiz.querySelector<HTMLImageElement>("[data-taller-imagen]");
  const vista = raiz.querySelector<HTMLCanvasElement>("[data-taller-lienzo]");
  const pintura = raiz.querySelector<HTMLCanvasElement>("[data-taller-pintura]");
  const paleta = raiz.querySelector<HTMLElement>("[data-taller-paleta]");
  const extra = raiz.querySelector<HTMLElement>("[data-taller-extra]");
  const mas = raiz.querySelector<HTMLButtonElement>("[data-taller-mas]");
  const custom = raiz.querySelector<HTMLInputElement>("[data-taller-custom]");
  const deshacer = raiz.querySelector<HTMLButtonElement>("[data-taller-deshacer]");
  const rehacer = raiz.querySelector<HTMLButtonElement>("[data-taller-rehacer]");
  const reiniciar = raiz.querySelector<HTMLButtonElement>("[data-taller-reiniciar]");
  const descargar = raiz.querySelector<HTMLButtonElement>("[data-taller-descargar]");
  const pinceles = raiz.querySelector<HTMLElement>("[data-taller-pinceles]");
  if (
    !imagen ||
    !vista ||
    !pintura ||
    !paleta ||
    !extra ||
    !mas ||
    !custom ||
    !deshacer ||
    !rehacer ||
    !reiniciar ||
    !descargar ||
    !pinceles
  ) {
    return;
  }

  const ctxVista = vista.getContext("2d", { willReadFrequently: true });
  const ctxPintura = pintura.getContext("2d", { willReadFrequently: true });
  if (!ctxVista || !ctxPintura) return;

  const ancho = vista.width;
  const alto = vista.height;
  const lienzoLineas = document.createElement("canvas");
  lienzoLineas.width = ancho;
  lienzoLineas.height = alto;
  const ctxLineas = lienzoLineas.getContext("2d", { willReadFrequently: true });
  if (!ctxLineas) return;

  const barrera = new Uint8Array(ancho * alto);
  const halo = new Uint8Array(ancho * alto);
  const historial: ImageData[] = [];
  const rehechos: ImageData[] = [];
  const botonesColor = [
    ...paleta.querySelectorAll<HTMLButtonElement>("[data-color]"),
    ...extra.querySelectorAll<HTMLButtonElement>("[data-color]"),
  ];

  let modo: Modo = "relleno";
  let color = "#f35547";
  let grosor = 14;
  let listo = false;
  let dibujando = false;
  let ultimoX = 0;
  let ultimoY = 0;

  function snapshot(): ImageData {
    return ctxPintura.getImageData(0, 0, ancho, alto);
  }

  function guardarHistoria(): void {
    historial.push(snapshot());
    if (historial.length > 40) historial.shift();
    rehechos.length = 0;
    sincronizar();
  }

  function sincronizar(): void {
    deshacer.disabled = historial.length === 0;
    rehacer.disabled = rehechos.length === 0;
    const actual = ctxPintura.getImageData(0, 0, ancho, alto).data;
    let sucio = false;
    for (let i = 0; i < actual.length; i += 4) {
      if (actual[i] < 250 || actual[i + 1] < 250 || actual[i + 2] < 250) {
        sucio = true;
        break;
      }
    }
    reiniciar.disabled = !sucio;
  }

  function componer(): void {
    ctxVista.clearRect(0, 0, ancho, alto);
    ctxVista.drawImage(pintura, 0, 0);
    ctxVista.drawImage(lienzoLineas, 0, 0);
  }

  function seleccionarColor(nuevo: string, origen?: HTMLButtonElement): void {
    color = nuevo;
    botonesColor.forEach((boton) => boton.setAttribute("aria-pressed", "false"));
    if (origen) origen.setAttribute("aria-pressed", "true");
    if (modo === "borrador") cambiarModo("relleno");
  }

  function cambiarModo(nuevo: Modo): void {
    modo = nuevo;
    raiz.querySelectorAll<HTMLButtonElement>("[data-modo]").forEach((boton) => {
      boton.setAttribute("aria-pressed", String(boton.dataset.modo === nuevo));
    });
    pinceles.hidden = nuevo === "relleno";
    vista.style.cursor = CURSOR_LAPIZ;
  }

  function puntoDesdeEvento(evento: PointerEvent): { x: number; y: number } {
    const rect = vista.getBoundingClientRect();
    const x = ((evento.clientX - rect.left) / rect.width) * ancho;
    const y = ((evento.clientY - rect.top) / rect.height) * alto;
    return { x, y };
  }

  function rellenar(sx: number, sy: number): void {
    const x0 = Math.max(0, Math.min(ancho - 1, Math.floor(sx)));
    const y0 = Math.max(0, Math.min(alto - 1, Math.floor(sy)));
    let inicio = y0 * ancho + x0;
    if (barrera[inicio]) {
      let encontrado = -1;
      for (let radio = 1; radio <= 4 && encontrado < 0; radio += 1) {
        for (let dy = -radio; dy <= radio && encontrado < 0; dy += 1) {
          for (let dx = -radio; dx <= radio && encontrado < 0; dx += 1) {
            const nx = x0 + dx;
            const ny = y0 + dy;
            if (nx < 0 || ny < 0 || nx >= ancho || ny >= alto) continue;
            const idx = ny * ancho + nx;
            if (!barrera[idx]) encontrado = idx;
          }
        }
      }
      if (encontrado < 0) return;
      inicio = encontrado;
    }

    const visto = new Uint8Array(ancho * alto);
    const pila = [inicio];
    visto[inicio] = 1;
    const region: number[] = [];

    while (pila.length > 0) {
      const pixel = pila.pop();
      if (pixel === undefined) break;
      region.push(pixel);
      const x = pixel % ancho;
      const y = (pixel - x) / ancho;
      const vecinos = [
        x > 0 ? pixel - 1 : -1,
        x < ancho - 1 ? pixel + 1 : -1,
        y > 0 ? pixel - ancho : -1,
        y < alto - 1 ? pixel + ancho : -1,
      ];
      for (const siguiente of vecinos) {
        if (siguiente < 0 || visto[siguiente] || barrera[siguiente]) continue;
        visto[siguiente] = 1;
        pila.push(siguiente);
      }
    }

    if (region.length < 4) return;
    guardarHistoria();
    const datos = ctxPintura.getImageData(0, 0, ancho, alto);
    const [r, g, b] = hexARgb(color);
    for (const pixel of region) {
      const i = pixel * 4;
      datos.data[i] = r;
      datos.data[i + 1] = g;
      datos.data[i + 2] = b;
      datos.data[i + 3] = 255;
    }

    const dilatar = new Uint8Array(ancho * alto);
    for (const pixel of region) dilatar[pixel] = 1;
    for (let paso = 0; paso < 2; paso += 1) {
      const extra: number[] = [];
      for (let pixel = 0; pixel < dilatar.length; pixel += 1) {
        if (!dilatar[pixel]) continue;
        const x = pixel % ancho;
        const y = (pixel - x) / ancho;
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= ancho || ny >= alto) continue;
            const vecino = ny * ancho + nx;
            if (dilatar[vecino] || (!halo[vecino] && !barrera[vecino])) continue;
            extra.push(vecino);
          }
        }
      }
      for (const pixel of extra) {
        dilatar[pixel] = 1;
        const i = pixel * 4;
        datos.data[i] = r;
        datos.data[i + 1] = g;
        datos.data[i + 2] = b;
        datos.data[i + 3] = 255;
      }
    }

    ctxPintura.putImageData(datos, 0, 0);
    componer();
    sincronizar();
  }

  function trazo(x: number, y: number, continuar: boolean): void {
    ctxPintura.save();
    ctxPintura.lineCap = "round";
    ctxPintura.lineJoin = "round";
    ctxPintura.lineWidth = modo === "borrador" ? grosor * 1.35 : grosor;
    ctxPintura.strokeStyle = modo === "borrador" ? "#ffffff" : color;
    ctxPintura.beginPath();
    if (continuar) {
      ctxPintura.moveTo(ultimoX, ultimoY);
      ctxPintura.lineTo(x, y);
    } else {
      ctxPintura.moveTo(x, y);
      ctxPintura.lineTo(x + 0.01, y);
    }
    ctxPintura.stroke();
    ctxPintura.restore();
    ultimoX = x;
    ultimoY = y;
    componer();
  }

  function preparar(): void {
    ctxPintura.fillStyle = "#ffffff";
    ctxPintura.fillRect(0, 0, ancho, alto);
    ctxLineas.clearRect(0, 0, ancho, alto);
    ctxLineas.drawImage(imagen, 0, 0, ancho, alto);
    const origen = ctxLineas.getImageData(0, 0, ancho, alto);
    const lineas = ctxLineas.createImageData(ancho, alto);
    for (let i = 0; i < ancho * alto; i += 1) {
      const o = i * 4;
      const lum = luminancia(origen.data[o], origen.data[o + 1], origen.data[o + 2]);
      barrera[i] = lum < UMBRAL_LINEA ? 1 : 0;
      halo[i] = lum < UMBRAL_HALO ? 1 : 0;
      if (lum < 245) {
        const alpha = Math.max(0, Math.min(255, Math.round((245 - lum) * 1.35)));
        lineas.data[o] = 20;
        lineas.data[o + 1] = 16;
        lineas.data[o + 2] = 12;
        lineas.data[o + 3] = alpha;
      }
    }
    ctxLineas.putImageData(lineas, 0, 0);
    listo = true;
    vista.classList.add("listo");
    vista.style.cursor = CURSOR_LAPIZ;
    imagen.hidden = true;
    componer();
    sincronizar();
  }

  botonesColor.forEach((boton) => {
    boton.addEventListener("click", () => {
      seleccionarColor(boton.style.getPropertyValue("--c").trim(), boton);
    });
  });

  custom.addEventListener("input", () => {
    seleccionarColor(custom.value);
  });

  mas.addEventListener("click", () => {
    const abierto = mas.getAttribute("aria-expanded") === "true";
    mas.setAttribute("aria-expanded", String(!abierto));
    extra.hidden = abierto;
  });

  raiz.querySelectorAll<HTMLButtonElement>("[data-modo]").forEach((boton) => {
    boton.addEventListener("click", () => {
      const nuevo = boton.dataset.modo;
      if (nuevo === "relleno" || nuevo === "pincel" || nuevo === "borrador") {
        cambiarModo(nuevo);
      }
    });
  });

  raiz.querySelectorAll<HTMLButtonElement>("[data-grosor]").forEach((boton) => {
    boton.addEventListener("click", () => {
      grosor = Number(boton.dataset.grosor ?? "14");
      raiz.querySelectorAll<HTMLButtonElement>("[data-grosor]").forEach((otro) => {
        otro.setAttribute("aria-pressed", String(otro === boton));
      });
    });
  });

  vista.addEventListener("pointerdown", (evento) => {
    if (!listo) return;
    vista.setPointerCapture(evento.pointerId);
    const punto = puntoDesdeEvento(evento);
    if (modo === "relleno") {
      rellenar(punto.x, punto.y);
      return;
    }
    guardarHistoria();
    dibujando = true;
    trazo(punto.x, punto.y, false);
  });

  vista.addEventListener("pointermove", (evento) => {
    if (!dibujando || modo === "relleno") return;
    const punto = puntoDesdeEvento(evento);
    trazo(punto.x, punto.y, true);
  });

  const terminar = () => {
    if (!dibujando) return;
    dibujando = false;
    sincronizar();
  };
  vista.addEventListener("pointerup", terminar);
  vista.addEventListener("pointercancel", terminar);

  deshacer.addEventListener("click", () => {
    const previo = historial.pop();
    if (!previo) return;
    rehechos.push(snapshot());
    ctxPintura.putImageData(previo, 0, 0);
    componer();
    sincronizar();
  });

  rehacer.addEventListener("click", () => {
    const siguiente = rehechos.pop();
    if (!siguiente) return;
    historial.push(snapshot());
    ctxPintura.putImageData(siguiente, 0, 0);
    componer();
    sincronizar();
  });

  reiniciar.addEventListener("click", () => {
    guardarHistoria();
    ctxPintura.fillStyle = "#ffffff";
    ctxPintura.fillRect(0, 0, ancho, alto);
    componer();
    sincronizar();
  });

  descargar.addEventListener("click", () => {
    const enlace = document.createElement("a");
    enlace.href = vista.toDataURL("image/png");
    enlace.download = "capy-mi-dibujo.png";
    enlace.click();
  });

  const arrancar = () => {
    if (imagen.complete && imagen.naturalWidth > 0) {
      preparar();
      return;
    }
    imagen.decode().then(preparar).catch(() => {
      imagen.addEventListener("load", preparar, { once: true });
    });
  };

  arrancar();
}

export function iniciarTalleres(): void {
  document.querySelectorAll<HTMLElement>("[data-taller-color]").forEach((raiz) => {
    iniciarTaller(raiz);
  });
}
