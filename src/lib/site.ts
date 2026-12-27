/** Se publican dos sitios desde el mismo código: la tienda, sin nada del panel, y el panel, solo para el equipo. Sin definir (desarrollo), van juntos. */
export const PANEL = import.meta.env.VITE_SITIO === 'panel'
export const SHOP = import.meta.env.VITE_SITIO === 'tienda'
export const SHOP_URL = import.meta.env.VITE_TIENDA_URL || '/'
