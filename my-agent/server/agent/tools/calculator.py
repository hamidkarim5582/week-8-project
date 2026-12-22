import ast
import operator

from pydantic import BaseModel, Field

from agent.tools.tool import Tool


class CalculateArgs(BaseModel):
    expression: str = Field(
        max_length=200,
        description=(
            "A maths expression with numbers, + - * / // % ** and brackets, "
            "e.g. '(2340 * 17.5) / 100'. No words or units."
        ),
    )


# The only kinds of maths we allow. Anything else (names, function calls,
# imports) is refused, so the model can't make us run other code.
OPERATORS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.FloorDiv: operator.floordiv,
    ast.Mod: operator.mod,
    ast.Pow: operator.pow,
    ast.USub: operator.neg,
    ast.UAdd: operator.pos,
}


# Works out one piece of the expression tree, e.g. "2 * 3" or "-5".
def evaluate(node: ast.AST) -> int | float:
    if isinstance(node, ast.Constant) and type(node.value) in (int, float):
        return node.value
    if isinstance(node, ast.BinOp) and type(node.op) in OPERATORS:
        left, right = evaluate(node.left), evaluate(node.right)
        if isinstance(node.op, ast.Pow) and abs(right) > 100:
            raise ValueError("the power is too big (the limit is 100)")
        return OPERATORS[type(node.op)](left, right)
    if isinstance(node, ast.UnaryOp) and type(node.op) in OPERATORS:
        return OPERATORS[type(node.op)](evaluate(node.operand))
    raise ValueError("only numbers, + - * / // % ** and brackets are allowed")


def calculate(args: CalculateArgs) -> str:
    # We never use Python's eval(): it would run ANY code the model sends.
    # Instead we read the expression as a tree and only do the maths we allow.
    try:
        tree = ast.parse(args.expression, mode="eval")
        result = evaluate(tree.body)
        if isinstance(result, float):
            result = round(result, 10)  # 0.1 + 0.2 shows as 0.3, not 0.30000000000000004
        return f"{args.expression} = {result}"
    except ZeroDivisionError:
        return "Can't divide by zero."
    except (SyntaxError, ValueError, OverflowError) as error:
        return f"Can't calculate {args.expression!r}: {error}"


calculate_tool = Tool(
    name="calculate",
    description=(
        "Work out a maths expression exactly. Use it for any arithmetic, "
        "percentages or sums instead of calculating in your head."
    ),
    args=CalculateArgs,
    execute=calculate,
)
