import { useEffect, useRef, useState } from 'react'

// Sends one message to our own server, which runs the agent. The server streams
// back one JSON event per line, and we pass each one to onEvent as it arrives.
// history is the conversation so far, so the agent can remember it.
// The browser never sees the API key: the server adds it.
async function askAgent(message, history, onEvent) {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, history }),
  })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new Error(body.error ?? 'The server did not answer. Is it running?')
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = '' // the start of a line whose end hasn't arrived yet
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += value
    const lines = buffer.split('\n')
    buffer = lines.pop()
    for (const line of lines) {
      if (line) onEvent(JSON.parse(line))
    }
  }
}

// Shows a tool's arguments short and readable, e.g. {"expression": "12 * 12"} -> 12 * 12
function formatArgs(args) {
  const values = Object.values(args ?? {})
  return values.map((value) => (typeof value === 'string' ? value : JSON.stringify(value))).join(', ')
}

// Shown on the first screen, so nobody has to face an empty box.
const SUGGESTIONS = [
  'Convert 5 miles to km, then multiply the answer by 3.',
  "What's on my to-do list?",
  'What day is it, and how many days until Friday?',
]

export default function App() {
  const [messages, setMessages] = useState([]) // what the page shows
  const [draft, setDraft] = useState('') // what is typed in the box
  const [waiting, setWaiting] = useState(false) // true while the model works
  const [seconds, setSeconds] = useState(0) // how long we have been waiting
  const inputRef = useRef(null) // the text box
  const endRef = useRef(null) // an empty spot after the last message

  // Scroll down to the newest message whenever something is added.
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages, waiting])

  // Make the text box grow with what you type (CSS sets the maximum).
  useEffect(() => {
    const box = inputRef.current
    if (!box) return
    box.style.height = 'auto'
    box.style.height = `${box.scrollHeight}px`
  }, [draft])

  // Count the seconds while we wait, so a slow model doesn't look broken.
  useEffect(() => {
    if (!waiting) return
    setSeconds(0)
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(timer)
  }, [waiting])

  // A piece of the answer: add it to the agent's last message, or start a new one.
  function addText(text) {
    setMessages((current) => {
      const last = current.at(-1)
      if (last?.role !== 'agent') return [...current, { role: 'agent', text }]
      return [...current.slice(0, -1), { ...last, text: last.text + text }]
    })
  }

  // A tool finished: find its row (the last one with that name still running)
  // and add the result.
  function finishTool(name, result) {
    setMessages((current) => {
      const index = current.findLastIndex((m) => m.role === 'tool' && m.name === name && !m.done)
      if (index === -1) return current
      const updated = [...current]
      updated[index] = { ...updated[index], done: true, result }
      return updated
    })
  }

  // Keep the failed message, so the "Try again" button can resend it.
  function addError(text, message) {
    setMessages((current) => [...current, { role: 'error', text, retry: message }])
  }

  // Shows your message, then everything the agent does as it happens:
  // its text, the tools it uses, or an error.
  // earlier is the conversation before this message (retry passes a cleaned-up one).
  async function send(text, earlier = messages) {
    const message = text.trim()
    if (!message || waiting) return

    // Memory: only what was said goes in the history, not tool lines or errors.
    const history = earlier
      .filter((m) => m.role === 'user' || m.role === 'agent')
      .map(({ role, text }) => ({ role, text }))

    setMessages((current) => [...current, { role: 'user', text: message }])
    setDraft('')
    setWaiting(true)
    try {
      await askAgent(message, history, (event) => {
        if (event.type === 'token') addText(event.text)
        if (event.type === 'tool_start') {
          setMessages((current) => [
            ...current,
            { role: 'tool', name: event.name, args: event.args, done: false },
          ])
        }
        if (event.type === 'tool_end') finishTool(event.name, event.result)
        if (event.type === 'error') addError(event.error, message)
      })
    } catch (error) {
      addError(error.message, message)
    } finally {
      setWaiting(false)
      inputRef.current?.focus()
    }
  }

  // Removes the failed question and everything after it up to the error,
  // then sends the question again.
  function retry(errorIndex) {
    const failed = messages[errorIndex]
    const questionIndex = messages.findLastIndex(
      (m, i) => i < errorIndex && m.role === 'user',
    )
    const kept = messages.filter((_, i) => i < questionIndex || i > errorIndex)
    setMessages(kept)
    send(failed.retry, kept)
  }

  // True while the answer is being written, so the "waiting" dots can hide.
  const writing = messages.at(-1)?.role === 'agent'

  function handleSubmit(event) {
    event.preventDefault()
    send(draft)
  }

  // Enter sends. Shift+Enter makes a new line.
  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      send(draft)
    }
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo" aria-hidden="true">✦</span>
          <div>
            <h1>AI agent</h1>
            <p className="subtitle">Week 8 · an agent loop with tools</p>
          </div>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            className="ghost"
            onClick={() => setMessages([])}
            disabled={waiting}
          >
            New chat
          </button>
        )}
      </header>

      <main className="thread" aria-live="polite" aria-busy={waiting}>
        <div className="column">
          {messages.length === 0 && !waiting && (
            <section className="empty">
              <span className="logo big" aria-hidden="true">✦</span>
              <h2>How can I help?</h2>
              <p>
                Ask a question and get a short answer. I can tell the time, do exact
                maths, convert units, count letters or words, and read and write files
                in my workspace folder. I can't browse the web, and I forget everything
                when you refresh the page.
              </p>
              <div className="suggestions">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    className="suggestion"
                    onClick={() => send(suggestion)}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </section>
          )}

          {messages.map((message, index) => {
            if (message.role === 'user') {
              return (
                <div key={index} className="row user">
                  <p className="bubble">
                    <span className="sr-only">You: </span>
                    {message.text}
                  </p>
                </div>
              )
            }
            if (message.role === 'tool') {
              return (
                <details key={index} className={`tool-row ${message.done ? 'done' : 'running'}`}>
                  <summary>
                    <span className="tool-icon" aria-hidden="true">⚙</span>
                    {message.done ? 'Used' : 'Using'} <code>{message.name}</code>
                    <span className="tool-args">{formatArgs(message.args)}</span>
                  </summary>
                  <div className="tool-detail">
                    <p>
                      <strong>Arguments:</strong> <code>{JSON.stringify(message.args)}</code>
                    </p>
                    <p>
                      <strong>Result:</strong> {message.done ? message.result : 'running…'}
                    </p>
                  </div>
                </details>
              )
            }
            if (message.role === 'error') {
              return (
                <div key={index} className="row error">
                  <span className="avatar" aria-hidden="true">!</span>
                  <div className="error-box">
                    <p>{message.text}</p>
                    <button
                      type="button"
                      className="ghost"
                      onClick={() => retry(index)}
                      disabled={waiting}
                    >
                      Try again
                    </button>
                  </div>
                </div>
              )
            }
            return (
              <div key={index} className="row agent">
                <span className="avatar" aria-hidden="true">✦</span>
                <div className="content">
                  <p className="who">Assistant</p>
                  <p className="text">{message.text}</p>
                </div>
              </div>
            )
          })}

          {waiting && !writing && (
            <div className="row agent">
              <span className="avatar" aria-hidden="true">✦</span>
              <div className="typing" role="status">
                <span className="dots" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                Waiting for the model… {seconds}s
              </div>
            </div>
          )}

          <div ref={endRef} />
        </div>
      </main>

      <footer className="composer-area">
        <form className="composer" onSubmit={handleSubmit}>
          <textarea
            ref={inputRef}
            rows={1}
            aria-label="Your message"
            placeholder="Ask a question… (Shift+Enter for a new line)"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleKeyDown}
            autoFocus
          />
          <button className="send" disabled={waiting || !draft.trim()} aria-label="Send">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path
                d="M12 19V5M5 12l7-7 7 7"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </form>
        <p className="note">
          It remembers this conversation until you refresh or press New chat. Answers can be wrong.
        </p>
      </footer>
    </div>
  )
}
