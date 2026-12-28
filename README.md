# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/README.md) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## Country data

The site reads `public/data/countries.json`; it needs no external API.

- Countries: [mledoze/countries](https://github.com/mledoze/countries) (ODbL)
- Population: World Bank (2025), with Wikipedia and Worldometer for small territories
- Flags: [flag-icons](https://github.com/lipis/flag-icons) (MIT)
- Globe outlines: [world-atlas](https://github.com/topojson/world-atlas), from Natural Earth, simplified into `public/data/globe.json`
