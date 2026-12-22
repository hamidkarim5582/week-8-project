from evals.evaluators import score_by_category
from evals.executors import single_turn_with_mocks
from evals.run_evals import load_dataset, run_evals

# Our own tools: does the model pick calculate, convert_units, count_text and
# get_date_time when it should, and leave them alone when it shouldn't?
run_evals(
    group_name="my-tools-selection",
    data=load_dataset("my_tools"),
    executor=single_turn_with_mocks,
    evaluators={"tool_selection": score_by_category},
)
