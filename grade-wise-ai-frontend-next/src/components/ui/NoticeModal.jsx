"use client";

import Modal from "./Modal.jsx";

/** Shows the notice held by the `useModal` hook. */
export default function NoticeModal({ modal, onClose }) {
  return (
    <Modal
      isOpen={modal.isOpen}
      onClose={onClose}
      type={modal.type}
      title={modal.title}
      message={modal.message}
    />
  );
}
