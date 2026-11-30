// The bookmark on a post (owner, 1 Dec 2026: "save a post like on Instagram"): one tap saves, another removes; the change is said
// to screen readers and shown in a small message.
import { useState } from 'react'
import { useI18n } from '../i18n'
import { useSaved } from '../savedStore'
import { Icon } from './icons'

export function SaveButton({ postId, title, pill, className = '' }: { postId: string; title: string; /** with the word beside the icon */ pill?: boolean; className?: string }) {
  const { t } = useI18n()
  const { isSaved, toggle } = useSaved()
  const [said, setSaid] = useState('')
  const on = isSaved(postId)
  const go = async () => { const now = await toggle(postId); setSaid(t(now ? 'sv.done' : 'sv.undone')) }
  return (
    <>
      <button type="button" aria-pressed={on} aria-label={t(on ? 'sv.unsaveOf' : 'sv.saveOf', { p: title })} title={t(on ? 'sv.saved' : 'sv.save')}
        onClick={() => void go()} className={`sv-btn ${pill ? 'is-pill' : ''} ${on ? 'is-on' : ''} ${className}`}>
        <Icon name={on ? 'saved' : 'save'} size={pill ? 17 : 18} />{pill && <span>{t(on ? 'sv.saved' : 'sv.save')}</span>}
      </button>
      <span role="status" className="sr-only">{said}</span>
    </>
  )
}
