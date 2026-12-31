import { Button, Modal } from "@/components/ui/index.js";

/** Asks what to do when the assessment was saved somewhere else meanwhile. Closing it keeps editing. */
export default function EditConflictModal({ isOpen, onClose, onLoadLatest, onReplace }) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      type="warning"
      title="This assessment was changed meanwhile"
      message="It was saved on another computer or tab after you opened it. Loading the latest version drops what you changed here. Saving yours replaces the other changes."
      actions={
        <>
          <Button type="button" variant="secondary" onClick={onReplace}>
            Save mine anyway
          </Button>
          <Button type="button" variant="primary" onClick={onLoadLatest}>
            Load the latest
          </Button>
        </>
      }
    />
  );
}
