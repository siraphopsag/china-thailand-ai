import { useState, type ReactNode } from 'react'
import { LANGS, useI18n } from '../i18n'
import { ACCENTS, TEXT_SCALE, TEXT_SIZES, useTheme } from '../theme'
import { NavLink } from '../store'
import { useMatch } from '../matchData'
import { Icon, type IconName } from '../components/icons'
import { useConfirm } from '../components/confirm'
import { motionOff, setMotionOff } from '../components/ui/background-paths'
import { Page, useDemoToolsOn } from './match'

/**
 * Settings in the iPhone style (owner, 29 Nov 2026: "old and plain"; chosen: grouped rows with a coloured icon each, switches
 * and segmented controls, and a preview that changes with the chosen colour and text size). Every choice is kept on this
 * device. Groups: display · smoothness and motion · data on this device (the demo build only) · more (links).
 */
type Cat = 'pay' | 'time' | 'home' | 'safe' | 'doc' | 'place' | 'people' | 'lang'
export function Row({ icon, cat, label, hint, children, stack, id }: { icon: IconName; cat: Cat; label: ReactNode; hint?: ReactNode; children?: ReactNode; stack?: boolean; id?: string }) {
  return (
    <div className={`ios-row ${stack ? 'is-stack' : ''} cat-${cat}`}>
      <span className="ios-ic" aria-hidden><Icon name={icon} size={16} /></span>
      <span className="ios-label" id={id}>{label}{hint && <small>{hint}</small>}</span>
      {children && <div className={stack ? 'w-full' : 'shrink-0 ml-auto'}>{children}</div>}
    </div>
  )
}
export function LinkRow({ to, icon, cat, label, hint }: { to: string; icon: IconName; cat: Cat; label: string; hint?: string }) {
  return (
    <NavLink to={to} className={`ios-row cat-${cat}`}>
      <span className="ios-ic" aria-hidden><Icon name={icon} size={16} /></span>
      <span className="ios-label">{label}{hint && <small>{hint}</small>}</span>
      <Icon name="right" size={16} className="ios-chev" />
    </NavLink>
  )
}
/** a segmented control; `label` names the group for screen readers */
function Seg<T extends string>({ value, options, onPick, label, full }: { value: T; options: { v: T; text: ReactNode; lang?: string }[]; onPick: (v: T) => void; label: string; full?: boolean }) {
  return (
    <div role="group" aria-label={label} className={`segc ${full ? 'is-full' : ''}`}>
      {options.map((o) => <button key={o.v} type="button" lang={o.lang} aria-pressed={value === o.v} onClick={() => onPick(o.v)}>{o.text}</button>)}
    </div>
  )
}

