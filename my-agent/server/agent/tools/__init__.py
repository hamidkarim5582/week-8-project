from agent.tools.calculator import calculate_tool
from agent.tools.date_time import date_time_tool
from agent.tools.files import list_files_tool, read_file_tool, write_file_tool
from agent.tools.text_count import text_count_tool
from agent.tools.tool import Tool
from agent.tools.units import units_tool

# All the tools the agent can use, by name.
TOOLS: dict[str, Tool] = {
    tool.name: tool
    for tool in [
        date_time_tool,
        list_files_tool,
        read_file_tool,
        write_file_tool,
        calculate_tool,
        units_tool,
        text_count_tool,
    ]
}
