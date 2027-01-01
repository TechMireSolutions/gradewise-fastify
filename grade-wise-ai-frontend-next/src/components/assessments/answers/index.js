import ChoiceChecklist from "./ChoiceChecklist.jsx";
import LongAnswer from "./LongAnswer.jsx";
import NumberAnswer from "./NumberAnswer.jsx";
import OrderingBoard from "./OrderingBoard.jsx";
import SortingBoard from "./SortingBoard.jsx";

/**
 * The types that are answered in the same way in an exam and in a teacher's preview. Each component takes
 * `question`, `value` (the stored answer, "" while there is none), `onChange` and `language`.
 * `contentLanguage` is "all" when the question itself is shown in every language at once.
 */
export const SHARED_ANSWERS = {
  long_answer: LongAnswer,
  multiple_select: ChoiceChecklist,
  ordering: OrderingBoard,
  categorizing: SortingBoard,
  numerical: NumberAnswer,
};
