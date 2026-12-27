import { ChevronDown } from 'lucide-react'
import { PageTitle } from './bits.tsx'

/** Guía corta para quien usa el panel por primera vez. Los nombres entre comillas son los de los botones. */
const GUIDE: [string, string[]][] = [
  ['Me escribieron un pedido por WhatsApp', ['En Inicio, toca «Anotar venta o pedido».', 'Busca los productos y tócalos.', 'Elige «No, es un pedido» y escribe el nombre y la dirección.', 'Guarda. Los productos quedan apartados y el pedido aparece en Inicio.']],
  ['Llegó un pedido por la tienda', ['Aparece en Inicio, en «Pedidos por atender».', 'Ábrelo y toca una respuesta, por ejemplo «Confirmar el pedido». Se abre WhatsApp con el mensaje escrito: solo toca Enviar.', 'Cuando avance, toca el botón verde, que siempre dice lo que sigue: «Ya me llegó el pago» o «Ya lo entregué».']],
  ['Vendí algo en el local', ['Toca «Anotar venta o pedido» y elige los productos.', 'Toca «Sí, ya está vendido», elige cómo pagó y guarda. Las unidades se descuentan solas.']],
  ['Me preguntan cuánto vale un producto', ['Entra a Productos y búscalo.', 'Toca «Enviar por WhatsApp» y elige la conversación. El mensaje lleva el nombre y el precio.']],
  ['Me llegó mercancía', ['Entra a Productos y busca el producto.', 'Toca + para sumar unidades. Si lleva lotes, toca «Editar y lotes», luego «Agregar lote» y escribe el vencimiento y las unidades.', 'Si es un producto nuevo, usa «Agregar producto» en Inicio.']],
  ['Se canceló un pedido', ['Abre el pedido y toca «Cancelar pedido» dos veces. Las unidades vuelven solas al inventario.']],
]

export const Help = () => (
  <>
    <PageTitle>¿Cómo se usa?</PageTitle>
    <div className="space-y-4">{GUIDE.map(([title, steps]) => (
      <details key={title} className="glass group rounded-card">
        <summary className="flex min-h-16 list-none items-center justify-between gap-4 px-5 py-4 text-lg font-medium [&::-webkit-details-marker]:hidden">{title}<ChevronDown className="flex-none transition-transform group-open:rotate-180" /></summary>
        <ol className="list-decimal space-y-2 pr-5 pb-5 pl-10">{steps.map((s) => <li key={s}>{s}</li>)}</ol>
      </details>
    ))}</div>
  </>
)
