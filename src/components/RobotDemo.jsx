import { useEffect, useMemo, useRef, useState } from 'react'

/**
 * Demonstration stage.
 *
 * Renders the robot's structured demonstration as a real, step-by-step visual
 * walkthrough instead of a wall of text. The subject decides the stage:
 *   math    → worked solution lines with the live expression highlighted
 *   catering→ interactive portion scaler that rescales every ingredient
 *   network → clickable packet-path trace the student can send hop by hop
 *   code    → terminal that runs each step and prints its real output
 *   steps   → animated checklist of the procedure
 */
export default function RobotDemo({ demo, accent = '#35cda3', narrate }) {
  const steps = demo?.steps || []
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const lastNarrated = useRef(-1)

  useEffect(() => {
    setIndex(0)
    setPlaying(false)
    lastNarrated.current = -1
  }, [demo?.title, steps.length])

  useEffect(() => {
    if (!playing) return undefined
    if (index >= steps.length - 1) {
      setPlaying(false)
      return undefined
    }
    const timer = setTimeout(() => setIndex((current) => Math.min(current + 1, steps.length - 1)), 3800)
    return () => clearTimeout(timer)
  }, [playing, index, steps.length])

  useEffect(() => {
    if (!narrate || !steps[index] || lastNarrated.current === index) return
    lastNarrated.current = index
    narrate(`${steps[index].title}. ${steps[index].detail || ''}`)
  }, [index, narrate, steps])

  const progress = steps.length ? ((index + 1) / steps.length) * 100 : 0
  const active = steps[index] || { title: '', detail: '' }

  const stage = useMemo(() => {
    const props = { steps, index, setIndex, accent }
    switch (demo?.simulation) {
      case 'math':
        return <MathStage {...props} />
      case 'catering':
        return <CateringStage {...props} />
      case 'network':
        return <NetworkStage {...props} />
      case 'code':
        return <CodeStage {...props} />
      default:
        return <StepsStage {...props} />
    }
  }, [demo?.simulation, steps, index, accent])

  if (!steps.length) return null

  return (
    <div className="rt-demo" aria-label={`Demonstration: ${demo.title}`}>
      <div className="rt-demo-head">
        <div style={{ flex: 1, minWidth: 0 }}>
          <p className="rt-demo-title">{demo.title}</p>
          <p className="rt-demo-tag">
            {demo.simulation === 'steps' ? 'step-by-step walkthrough' : `${demo.simulation} demonstration`} · step {index + 1} of {steps.length}
          </p>
        </div>
        <div className="rt-demo-controls">
          <button type="button" aria-label="Previous step" disabled={index === 0} onClick={() => setIndex(Math.max(0, index - 1))}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M15 18l-6-6 6-6" /></svg>
          </button>
          <button
            type="button"
            data-primary="true"
            aria-label={playing ? 'Pause demonstration' : 'Play demonstration'}
            onClick={() => {
              if (!playing && index === steps.length - 1) setIndex(0)
              setPlaying(!playing)
            }}
          >
            {playing ? (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1" /><rect x="14" y="4" width="4" height="16" rx="1" /></svg>
            ) : (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8z" /></svg>
            )}
          </button>
          <button type="button" aria-label="Next step" disabled={index >= steps.length - 1} onClick={() => setIndex(Math.min(steps.length - 1, index + 1))}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M9 6l6 6-6 6" /></svg>
          </button>
        </div>
      </div>

      <div className="rt-track"><span style={{ width: `${progress}%` }} /></div>

      <div className="rt-stage">
        {stage}

        <div className="rt-step-detail">
          <strong style={{ display: 'block', marginBottom: 2 }}>{active.title}</strong>
          {active.detail}
          {active.expression && <div className="rt-expression">{active.expression}</div>}
          {active.tip && (
            <div className="rt-tip">
              <span aria-hidden="true">💡</span>
              <span>{active.tip}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/* --------------------------------------------------------------------- math */

function MathStage({ steps, index, setIndex, accent }) {
  const lines = steps.slice(0, index + 1).filter((step) => step.expression)
  return (
    <div>
      <p className="rt-sim-label"><span>Worked solution</span><span>every line shown</span></p>
      <div className="rt-term" style={{ marginTop: '0.35rem' }}>
        {lines.length === 0 && <span>Reading the problem…</span>}
        {lines.map((step, position) => (
          <div
            key={`${step.expression}-${position}`}
            style={{
              opacity: position === lines.length - 1 ? 1 : 0.55,
              color: position === lines.length - 1 ? accent : undefined,
              fontWeight: position === lines.length - 1 ? 700 : 400
            }}
          >
            {step.expression}
          </div>
        ))}
      </div>
      <div className="rt-nodes" style={{ marginTop: '0.4rem' }}>
        {steps.map((step, position) => (
          <button
            key={`${step.title}-${position}`}
            type="button"
            className="rt-node"
            data-active={position === index}
            data-passed={position < index}
            onClick={() => setIndex(position)}
            title={step.title}
          >
            {position + 1}
          </button>
        ))}
      </div>
    </div>
  )
}

/* ----------------------------------------------------------------- catering */

const UNIT_PATTERN = /(\d+(?:[.,]\d+)?)\s?(g|kg|ml|l|litres?|liters?|cups?|tbsp|tsp|oz|lb|cloves?|slices?|eggs?)\b/gi

function CateringStage({ steps, index, accent }) {
  const [servings, setServings] = useState(4)
  const base = 4

  const quantities = useMemo(() => {
    const found = []
    steps.slice(0, index + 1).forEach((step) => {
      const text = `${step.title}. ${step.detail || ''}`
      const matches = text.matchAll(UNIT_PATTERN)
      for (const match of matches) {
        const amount = Number(String(match[1]).replace(',', '.'))
        if (!Number.isFinite(amount)) continue
        found.push({ amount, unit: match[2].toLowerCase(), scaled: amount * (servings / base) })
      }
    })
    return found.slice(0, 8)
  }, [steps, index, servings])

  return (
    <div className="rt-sim">
      <div className="rt-sim-label">
        <span>Portion simulator</span>
        <span>{servings} servings</span>
      </div>
      <input
        type="range"
        min="1"
        max="12"
        value={servings}
        aria-label="Number of servings"
        onChange={(event) => setServings(Number(event.target.value))}
      />
      {quantities.length === 0 ? (
        <p className="rt-sim-out" style={{ opacity: 0.7 }}>Move through the steps — every measured quantity appears here and rescales live.</p>
      ) : (
        <ul className="rt-sim-out" style={{ marginTop: '0.3rem', display: 'grid', gap: '2px' }}>
          {quantities.map((item, position) => (
            <li key={`${item.unit}-${position}`} style={{ listStyle: 'none' }}>
              <span style={{ color: accent }}>●</span> {formatAmount(item.scaled)} {item.unit}
              <span style={{ opacity: 0.5 }}> (was {formatAmount(item.amount)} for {base})</span>
            </li>
          ))}
        </ul>
      )}
      <p className="rt-sim-out" style={{ marginTop: '0.35rem', opacity: 0.6 }}>
        Serving size changes the amounts, not the method — the technique in each step stays the same.
      </p>
    </div>
  )
}

function formatAmount(value) {
  const rounded = Math.round(value * 100) / 100
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/0$/, '')
}

/* ------------------------------------------------------------------ network */

function NetworkStage({ steps, index, setIndex, accent }) {
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (!sending) return undefined
    if (index >= steps.length - 1) {
      setSending(false)
      return undefined
    }
    const timer = setTimeout(() => setIndex(index + 1), 900)
    return () => clearTimeout(timer)
  }, [sending, index, steps.length, setIndex])

  return (
    <div className="rt-sim">
      <div className="rt-sim-label">
        <span>Packet path</span>
        <button
          type="button"
          onClick={() => {
            setIndex(0)
            setSending(true)
          }}
          style={{
            border: `1px solid ${accent}`,
            background: sending ? 'transparent' : accent,
            color: sending ? accent : '#04211a',
            borderRadius: '0.4rem',
            padding: '2px 8px',
            fontSize: '0.6rem',
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          {sending ? 'sending…' : 'send packet'}
        </button>
      </div>
      <div className="rt-nodes" style={{ marginTop: '0.4rem' }}>
        {steps.map((step, position) => (
          <span key={`${step.title}-${position}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
            <button
              type="button"
              className="rt-node"
              data-active={position === index}
              data-passed={position < index}
              onClick={() => setIndex(position)}
            >
              {shortLabel(step.title, position)}
            </button>
            {position < steps.length - 1 && <span className="rt-arrow">→</span>}
          </span>
        ))}
      </div>
      <p className="rt-sim-out" style={{ marginTop: '0.35rem' }}>
        Hop {index + 1}: {steps[index]?.title}
      </p>
    </div>
  )
}

function shortLabel(title, position) {
  const clean = String(title || '')
    .replace(/^step\s*\d+\s*[—:-]?\s*/i, '')
    .trim()
  const words = clean.split(/\s+/).slice(0, 2).join(' ')
  return words || `Hop ${position + 1}`
}

/* --------------------------------------------------------------------- code */

function CodeStage({ steps, index, setIndex, accent }) {
  const [outputs, setOutputs] = useState({})

  useEffect(() => {
    setOutputs({})
  }, [steps])

  return (
    <div className="rt-sim">
      <div className="rt-sim-label">
        <span>Run the steps</span>
        <button
          type="button"
          onClick={() => setOutputs({ ...outputs, [index]: true })}
          style={{
            border: `1px solid ${accent}`,
            background: accent,
            color: '#04211a',
            borderRadius: '0.4rem',
            padding: '2px 8px',
            fontSize: '0.6rem',
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          run step {index + 1}
        </button>
      </div>
      <div className="rt-term">
        {steps.slice(0, index + 1).map((step, position) => (
          <div key={`${step.title}-${position}`} style={{ marginBottom: 3 }}>
            <span className="rt-prompt">›</span>{' '}
            <span style={{ color: position === index ? accent : 'rgba(230,237,247,0.75)' }}>
              {step.expression || step.title}
            </span>
            {outputs[position] && (
              <div style={{ paddingLeft: '0.7rem', opacity: 0.85 }}>↳ {step.detail}</div>
            )}
          </div>
        ))}
        <span className="rt-cursor" />
      </div>
      <div className="rt-nodes" style={{ marginTop: '0.4rem' }}>
        {steps.map((step, position) => (
          <button
            key={`${step.title}-${position}`}
            type="button"
            className="rt-node"
            data-active={position === index}
            data-passed={outputs[position]}
            onClick={() => setIndex(position)}
            title={step.title}
          >
            {position + 1}
          </button>
        ))}
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------- steps */

function StepsStage({ steps, index, setIndex, accent }) {
  return (
    <div className="rt-steps">
      {steps.map((step, position) => (
        <button
          key={`${step.title}-${position}`}
          type="button"
          className="rt-step"
          data-active={position === index}
          data-done={position < index}
          onClick={() => setIndex(position)}
        >
          <span className="rt-step-index" style={position === index ? { borderColor: accent, color: accent } : undefined}>
            {position < index ? '✓' : position + 1}
          </span>
          <span className="rt-step-title">{step.title}</span>
        </button>
      ))}
    </div>
  )
}
