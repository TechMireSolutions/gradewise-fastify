import { FaGripVertical } from "react-icons/fa";

/** Where a finger can take hold of an item to drag it. Everyone else can use the buttons. */
export default function DragGrip() {
  return (
    <span data-grip aria-hidden="true" className="-m-2 flex shrink-0 touch-none items-center self-stretch p-2 text-muted-foreground">
      <FaGripVertical className="size-4" />
    </span>
  );
}
