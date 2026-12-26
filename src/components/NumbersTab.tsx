import { Phone } from 'lucide-react'
import { KEY_NUMBERS, type KeyNumber } from '../lib/numbers.ts'

export function NumbersTab() {
  return (
    <main className="page">
      <h1>Key Numbers</h1>
      <p className="hint">Tap a number to call. Each one was checked on its official source on December 25, 2026.</p>
      {KEY_NUMBERS.map(({ title, urgent, numbers }) => (
        <section key={title} className={urgent ? 'numbers urgent' : 'numbers'}>
          <h2>{title}</h2>
          <NumberList numbers={numbers} />
        </section>
      ))}
    </main>
  )
}

export function NumberList({ numbers }: { numbers: KeyNumber[] }) {
  return (
    <ul>
      {numbers.map((n) => (
        <li key={n.name}>
          <div>
            <strong>{n.name}</strong>
            <span>{n.note}</span>
            <a href={n.source} target="_blank" rel="noreferrer" aria-label={`Official source for ${n.name}`}>Official source</a>
          </div>
          <a className="call" href={`tel:${n.phone.replace(/\D/g, '')}`} aria-label={`Call ${n.name}, ${n.phone}`}><Phone size={16} aria-hidden /> {n.phone}</a>
        </li>
      ))}
    </ul>
  )
}
