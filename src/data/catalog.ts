/**
 * PRODUCTOS INVENTADOS de la tienda de demostración.
 * Formato: id | referencia | categoría | precio COP | nombre | descripción
 */
const NEW = `
100|TZ-01|tazas|45000|Taza Marea|Cerámica esmaltada con olas pintadas a mano. 350 ml, apta para microondas.
099|VL-01|velas|45000|Vela de lavanda en frasco|Cera de soya en frasco de vidrio reutilizable. Unas 40 horas de luz.
050|TZ-02|tazas|45000|Taza Gotas|Cerámica color coral con gotas claras. 350 ml, apta para microondas.
053|MT-01|materas|45000|Matera Carita|Matera de cerámica con carita sonriente y agujero de drenaje. La planta no está incluida.`
const REST = `
054|HG-01|hogar|45000|Cojín Sol|Cojín de 45 × 45 cm con sol bordado. La funda se quita para lavar.
055|VL-02|velas|45000|Vela Arco|Vela decorativa en forma de arco, de 14 cm de alto. Unas 12 horas de luz.
056|MT-02|materas|28000|Mini matera con suculenta|Suculenta natural en matera de 8 cm. Necesita luz y agua una vez por semana.
057|HG-02|hogar|62000|Florero Luna|Florero redondo de cerámica mate, de 22 cm de alto. Las flores no están incluidas.
058|RG-01|regalos|38000|Caja de galletas y té|Galletas con chips de chocolate y té de frutas, en caja lista para regalar.
059|RG-02|regalos|52000|Caja Cumpleaños|Caja sorpresa con taza, vela, dulces y tarjeta con tu mensaje.
060|VL-03|velas|34000|Vela de canela en frasco|Cera de soya con canela y naranja. Unas 30 horas de luz.
061|HG-03|hogar|22000|Portavasos de corcho|Juego de 4 portavasos de corcho natural, de 10 cm.`

export interface CatalogRow { id: string; ref: string; category: string; price: number; name: string; description: string; isNew: boolean }
const parse = (txt: string, isNew: boolean): CatalogRow[] =>
  txt.trim().split('\n').map((l) => {
    const [id, ref, category, price, name, description] = l.split('|') as [string, string, string, string, string, string]
    return { id, ref, category, price: Number(price), name, description, isNew }
  })
export const CATALOG = [...parse(NEW, true), ...parse(REST, false)]
