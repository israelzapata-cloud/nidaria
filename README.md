# Nidaria

**Demo:** https://nidaria.vercel.app

**EN.** Demo online shop with a management dashboard. The brand, products and sales are made up. The interface is in Spanish.
**ES.** Tienda en línea de demostración con panel de gestión. La marca, los productos y las ventas son inventados.

- Shop: catalog, typo-tolerant search, gifts by budget, cart, checkout and a WhatsApp order message.
- Dashboard (`/admin`, PIN `1234`): orders, stock by variant, expenses and monthly profit.
- Assistant: rule-based answers. It can also use Claude when a server with an API key is available.
- No database: each visitor's data stays in their own browser. Nothing is charged or delivered.
- Product photos: 3D scenes rendered in the browser with three.js, saved as AVIF and WebP in several sizes.

React, TypeScript, Vite and Tailwind CSS. Built with my own knowledge and AI tools like Claude Code.

```
npm install
npm run dev     # http://localhost:5175
npm test
```

## Publicar en Vercel

Está en https://nidaria.vercel.app. Se subió como archivo, así que un `git push` no la actualiza sola: en vercel.com/new sube un `.zip` de esta carpeta, sin `node_modules` ni `dist`, y elige **Deploy to an existing project instead**. `vercel.json` ya trae la configuración. No agregues ninguna clave: publicada, la demo usa las respuestas automáticas.
