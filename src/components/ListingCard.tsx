import { Bookmark, CalendarPlus, ChevronRight, Clock, ExternalLink, MapPin, Navigation, Phone, Ticket } from 'lucide-react'
import { isExpired, isFree, isOpenNow, isToday, type Listing } from '../../supabase/functions/_shared/domain.ts'
import { dateBlock, directionsUrl, downloadCalendar, eventWhen, freshness, fullAddress, phoneLink, shortAddress } from '../lib/format.ts'
import { Accuracy } from './Accuracy.tsx'
import { Sheet } from './Sheet.tsx'

export type CardProps = {
  listing: Listing
  saved: boolean
  signedIn: boolean
  askToSignIn: (reason: string) => void
  onSave: (l: Listing) => void
  onChange: (id: string, change: Partial<Listing>) => void
}

const SOURCES: Record<Listing['source_type'], string> = {
  official_dataset: 'Official data',
  scraped: 'Collected from the web',
  community_submitted: 'Shared by the community',
}

function Status({ listing: l }: { listing: Listing }) {
  const fresh = freshness(l)
  const badge = isExpired(l)
    ? null
    : l.type === 'event'
      ? isOpenNow(l) ? 'Happening Now' : isToday(l.event_date) ? 'Happening Today' : null
      : isOpenNow(l) ? 'Open Now' : null
  return (
    <div className="status">
      <span className={`fresh ${fresh.tone}`}>{fresh.label}</span>
      {badge && <span className="badge">{badge}</span>}
      {isExpired(l) && <span className="ended">Ended</span>}
    </div>
  )
}

function Tags({ listing: l }: { listing: Listing }) {
  return (
    <div className="tags">
      <span>{l.category}</span>
      <span className={isFree(l) ? 'free' : ''}>{l.type === 'event' && isFree(l) ? 'Free' : l.cost}</span>
    </div>
  )
}

function Actions({ listing: l, saved, onSave }: CardProps) {
  return (
    <div className="actions">
      <a className="button" href={directionsUrl(l)} target="_blank" rel="noreferrer">
        <Navigation size={16} /> Get Directions
      </a>
      <button type="button" className="button outline" aria-pressed={saved} onClick={() => onSave(l)}>
        <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} />
        {saved ? 'Saved' : l.type === 'event' ? 'Remind Me' : 'Save'}
      </button>
    </div>
  )
}

export function ListingCard({ reason, onOpen, ...props }: CardProps & { reason?: string; onOpen: (l: Listing) => void }) {
  const l = props.listing
  const date = l.type === 'event' && l.event_date ? dateBlock(l.event_date) : null
  const when = date ? eventWhen(l) : l.schedule_text
  const phone = l.phone && phoneLink(l.phone)
  return (
    <article className="card">
      <Status listing={l} />
      <div className="card-head">
        {date && (
          <div className="date" aria-hidden="true">
            <span>{date.weekday}</span>
            <strong>{date.day}</strong>
            <span>{date.month}</span>
          </div>
        )}
        <div>
          <h3>
            <button type="button" onClick={() => onOpen(l)}>{l.title}</button>
          </h3>
          <p className="kind">{l.category}</p>
        </div>
      </div>
      {reason && <p className="reason">{reason}</p>}
      <ul className="facts">
        {when && <li><Clock size={18} aria-label="When" /> {when}</li>}
        <li><MapPin size={18} aria-label="Where" /> {shortAddress(l)}</li>
        {phone && <li><Phone size={18} aria-label="Phone" /> <a href={phone.href}>{phone.label}</a></li>}
        <li><Ticket size={18} aria-label="Cost and who can come" /> <span><strong>{l.cost}</strong>{l.eligibility && ` · ${l.eligibility}`}</span></li>
      </ul>
      <Actions {...props} />
      <button type="button" className="text-button more" aria-label={`More about ${l.title}`} onClick={() => onOpen(l)}>
        More details <ChevronRight size={16} />
      </button>
    </article>
  )
}

export function DetailSheet({ onClose, ...props }: CardProps & { onClose: () => void }) {
  const l = props.listing
  const phone = l.phone && phoneLink(l.phone)
  return (
    <Sheet label={l.title} onClose={onClose}>
      <Status listing={l} />
      <h2>{l.title}</h2>
      <Tags listing={l} />
      <dl>
        <dt>When</dt>
        <dd>
          {l.type === 'event' ? eventWhen(l) : l.schedule_text || 'Hours not listed'}
          {l.type === 'event' && l.schedule_text && <small>{l.schedule_text}</small>}
        </dd>
        <dt>Where</dt>
        <dd>
          {fullAddress(l)}
          {l.transit_note && <small>{l.transit_note}</small>}
        </dd>
        {phone && (
          <>
            <dt>Phone</dt>
            <dd><a href={phone.href}>{phone.label}</a></dd>
          </>
        )}
        <dt>Cost</dt>
        <dd>{l.cost}</dd>
        {l.eligibility && (
          <>
            <dt>Who can come</dt>
            <dd>{l.eligibility}</dd>
          </>
        )}
        <dt>What to know</dt>
        <dd>
          <ul>{l.what_to_know.map((w) => <li key={w}>{w}</li>)}</ul>
        </dd>
        {l.tags.length > 0 && (
          <>
            <dt>Good for</dt>
            <dd>{l.tags.join(', ')}</dd>
          </>
        )}
        <dt>Source</dt>
        <dd>{SOURCES[l.source_type]}{l.second_source_url && '. A second source agrees on the key facts.'}</dd>
      </dl>
      {l.flag_count > 0 && (
        <p className="notice">
          Neighbors have flagged a change here {l.flag_count === 1 ? 'once' : `${l.flag_count} times`}. Check before you go.
        </p>
      )}
      <Actions {...props} />
      <div className="links">
        {l.type === 'event' && !isExpired(l) && (
          <button type="button" className="text-button" onClick={() => downloadCalendar(l)}>
            <CalendarPlus size={16} /> Add to calendar
          </button>
        )}
        {l.source_url && (
          <a className="text-button" href={l.source_url} target="_blank" rel="noreferrer">
            <ExternalLink size={16} /> Original source
          </a>
        )}
        {l.second_source_url && (
          <a className="text-button" href={l.second_source_url} target="_blank" rel="noreferrer">
            <ExternalLink size={16} /> {l.type === 'event' ? 'Event page' : 'Second source'}
          </a>
        )}
      </div>
      <Accuracy listing={l} signedIn={props.signedIn} askToSignIn={props.askToSignIn} onChange={props.onChange} />
    </Sheet>
  )
}
