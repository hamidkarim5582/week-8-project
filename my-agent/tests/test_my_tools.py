import pytest

from agent.execute_tool import execute_tool


# calculate: exact maths, and nothing but maths.
def test_calculate_percentage():
    assert execute_tool("calculate", {"expression": "(2340 * 17.5) / 100"}).endswith("= 409.5")


def test_calculate_rounds_float_noise():
    assert execute_tool("calculate", {"expression": "0.1 + 0.2"}).endswith("= 0.3")


def test_calculate_divide_by_zero():
    assert execute_tool("calculate", {"expression": "10 / 0"}) == "Can't divide by zero."


# The model must never be able to run code through the calculator.
@pytest.mark.parametrize(
    "expression",
    ["__import__('os').system('dir')", "open('../.env').read()", "two plus two"],
)
def test_calculate_refuses_anything_but_maths(expression):
    assert execute_tool("calculate", {"expression": expression}).startswith("Can't calculate")


def test_calculate_refuses_huge_powers():
    assert "too big" in execute_tool("calculate", {"expression": "9 ** 9 ** 9"})


# convert_units: the right factors, and only units it knows.
@pytest.mark.parametrize(
    ("value", "start", "end", "expected"),
    [
        (5, "mile", "km", "8.04672 km"),
        (100, "fahrenheit", "celsius", "37.7778 celsius"),
        (70, "kg", "lb", "154.324 lb"),
        (0, "celsius", "kelvin", "273.15 kelvin"),
    ],
)
def test_convert_units(value, start, end, expected):
    result = execute_tool("convert_units", {"value": value, "from_unit": start, "to_unit": end})
    assert result.endswith(expected)


def test_convert_units_refuses_different_kinds():
    result = execute_tool("convert_units", {"value": 3, "from_unit": "kg", "to_unit": "km"})
    assert "measure different things" in result


def test_convert_units_refuses_unknown_unit():
    result = execute_tool("convert_units", {"value": 1, "from_unit": "furlong", "to_unit": "m"})
    assert result.startswith("Invalid arguments")


# count_text: counting that models get wrong.
def test_count_letter_in_strawberry():
    assert "'r' appears 3 times" in execute_tool("count_text", {"text": "strawberry", "letter": "r"})


def test_count_words_and_letters():
    result = execute_tool("count_text", {"text": "The quick brown fox jumps."})
    assert result == "26 characters, 21 letters, 5 words"


def test_count_letter_must_be_one_character():
    result = execute_tool("count_text", {"text": "abc", "letter": "too long"})
    assert result.startswith("Invalid arguments")
