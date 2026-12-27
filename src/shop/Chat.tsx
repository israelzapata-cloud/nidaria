import { MessageCircle, SendHorizontal } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useDB } from '../data/hooks.ts'
import { chatFacts, guided, MAX_QUESTION, MAX_TURNS, type ChatFacts, type ChatReply, type ChatTurn } from '../lib/chat.ts'
import { totalStock } from '../lib/pricing.ts'
import { waLink } from '../lib/util.ts'
import { toast } from '../ui/toast.tsx'
import { Modal, Photo, Price, WhatsAppIcon } from '../ui/ui.tsx'

type Msg = { id: number; from: 'user'; text: string } | ({ id: number; from: 'bot' } & ChatReply)
const IDEAS = ['Un regalo de menos de $50.000', '¿Qué hay en promoción?', '¿Cuánto cuesta el envío?', '¿Cómo puedo pagar?']

/** La conversación como la espera la IA. Sus propias respuestas van con el mismo formato en que las dio. */
const turns = (log: Msg[]): ChatTurn[] => {
  const all = log.map((m): ChatTurn => (m.from === 'user' ? { role: 'user', content: m.text } : { role: 'assistant', content: JSON.stringify({ text: m.text, products: m.products, person: m.person }) }))
  const recent = all.slice(-(MAX_TURNS - 1))
  return recent.slice(recent.findIndex((t) => t.role === 'user'))
}
async function askAI(facts: ChatFacts, log: Msg[]): Promise<ChatReply | null> {
  try {
    const res = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ facts, turns: turns(log) }), signal: AbortSignal.timeout(45_000) })
    return res.ok ? await res.json() as ChatReply : null
  } catch { return null }
}

/** Asistente de la tienda. Con la IA conectada responde ella; sin conexión, o si falla, responden las reglas de `guided`. */
export function Chat({ hidden }: { hidden: boolean }) {
  const db = useDB(), { settings: s, products } = db
  const [open, setOpen] = useState(false), [log, setLog] = useState<Msg[]>([]), [text, setText] = useState(''), [busy, setBusy] = useState(false)
  const [ai, setAi] = useState<boolean | null>(null), [byAI, setByAI] = useState(false)
  const end = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null), next = useRef(1), talk = useRef(0)

  useEffect(() => {
    if (!open || ai !== null) return
    // En una publicación sin servidor esta dirección no existe: quedan las respuestas automáticas.
    fetch('/api/chat').then((r) => r.json()).then((d: { ai?: boolean }) => { setAi(!!d.ai); setByAI(!!d.ai) }, () => setAi(false))
  }, [open, ai])
  // En el celular no se abre el teclado de entrada: taparía las sugerencias.
  useEffect(() => { if (open && matchMedia('(pointer: fine)').matches) requestAnimationFrame(() => input.current?.focus()) }, [open])
  useEffect(() => { if (open && log.length) end.current?.scrollIntoView({ block: 'end', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }, [open, log, busy])

  const send = async (q: string) => {
    const question = q.trim().slice(0, MAX_QUESTION)
    if (!question || busy) return
    const facts = chatFacts(db), mine = talk.current, last = log.findLast((m) => m.from === 'bot')
    const asked: Msg[] = [...log, { id: next.current++, from: 'user', text: question }]
    setLog(asked); setText(''); setBusy(true)
    const smart = ai ? await askAI(facts, asked) : await new Promise<null>((r) => { setTimeout(() => r(null), 350) })
    if (talk.current !== mine) return
    setByAI(!!smart)
    setLog([...asked, { id: next.current++, from: 'bot', ...(smart ?? guided(question, facts, last?.products)) }])
    setBusy(false)
  }
  const restart = () => { talk.current++; setLog([]); setText(''); setBusy(false); setByAI(!!ai) }
  const submit = (e: FormEvent) => { e.preventDefault(); void send(text) }

  const question = log.findLast((m) => m.from === 'user')?.text
  const whatsapp = 'btn neu w-full gap-2'
  const bubble = 'w-fit max-w-[88%] whitespace-pre-line rounded-2xl px-4 py-2.5 leading-snug wrap-anywhere'

  return (
    <>
      {!hidden && <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label="Pregúntanos, abrir el asistente" className="neu-vino fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 flex h-14 min-w-14 items-center justify-center gap-2 rounded-full sm:px-5"><MessageCircle size={24} /><span className="hidden font-medium sm:inline">Pregúntanos</span></button>}
      <Modal open={open} onClose={() => setOpen(false)} title="Pregúntanos" side footer={
        <div className="space-y-3">
          <form onSubmit={submit} className="flex gap-2">
            <input ref={input} className="field" value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_QUESTION} placeholder="Escribe tu pregunta" aria-label="Tu pregunta" autoComplete="off" enterKeyHint="send" />
            <button type="submit" disabled={busy || !text.trim()} aria-label="Enviar" className="neu-vino grid size-12 flex-none place-items-center rounded-full disabled:opacity-45"><SendHorizontal size={20} /></button>
          </form>
          <p className="flex items-center justify-between gap-3 text-sm text-humo">
            <span>{byAI ? 'Responde una IA. Puede fallar.' : 'Respuestas automáticas'}</span>
            {log.length > 0 && <button type="button" onClick={restart} className="min-h-11 flex-none underline underline-offset-4">Empezar de nuevo</button>}
          </p>
        </div>
      }>
        <div role="log" aria-label="Conversación" aria-busy={busy} className="flex flex-col gap-3 pt-1">
          <p className={`${bubble} border border-linea bg-white/75`}>Hola, soy el asistente virtual de {s.storeName}. ¿Qué estás buscando?</p>
          {log.map((m) => m.from === 'user' ? <p key={m.id} className={`${bubble} self-end bg-vino text-nube`}><span className="sr-only">Tú: </span>{m.text}</p> : (
            <div key={m.id} className="space-y-2">
              <p className={`${bubble} border border-linea bg-white/75`}><span className="sr-only">Asistente: </span>{m.text}</p>
              {m.products.map((id) => {
                const p = products.find((x) => x.id === id && x.active)
                return p && (
                  <Link key={id} to={`/producto/${id}`} className="flex items-center gap-3 rounded-2xl border border-linea bg-white/75 p-2 pr-4 transition-colors hover:border-vino">
                    <Photo src={p.images[0]} alt="" sizes="64px" className="size-16 flex-none rounded-xl" />
                    <span className="min-w-0"><span className="block leading-snug">{p.name}</span>{totalStock(p) ? <Price product={p} /> : <span className="text-humo">Agotado</span>}</span>
                  </Link>
                )
              })}
              {m.person && (s.whatsapp
                ? <a className={whatsapp} href={waLink(s.whatsapp, `Hola ${s.storeName}, tengo una consulta: ${question ?? ''}`)} target="_blank" rel="noopener noreferrer"><WhatsAppIcon size={20} />Hablar con una persona</a>
                : <button type="button" className={whatsapp} onClick={() => toast('Falta escribir el WhatsApp del negocio en Ajustes del panel')}><WhatsAppIcon size={20} />Hablar con una persona</button>)}
            </div>
          ))}
          {busy && <p className={`${bubble} border border-linea bg-white/75 text-humo`}>Escribiendo…</p>}
          {!log.length && <div className="flex flex-wrap gap-2 pt-1">{IDEAS.map((t) => <button key={t} type="button" onClick={() => void send(t)} className="min-h-11 rounded-full border border-vino/40 px-4 text-left text-[0.95rem] text-vino transition-colors hover:bg-vino hover:text-nube">{t}</button>)}</div>}
          <div ref={end} />
        </div>
      </Modal>
    </>
  )
}
