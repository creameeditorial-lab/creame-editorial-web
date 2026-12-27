type Caja = [number, number, number, number];

type Celda = {
  pixels: ArrayLike<number>;
  color: string | null;
  box?: Caja;
  cy: number;
  soft?: number;
};

type PlanColor = {
  seeds?: [number, number][];
  boxes?: Caja[];
  bg?: string;
};

const PLAN: Record<string, PlanColor> = {
  "#ffce22": {
    seeds: [
      [275, 58],
      [262, 118],
      [285, 22],
      [245, 37],
      [325, 28],
      [230, 75],
      [352, 60],
      [233, 115],
      [272, 140],
      [322, 135],
      [355, 103],
      [55, 565],
      [255, 607],
      [463, 580],
      [455, 228],
    ],
  },
  "#ff9638": {
    seeds: [
      [270, 470],
      [360, 490],
      [190, 515],
      [290, 530],
      [165, 555],
    ],
    boxes: [
      [155, 440, 335, 505],
      [320, 478, 395, 525],
      [145, 490, 230, 528],
      [255, 505, 345, 560],
      [125, 530, 210, 572],
    ],
  },
  "#df9d60": {
    seeds: [
      [390, 430],
      [420, 250],
      [375, 195],
      [475, 195],
      [388, 310],
      [470, 360],
      [360, 352],
      [350, 340],
    ],
    boxes: [
      [50, 400, 170, 530],
      [355, 410, 475, 475],
    ],
  },
  "#f35547": {
    seeds: [
      [450, 370],
      [495, 380],
      [485, 330],
    ],
    boxes: [
      [420, 320, 515, 420],
      [20, 535, 85, 600],
    ],
  },
  "#bd82ea": {
    boxes: [
      [430, 205, 480, 250],
      [225, 580, 285, 640],
    ],
  },
  "#5360ed": { boxes: [[422, 528, 508, 618]] },
  "#5cbd6c": {
    seeds: [
      [100, 170],
      [60, 190],
      [320, 450],
      [405, 505],
      [250, 520],
      [140, 515],
      [125, 540],
    ],
    boxes: [
      [15, 595, 90, 644],
      [420, 600, 500, 644],
      [230, 630, 290, 644],
      [5, 100, 210, 275],
      [300, 430, 340, 470],
      [385, 490, 425, 525],
      [235, 505, 265, 535],
      [125, 495, 160, 530],
      [110, 530, 140, 560],
    ],
  },
  "#75cdfb": { bg: "cielo" },
};

