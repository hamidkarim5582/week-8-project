import { useEffect, useRef, useState } from 'react'

// Sends one message to our own server, which talks to the model.
// The browser never sees the API key: the server adds it.
async function askAgent(message) {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message }),
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(body.error ?? 'The server did not answer. Is it running?')
  }
  return body.reply
}

// Shown on the first screen, so nobody has to face an empty box.
const SUGGESTIONS = [
  'In one sentence, what is an API?',
  'Explain what a token is, in simple words.',
  'Give me 3 name ideas for a study group.',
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

  // Shows your message, asks the server, then shows the reply (or the error).
  async function send(text) {
    const message = text.trim()
    if (!message || waiting) return

    setMessages((current) => [...current, { role: 'user', text: message }])
    setDraft('')
    setWaiting(true)
    try {
      const reply = await askAgent(message)
      setMessages((current) => [...current, { role: 'agent', text: reply }])
    } catch (error) {
      // Keep the failed message, so the "Try again" button can resend it.
      setMessages((current) => [
        ...current,
        { role: 'error', text: error.message, retry: message },
      ])
    } finally {
      setWaiting(false)
      inputRef.current?.focus()
    }
  }

  // Removes the error and the message that failed, then sends it again.
  function retry(index) {
    const failed = messages[index]
    setMessages((current) =>
      current.filter((_, i) => i !== index && i !== index - 1),
    )
    send(failed.retry)
  }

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
            <p className="subtitle">Week 8 · one call to Gemini</p>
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
                Ask a question and get a short answer. I can only write text:
                I can't open files, browse the web or remember earlier messages yet.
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

          {waiting && (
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
          Each message is sent on its own, so it can't remember earlier ones yet. Answers can be wrong.
        </p>
      </footer>
    </div>
  )
}