export function SettingsPage() {
  const { t, lang, setLang } = useI18n()
  const { theme, toggle, accent, setAccent, textSize, setTextSize, liteMode, setLiteMode, lite, liteByAuto } = useTheme()
  const [accentMsg, setAccentMsg] = useState('')
  const { reset, mode, demo } = useMatch()
  const [demoOn, setDemoOn] = useDemoToolsOn()
  const [done, setDone] = useState(false)
  const [motion, setMotion] = useState(() => !motionOff())
  const [ask, askDialog] = useConfirm()
  const sizeName = (s: (typeof TEXT_SIZES)[number]) => t(`m.settings.text.${s}` as never)
  return (
    <Page title={t('m.settings.title')} sub={t('st2.sub')}>
      {/* the preview: a job card drawn with the chosen colour and text size (owner, 29 Nov 2026) */}
      <section className="st-preview space-y-1.5" aria-labelledby="st-prev">
        <h2 id="st-prev" className="text-xs font-semibold text-muted">{t('st2.preview')}</h2>
        <div className="st-preview-card" aria-hidden>
          <span className="ios-ic !bg-primary !w-9 !h-9 rounded-lg"><Icon name="meals" size={17} /></span>
          <span className="min-w-0 flex-1"><b className="block truncate">{t('st2.preview.job')}</b><span className="block text-xs text-muted truncate">{t('st2.preview.meta')}</span></span>
          <span className="btn-primary !min-h-[30px] !px-2.5 text-xs pointer-events-none">{t('st2.preview.btn')}</span>
        </div>
        <p className="text-xs text-muted hidden sm:block">{t('st2.preview.d')}</p>
      </section>

      {/* computer (owner, 30 Nov 2026: "use the space"): three columns from a wide screen — the look, smoothness and data, more */}
      <div className="grid lg:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
        <section aria-labelledby="st-look">
          <h2 id="st-look" className="ios-h">{t('st2.g.look')}</h2>
          <div className="ios-group">
            <Row icon="language" cat="lang" label={t('m.settings.lang')}>
              <Seg label={t('m.settings.lang')} value={lang} onPick={setLang} options={LANGS.map((l) => ({ v: l.id, text: l.label, lang: l.html }))} />
            </Row>
            <Row icon={theme === 'dark' ? 'dark' : 'light'} cat="time" label={t('m.settings.theme')}>
              <Seg label={t('m.settings.theme')} value={theme} onPick={(m) => theme !== m && toggle()} options={(['light', 'dark'] as const).map((m) => ({ v: m, text: <><Icon name={m} size={15} />{t(m === 'light' ? 'm.settings.light' : 'm.settings.dark')}</> }))} />
            </Row>
            {/* text size (owner, 30 Nov 2026: "a slider feels like it does not move — we only have a few steps"): five buttons in a row,
                each a letter at that size with its name; tap one to pick it. The letters use fixed pixels so the row never changes size. */}
            <Row icon="edit" cat="doc" label={t('m.settings.text')} hint={t('st2.size.now', { s: sizeName(textSize) })} stack>
              <div role="group" aria-label={t('m.settings.text')} className="size-pick">{TEXT_SIZES.map((s) => (
                <button key={s} type="button" aria-pressed={textSize === s} aria-label={sizeName(s)} onClick={() => setTextSize(s)}>
                  <span aria-hidden className="size-pick-a" style={{ fontSize: `${16 * TEXT_SCALE[s]}px` }}>{t('st2.size.small')}</span>
                  <span aria-hidden className="size-pick-n">{sizeName(s)}</span>
                </button>))}</div>
              <p className="text-xs text-muted mt-1.5">{t('m.settings.text.d')}</p>
            </Row>
            {/* accent colour (owner, Oct 2026): round swatches; the name is the button's label and is said after a change */}
            <Row icon="wand" cat="people" label={t('m.settings.accent')} hint={t('st2.accent.now', { c: t(`m.accent.${accent}` as never) })} stack>
              <div role="group" aria-label={t('m.settings.accent')} className="flex flex-wrap gap-2.5 py-0.5">{ACCENTS.map((a) => (
                <button key={a} type="button" aria-pressed={accent === a} aria-label={t(`m.accent.${a}` as never)} title={t(`m.accent.${a}` as never)}
                  onClick={() => { setAccent(a); setAccentMsg(t('m.settings.accentDone', { c: t(`m.accent.${a}` as never) })) }}
                  className={`swc swatch-${a}`}>{accent === a && <Icon name="check" size={15} />}</button>))}</div>
              <p className="text-xs text-muted mt-1">{t('m.settings.accent.d')}</p>
              <p role="status" className="sr-only">{accentMsg}</p>
            </Row>
          </div>
          <p className="ios-foot">{t('st2.foot.look')}</p>
        </section>

        <div className="space-y-3 xl:contents">
          <div className="space-y-3">
          <section aria-labelledby="st-smooth">
            <h2 id="st-smooth" className="ios-h">{t('st2.g.smooth')}</h2>
            <div className="ios-group">
              {/* the home hero's moving lines (WCAG 2.2.2: a way to stop them; owner asked for no button on the hero itself) */}
              <Row icon="renew" cat="place" id="st-motion" label={t('m.settings.motion')} hint={t('m.settings.motion.d')}>
                <button type="button" role="switch" className="sw" aria-checked={motion} aria-labelledby="st-motion" onClick={() => { setMotion(!motion); setMotionOff(motion) }} />
              </Row>
              {/* fewer effects for older phones (owner, Oct 2026) */}
              <Row icon="gauge" cat="pay" label={t('m.settings.lite')} hint={<>{t('m.settings.lite.now', { s: t(lite ? 'm.settings.lite.isOn' : 'm.settings.lite.isOff') })}{liteByAuto && ` · ${t('m.settings.lite.byAuto')}`}</>} stack>
                <Seg full label={t('m.settings.lite')} value={liteMode} onPick={setLiteMode} options={(['auto', 'on', 'off'] as const).map((m) => ({ v: m, text: t(m === 'auto' ? 'm.settings.lite.auto' : m === 'on' ? 'm.settings.on' : 'm.settings.off') }))} />
              </Row>
            </div>
            <p className="ios-foot">{t('m.settings.lite.d')}</p>
          </section>

          {/* the demo clock and tools, for presenting (owner, 1 Dec 2026): off unless switched on here */}
          {demo && (
            <section aria-labelledby="st-demo">
              <h2 id="st-demo" className="ios-h">{t('dt.h')}</h2>
              <div className="ios-group">
                <Row icon="sim" cat="time" id="st-demo-l" label={t('dt.show')} hint={t('dt.show.d')}>
                  <button type="button" role="switch" className="sw" aria-checked={demoOn} aria-labelledby="st-demo-l" onClick={() => setDemoOn(!demoOn)} />
                </Row>
              </div>
            </section>
          )}
          {mode === 'local' && (
            <section aria-labelledby="st-data">
              <h2 id="st-data" className="ios-h">{t('st2.g.data')}</h2>
              <div className="ios-group">
                <button type="button" className="ios-row cat-safe" onClick={async () => { if (await ask(t('m.settings.reset.d'), { yes: t('m.settings.reset'), danger: true })) { reset(); setDone(true) } }}>
                  <span className="ios-ic" aria-hidden><Icon name="eraser" size={18} /></span>
                  <span className="ios-label text-danger-fg font-semibold">{t('m.settings.reset')}</span>
                </button>
              </div>
              <p className="ios-foot">{t('m.settings.reset.d')}</p>
              <p role="status" className="ios-foot font-medium">{done && t('m.settings.resetDone')}</p>
            </section>
          )}
          </div>

          <section aria-labelledby="st-more">
            <h2 id="st-more" className="ios-h">{t('st2.g.more')}</h2>
            <nav className="ios-group" aria-labelledby="st-more">
              <LinkRow to="help" icon="help" cat="time" label={t('m.help')} />
              <LinkRow to="member" icon="crown" cat="home" label={t('m.member')} />
              <LinkRow to="privacy" icon="lock" cat="people" label={t('nav.privacy')} />
              <LinkRow to="terms" icon="documents" cat="doc" label={t('m.tm.title')} />
            </nav>
          </section>
        </div>
      </div>
      {askDialog}
    </Page>
  )
}
