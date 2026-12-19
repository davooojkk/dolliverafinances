# dolliverafinances

Aplicación web personal para administrar las finanzas del hogar por mes calendario:
gastos variables, gastos fijos, ingresos, presupuestos por categoría e inversión.

HTML, CSS y JavaScript vanilla con ES Modules. Sin frameworks, sin backend y sin build.
Los datos se guardan en `localStorage` de forma versionada y todos los montos se manejan
en centavos enteros.

## Cómo correrla

Los ES Modules requieren servir los archivos por HTTP (no abrir `index.html` con `file://`).

Con Python:

```bash
python -m http.server 8080
```

Con Node:

```bash
npx serve .
```

Luego abrir <http://localhost:8080>.

## Estructura

```
index.html          contenedores vacíos de la app
css/                tokens, base, componentes, vistas, tema claro, impresión
js/
  config.js         constantes y catálogos iniciales
  main.js           arranque
  app.js            estado y acciones (coordinador)
  calculos/         funciones puras de cálculo
  storage/          persistencia versionada y migraciones
  eventos/          listeners delegados
  render/           único dueño de escribir el DOM
  util/             fechas e identificadores
icons/              iconos SVG de la marca
vendor/             Chart.js local (versión fijada)
```

## Estado del desarrollo

En construcción por hitos: fundamentos y gastos/mes completos; siguen ingresos/inversión,
fijos/ajustes e historial. La rama `main` conserva la versión publicada anterior; el
desarrollo avanza en `dev`.
