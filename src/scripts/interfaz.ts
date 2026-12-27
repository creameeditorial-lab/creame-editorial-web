function aplicarIdioma(idioma: "es" | "en"): void {
  document.documentElement.dataset.idioma = idioma;
  document.documentElement.lang = idioma;
  localStorage.setItem("creame-idioma", idioma);
  document.querySelectorAll<HTMLButtonElement>("[data-idioma-toggle]").forEach((boton) => {
    boton.setAttribute("aria-pressed", String(idioma === "en"));
    boton.textContent = idioma === "es" ? "ES / EN" : "EN / ES";
  });
}

function aplicarTema(tema: "claro" | "oscuro"): void {
  document.documentElement.dataset.tema = tema;
  localStorage.setItem("creame-tema", tema);
  document.querySelectorAll<HTMLButtonElement>("[data-tema-toggle]").forEach((boton) => {
    boton.setAttribute("aria-pressed", String(tema === "oscuro"));
    boton.setAttribute(
      "aria-label",
      tema === "oscuro" ? "Cambiar a modo claro / Switch to light mode" : "Cambiar a modo oscuro / Switch to dark mode",
    );
  });
}

export function iniciarInterfaz(): void {
  document.documentElement.classList.add("js-listo");
  const idiomaGuardado = localStorage.getItem("creame-idioma");
  aplicarIdioma(idiomaGuardado === "en" ? "en" : "es");

  const temaGuardado = localStorage.getItem("creame-tema");
  if (temaGuardado === "oscuro" || temaGuardado === "claro") {
    aplicarTema(temaGuardado);
  } else {
    aplicarTema(window.matchMedia("(prefers-color-scheme: dark)").matches ? "oscuro" : "claro");
  }

  document.querySelectorAll<HTMLButtonElement>("[data-idioma-toggle]").forEach((boton) => {
    boton.addEventListener("click", () => {
      aplicarIdioma(document.documentElement.dataset.idioma === "en" ? "es" : "en");
    });
  });

  document.querySelectorAll<HTMLButtonElement>("[data-tema-toggle]").forEach((boton) => {
    boton.addEventListener("click", () => {
      aplicarTema(document.documentElement.dataset.tema === "oscuro" ? "claro" : "oscuro");
    });
  });

  const botonMenu = document.querySelector(".menu-boton");
  const menu = document.getElementById("menu-principal");
  if (botonMenu instanceof HTMLButtonElement && menu) {
    botonMenu.addEventListener("click", () => {
      const abierto = botonMenu.getAttribute("aria-expanded") === "true";
      botonMenu.setAttribute("aria-expanded", String(!abierto));
      menu.classList.toggle("abierto", !abierto);
    });
    document.addEventListener("keydown", (evento) => {
      if (evento.key === "Escape" && botonMenu.getAttribute("aria-expanded") === "true") {
        botonMenu.setAttribute("aria-expanded", "false");
        menu.classList.remove("abierto");
        botonMenu.focus();
      }
    });
  }

  document.querySelectorAll<HTMLButtonElement>(".personaje-boton").forEach((boton) => {
    boton.addEventListener("click", () => {
      const abierto = boton.getAttribute("aria-expanded") === "true";
      const panel = document.getElementById(boton.getAttribute("aria-controls") ?? "");
      boton.setAttribute("aria-expanded", String(!abierto));
      boton.closest(".personaje-tarjeta")?.classList.toggle("abierta", !abierto);
      if (panel) panel.hidden = abierto;
    });
  });

  const calma = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const revelables = document.querySelectorAll<HTMLElement>("[data-revelar], .seccion, .tarjeta, .opcion, .personaje-tarjeta");
  if (calma) {
    revelables.forEach((nodo) => nodo.classList.add("visible"));
    return;
  }

  const observador = new IntersectionObserver(
    (entradas) => {
      entradas.forEach((entrada) => {
        if (!entrada.isIntersecting) return;
        entrada.target.classList.add("visible");
        observador.unobserve(entrada.target);
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
  );
  revelables.forEach((nodo) => observador.observe(nodo));
  window.setTimeout(() => {
    revelables.forEach((nodo) => nodo.classList.add("visible"));
  }, 1200);
}
