import { Check, Code, Target } from 'lucide-react'
import { useId, useState, type CSSProperties } from 'react'
import { CodePanel } from '../ui/CodePanel'
import { Icon } from '../ui/Icon'
import type { StepCode } from './types'

interface LessonTabsProps {
  youWillLearn: string[]
  learned: number
  /** This step's code, if any. The card opens on it. */
  code?: StepCode
  /** Lines in the lesson's longest snippet: the card keeps that height on every step, so nothing above or beside it moves. */
  codeLines: number
}

/**
 * The card at the foot of the step column: "You'll learn" (the lesson's
 * checklist, ticking as the steps pass) and, on a step with code, a Python tab
 * it opens on. Keyed by step in LessonPage, so each step starts on its own tab.
 */
export function LessonTabs({ youWillLearn, learned, code, codeLines }: LessonTabsProps) {
  const [tab, setTab] = useState<'learn' | 'code'>(code ? 'code' : 'learn')
  const id = useId()
  const codeTitle = code?.title ?? (code?.language === 'text' ? 'Pseudocode' : 'Python')
  const tabs = [
    { key: 'learn' as const, label: "You'll learn", icon: Target, count: `${learned}/${youWillLearn.length}` },
    ...(code ? [{ key: 'code' as const, label: codeTitle, icon: Code, count: null }] : []),
  ]
  return (
    <section className="card lesson-tabs" style={{ '--code-lines': codeLines } as CSSProperties} aria-label="About this lesson">
      <div className="lesson-tabs-bar" role="tablist" aria-label="Lesson notes">
        {tabs.map(t => (
          <button
            key={t.key}
            type="button"
            role="tab"
            id={`${id}-${t.key}-tab`}
            aria-selected={tab === t.key}
            aria-controls={`${id}-${t.key}`}
            className="lesson-tab"
            onClick={() => setTab(t.key)}
          >
            <Icon icon={t.icon} size={14} />
            {t.label}
            {t.count && <span className="tabular lesson-tab-count">{t.count}</span>}
          </button>
        ))}
      </div>
      {/* Both panels and a spacer as tall as the longest snippet share one grid cell, so the card keeps one height. */}
      <div className="lesson-tabs-body">
        {codeLines > 0 && <div className="lesson-tabs-spacer" aria-hidden="true" />}
        <div role="tabpanel" id={`${id}-learn`} aria-labelledby={`${id}-learn-tab`} inert={tab !== 'learn'} className={`lesson-tabs-panel${tab !== 'learn' ? ' is-hidden' : ''}`}>
          <ul className="checklist">
            {youWillLearn.map((item, i) => (
              <li key={i} className={i < learned ? 'is-done' : ''}>
                <span className="check" aria-hidden="true">
                  {i < learned && <Icon icon={Check} size={14} />}
                </span>
                <span>{item}</span>
                {i < learned && <span className="sr-only">(covered)</span>}
              </li>
            ))}
          </ul>
        </div>
        {code && (
          <div role="tabpanel" id={`${id}-code`} aria-labelledby={`${id}-code-tab`} inert={tab !== 'code'} className={`lesson-tabs-panel${tab !== 'code' ? ' is-hidden' : ''}`}>
            <CodePanel source={code.source} language={code.language} highlight={code.highlight} title={code.title} />
          </div>
        )}
      </div>
    </section>
  )
}
