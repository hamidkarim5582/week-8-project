from pydantic import BaseModel, Field

from agent.tools.tool import Tool


class CountArgs(BaseModel):
    text: str = Field(description="The text to count, copied exactly as the user wrote it")
    letter: str = Field(
        default="",
        max_length=1,
        description="Optional: one letter or character to count, e.g. 'r'. Leave empty to skip.",
    )


def count_text(args: CountArgs) -> str:
    text = args.text
    letters = sum(character.isalpha() for character in text)
    words = len(text.split())
    result = f"{len(text)} characters, {letters} letters, {words} words"

    if args.letter:
        # Count both "R" and "r", because people usually mean both.
        times = text.lower().count(args.letter.lower())
        result += f", the letter {args.letter!r} appears {times} times"
    return result


text_count_tool = Tool(
    name="count_text",
    description=(
        "Count the characters, letters and words in a text, and how many times "
        "a letter appears in it. Use it instead of counting yourself."
    ),
    args=CountArgs,
    execute=count_text,
)
