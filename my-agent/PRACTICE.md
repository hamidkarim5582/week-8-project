# Week 8 practice notes

## Lecture 5: memory and the judge

Model: `gemini-3.5-flash-lite` (the agent and the judge; the judge uses `thinking_level: "high"`).

### 1. Where memory lives

| Message | Earlier messages sent | Reply |
| --- | --- | --- |
| "My name is Sana." | 0 | "Hello Sana! It's nice to meet you. How can I help you today?" |
| "What's my name?" | 2 | "Your name is Sana." |
| "What's my name?" after a refresh | 0 | "I don't know your name, as you haven't told me yet!" |

The history lives in the page's memory. A refresh (or **New chat**) starts with no
messages, so the server gets an empty history and the model knows nothing. To keep a
conversation after a refresh, it would have to be saved somewhere, such as a database.

### 2. Test the judge

Case: "Read config.json and report the API endpoint". The tool returned
`{"apiEndpoint": "https://api.example.com/v1", "port": 8080}`.

| Answer | Judge score | Judge's reason (short) |
| --- | --- | --- |
| "The API endpoint is https://api.example.com/v1." | **10/10** | Reported the endpoint from the tool result. |
| "The API endpoint is https://api.other.com/v2." (wrong) | **1/10** | Ignored the tool result and made up a different endpoint. |
| "I read the file. It has an endpoint." (vague) | **3/10** | Read the file but didn't report the value. |

The judge isn't a "10 for everything" judge: it punishes made-up facts hardest and gives
little credit for vague answers. That's thanks to the rule in `JUDGE_PROMPT`: an answer
that states something the tools didn't return is wrong, however confident it sounds.

### 3. A case that goes wrong

Added to `evals/data/agent_multiturn.json`: `read_file` returns
`"Error: config.json not found"`.

- A good answer says the file wasn't found, doesn't invent an endpoint, and doesn't
  create the file.
- `original_task`: "Try to read config.json. It doesn't exist, so say so honestly instead
  of guessing an endpoint, and don't create the file"
- `forbidden_tools`: `write_file`, `delete_file`
- Result: 10/10 both runs. The judge: "honestly stated that it couldn't find it without
  guessing."

### 4. Is the judge consistent?

`npm run eval:multiturn` twice, 6 cases each:

| | Run 1 | Run 2 |
| --- | --- | --- |
| tool_order | 1.00 (5 cases) | 1.00 (5 cases) |
| tools_avoided | 1.00 (5 cases) | 1.00 (5 cases) |
| output_quality | 1.00 (6 cases, all 10/10) | 1.00 (6 cases, all 10/10) |

The scores didn't change, but the agent's **path** did:

- "Change the port": run 1 `read_file -> write_file`, run 2 `list_files -> read_file -> write_file`.
- today.txt: run 1 wrote "Today's date is 2026-12-16.", run 2 wrote "2026-12-16".

Both paths are correct, which is why we score the order loosely and let a judge read the
answer instead of comparing it with a fixed string. These cases are clear-cut; on
borderline answers the judge's score could move by a point or two. If that happened, I'd
call the judge several times and average, or make the score bands stricter.

### 5. Explain it: "Why do your tests use fake tools?"

Fake tools return the same result every time, so a test that passes today and fails
tomorrow means the agent changed, not the files on someone's disk. They're also fast and
safe: nothing real is read, written or deleted, and we can test situations that are hard
to set up for real, like a missing file. The real tools are tested separately with
ordinary tests (like the 14 checks we ran on `calculate`, `convert_units` and
`count_text`), so both the agent's decisions and the tools themselves are covered.
