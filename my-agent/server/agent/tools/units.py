from typing import Literal

from pydantic import BaseModel, Field

from agent.tools.tool import Tool

# How much of the base unit (metre or kilogram) one of each unit is.
LENGTH = {
    "mm": 0.001,
    "cm": 0.01,
    "m": 1,
    "km": 1000,
    "inch": 0.0254,
    "foot": 0.3048,
    "yard": 0.9144,
    "mile": 1609.344,
}
WEIGHT = {"g": 0.001, "kg": 1, "oz": 0.028349523125, "lb": 0.45359237}
TEMPERATURE = ("celsius", "fahrenheit", "kelvin")

# A Literal lists the only allowed values. The model sees this list in the
# schema, and Pydantic refuses anything else (like "furlong").
Unit = Literal[
    "mm", "cm", "m", "km", "inch", "foot", "yard", "mile",
    "g", "kg", "oz", "lb",
    "celsius", "fahrenheit", "kelvin",
]


class ConvertArgs(BaseModel):
    value: float = Field(description="The number to convert, e.g. 5")
    from_unit: Unit = Field(description="The unit the value is in now")
    to_unit: Unit = Field(description="The unit to convert it to")


def to_celsius(value: float, unit: str) -> float:
    if unit == "fahrenheit":
        return (value - 32) * 5 / 9
    if unit == "kelvin":
        return value - 273.15
    return value


def from_celsius(value: float, unit: str) -> float:
    if unit == "fahrenheit":
        return value * 9 / 5 + 32
    if unit == "kelvin":
        return value + 273.15
    return value


def convert_units(args: ConvertArgs) -> str:
    value, start, end = args.value, args.from_unit, args.to_unit
    if start in LENGTH and end in LENGTH:
        result = value * LENGTH[start] / LENGTH[end]
    elif start in WEIGHT and end in WEIGHT:
        result = value * WEIGHT[start] / WEIGHT[end]
    elif start in TEMPERATURE and end in TEMPERATURE:
        result = from_celsius(to_celsius(value, start), end)
    else:
        # Told as text, so the model can explain it to the user.
        return f"Can't convert {start} to {end}: they measure different things."
    return f"{value:g} {start} = {result:.6g} {end}"


units_tool = Tool(
    name="convert_units",
    description=(
        "Convert a value between units of length (mm, cm, m, km, inch, foot, "
        "yard, mile), weight (g, kg, oz, lb) or temperature (celsius, "
        "fahrenheit, kelvin)."
    ),
    args=ConvertArgs,
    execute=convert_units,
)