function tint(color: string, factor: number): string {
  return `#${[1, 3, 5]
    .map((indice) =>
      Math.round(255 - (255 - parseInt(color.slice(indice, indice + 2), 16)) * factor)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

function rgbOf(color: string | null): [number, number, number] {
  if (!color) return [255, 255, 255];
  return [
    parseInt(color.slice(1, 3), 16),
    parseInt(color.slice(3, 5), 16),
    parseInt(color.slice(5, 7), 16),
  ];
}

function colorDeBoton(boton: HTMLButtonElement): string {
  return boton.style.getPropertyValue("--c").trim();
}

export function iniciarTaller(raiz: HTMLElement): void {
  const imagen = raiz.querySelector<HTMLImageElement>("[data-taller-imagen]");
  const canvas = raiz.querySelector<HTMLCanvasElement>("[data-taller-lienzo]");
  const paleta = raiz.querySelector<HTMLElement>("[data-taller-paleta]");
  const deshacer = raiz.querySelector<HTMLButtonElement>("[data-taller-deshacer]");
  const reiniciar = raiz.querySelector<HTMLButtonElement>("[data-taller-reiniciar]");
  if (!imagen || !canvas || !paleta || !deshacer || !reiniciar) return;

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;

  const ancho = canvas.width;
  const alto = canvas.height;
  const colores = [...paleta.querySelectorAll<HTMLButtonElement>("[data-color]")];
  const areas = new Int32Array(ancho * alto).fill(-1);
  const celdas: Celda[] = [];
  const grupos: Record<string, Celda[]> = {};
  const dueno = new Int32Array(ancho * alto).fill(-1);
  const pintables: Celda[] = [];
  const historial: [Celda, string | null][][] = [];
  const calma = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let activo: HTMLButtonElement | null = null;
  let origen: ImageData | undefined;
  let pintura: ImageData | undefined;
  let ocupado = false;
  let listo = false;
  const pendientes: string[] = [];

  function registrar(celda: Celda): void {
    const indice = pintables.length;
    pintables.push(celda);
    for (let i = 0; i < celda.pixels.length; i += 1) {
      dueno[celda.pixels[i]] = indice;
    }
  }

  function rellenar(celda: Celda, color: string | null): void {
    if (!origen || !pintura) return;
    const tono = color && celda.soft ? tint(color, celda.soft) : color;
    const rgb = rgbOf(tono);
    for (let i = 0; i < celda.pixels.length; i += 1) {
      const pixel = celda.pixels[i];
      for (let canal = 0; canal < 3; canal += 1) {
        pintura.data[pixel * 4 + canal] =
          (origen.data[pixel * 4 + canal] * rgb[canal]) / 255;
      }
    }
    celda.color = color;
  }

  function sincronizar(): void {
    deshacer.disabled = historial.length === 0;
    reiniciar.disabled = !listo || pintables.every((celda) => celda.color === null);
    colores.forEach((boton) => {
      const color = colorDeBoton(boton);
      const grupo = grupos[color];
      boton.toggleAttribute(
        "data-hecho",
        Boolean(grupo && grupo.length > 0 && grupo.every((celda) => celda.color === color)),
      );
    });
  }

  function seleccionar(boton: HTMLButtonElement): void {
    if (activo) activo.setAttribute("aria-pressed", "false");
    activo = boton;
    activo.setAttribute("aria-pressed", "true");
  }

  function pintarLienzo(): void {
    if (!pintura) return;
    ctx.putImageData(pintura, 0, 0);
  }

  function recortar(
    x: number,
    y: number,
    caja: Caja,
    fondo: Uint8Array,
  ): number[] {
    const salida: number[] = [];
    const inicio = y * ancho + x;
    if (fondo[inicio] !== 1) return salida;
    const pila = [inicio];
    fondo[inicio] = 2;
    while (pila.length > 0) {
      const pixel = pila.pop();
      if (pixel === undefined) break;
      const col = pixel % ancho;
      const fila = (pixel - col) / ancho;
      salida.push(pixel);
      const vecinos: [number, number][] = [
        [col + 1, fila],
        [col - 1, fila],
        [col, fila + 1],
        [col, fila - 1],
      ];
      for (const [nx, ny] of vecinos) {
        if (nx < caja[0] || nx > caja[2] || ny < caja[1] || ny > caja[3]) continue;
        const siguiente = ny * ancho + nx;
        if (fondo[siguiente] === 1) {
          fondo[siguiente] = 2;
          pila.push(siguiente);
        }
      }
    }
    return salida;
  }

  function preparar(): void {
    ctx.drawImage(imagen, 0, 0, ancho, alto);
    origen = ctx.getImageData(0, 0, ancho, alto);
    pintura = ctx.getImageData(0, 0, ancho, alto);
    const cola = new Int32Array(ancho * alto);
    const rgba = origen.data;

    for (let primero = 0; primero < ancho * alto; primero += 1) {
      if (areas[primero] !== -1 || rgba[primero * 4] < 157) continue;
      let frente = 0;
      let colaFin = 1;
      const id = celdas.length;
      let x0 = ancho;
      let y0 = alto;
      let x1 = 0;
      let y1 = 0;
      cola[0] = primero;
      areas[primero] = id;
      while (frente < colaFin) {
        const pixel = cola[frente];
        frente += 1;
        const col = pixel % ancho;
        const fila = (pixel - col) / ancho;
        if (col < x0) x0 = col;
        if (col > x1) x1 = col;
        if (fila < y0) y0 = fila;
        if (fila > y1) y1 = fila;
        const vecinos = [
          pixel - ancho,
          pixel + ancho,
          col ? pixel - 1 : -1,
          col < ancho - 1 ? pixel + 1 : -1,
        ];
        for (const siguiente of vecinos) {
          if (
            siguiente >= 0 &&
            siguiente < ancho * alto &&
            areas[siguiente] === -1 &&
            rgba[siguiente * 4] >= 157
          ) {
            areas[siguiente] = id;
            cola[colaFin] = siguiente;
            colaFin += 1;
          }
        }
      }
      celdas.push({
        pixels: cola.slice(0, colaFin),
        color: null,
        box: [x0, y0, x1, y1],
        cy: (y0 + y1) / 2,
      });
    }

    const fondo = celdas.reduce((mayor, celda) =>
      celda.pixels.length > mayor.pixels.length ? celda : mayor,
    );
    const enFondo = new Uint8Array(ancho * alto);
    for (let i = 0; i < fondo.pixels.length; i += 1) {
      enFondo[fondo.pixels[i]] = 1;
    }

    const copa = recortar(100, 170, [0, 95, 215, 250], enFondo);
    const tronco = recortar(85, 295, [55, 251, 140, 321], enFondo);
    const cielo: number[] = [];
    const prado: number[] = [];
    for (let i = 0; i < fondo.pixels.length; i += 1) {
      const pixel = fondo.pixels[i];
      if (enFondo[pixel] !== 1) continue;
      if (((pixel / ancho) | 0) < 322) cielo.push(pixel);
      else prado.push(pixel);
    }

    const celdaCielo: Celda = { pixels: cielo, color: null, cy: 0, soft: 0.5 };
    const celdaPrado: Celda = { pixels: prado, color: null, cy: 400, soft: 0.45 };
    const tomadas = new Set<Celda>([fondo]);

    for (const [color, plan] of Object.entries(PLAN)) {
      const lista: Celda[] = [];
      grupos[color] = lista;
      for (const [x, y] of plan.seeds ?? []) {
        let encontrada: Celda | null = null;
        for (let radio = 0; radio <= 8 && !encontrada; radio += 1) {
          for (let dy = -radio; dy <= radio && !encontrada; dy += 1) {
            for (let dx = -radio; dx <= radio && !encontrada; dx += 1) {
              const id = areas[(y + dy) * ancho + x + dx];
              if (id >= 0 && celdas[id] !== fondo && celdas[id].pixels.length >= 10) {
                encontrada = celdas[id];
              }
            }
          }
        }
        if (encontrada && !tomadas.has(encontrada)) {
          tomadas.add(encontrada);
          lista.push(encontrada);
        }
      }
    }

    for (const [color, plan] of Object.entries(PLAN)) {
      for (const [a, b, c, d] of plan.boxes ?? []) {
        for (const celda of celdas) {
          if (tomadas.has(celda) || celda.pixels.length < 6 || !celda.box) continue;
          const [x0, y0, x1, y1] = celda.box;
          if (x0 >= a && y0 >= b && x1 <= c && y1 <= d) {
            tomadas.add(celda);
            grupos[color].push(celda);
          }
        }
      }
    }

    grupos["#75cdfb"].push(celdaCielo);
    grupos["#5cbd6c"].push(celdaPrado);
    const celdaCopa: Celda | null =
      copa.length > 0 ? { pixels: copa, color: null, cy: 170 } : null;
    const celdaTronco: Celda | null =
      tronco.length > 0 ? { pixels: tronco, color: null, cy: 290 } : null;
    if (celdaCopa) grupos["#5cbd6c"].push(celdaCopa);
    if (celdaTronco) grupos["#df9d60"].push(celdaTronco);

    for (const grupo of Object.values(grupos)) {
      grupo.sort((a, b) => a.cy - b.cy);
    }

    for (const celda of celdas) {
      if (celda !== fondo) registrar(celda);
    }
    registrar(celdaCielo);
    registrar(celdaPrado);
    if (celdaCopa) registrar(celdaCopa);
    if (celdaTronco) registrar(celdaTronco);

    listo = true;
    canvas.classList.add("listo");
    sincronizar();
  }

  function aplicarGrupo(color: string): void {
    if (ocupado) {
      pendientes.push(color);
      return;
    }
    const lista = (grupos[color] ?? []).filter((celda) => celda.color !== color);
    if (!lista.length) {
      const siguiente = pendientes.shift();
      if (siguiente) aplicarGrupo(siguiente);
      return;
    }
    historial.push(lista.map((celda) => [celda, celda.color]));
    if (calma) {
      lista.forEach((celda) => rellenar(celda, color));
      pintarLienzo();
      sincronizar();
      return;
    }
    ocupado = true;
    let indice = 0;
    const porPaso = Math.max(1, Math.ceil(lista.length / 14));
    const paso = () => {
      for (let n = 0; n < porPaso && indice < lista.length; n += 1) {
        rellenar(lista[indice], color);
        indice += 1;
      }
      pintarLienzo();
      if (indice < lista.length) {
        window.requestAnimationFrame(() => {
          window.setTimeout(paso, 28);
        });
      } else {
        ocupado = false;
        sincronizar();
        const siguiente = pendientes.shift();
        if (siguiente) aplicarGrupo(siguiente);
      }
    };
    paso();
  }

  colores.forEach((boton) => {
    boton.addEventListener("click", () => {
      seleccionar(boton);
      aplicarGrupo(colorDeBoton(boton));
    });
  });

  canvas.addEventListener("click", (evento) => {
    if (!activo || !listo || ocupado) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((ancho * (evento.clientX - rect.left)) / rect.width);
    const y = Math.floor((alto * (evento.clientY - rect.top)) / rect.height);
    if (x < 0 || y < 0 || x >= ancho || y >= alto) return;
    const indice = dueno[y * ancho + x];
    const celda = indice >= 0 ? pintables[indice] : undefined;
    const color = colorDeBoton(activo);
    if (!celda || celda.pixels.length < 10 || celda.color === color) return;
    historial.push([[celda, celda.color]]);
    rellenar(celda, color);
    pintarLienzo();
    sincronizar();
  });

  deshacer.addEventListener("click", () => {
    if (ocupado || historial.length === 0) return;
    const paso = historial.pop();
    if (!paso) return;
    for (let i = paso.length - 1; i >= 0; i -= 1) {
      rellenar(paso[i][0], paso[i][1]);
    }
    pintarLienzo();
    sincronizar();
  });

  reiniciar.addEventListener("click", () => {
    if (ocupado || !origen || !pintura) return;
    pendientes.length = 0;
    pintura.data.set(origen.data);
    for (const celda of pintables) celda.color = null;
    historial.length = 0;
    pintarLienzo();
    sincronizar();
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
