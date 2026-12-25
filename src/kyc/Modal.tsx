import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface ModalProps {
  label: string;
  className?: string;
  /** Đang gửi dữ liệu thì không cho đóng. */
  locked?: boolean;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Hộp thoại dùng <dialog> của trình duyệt: tự giữ tiêu điểm bên trong và đóng bằng phím Esc.
 * Gắn vào body để luôn dùng nền sáng, kể cả khi mở từ khung tối.
 */
export function Modal({ label, className = '', locked = false, onClose, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      className={`kyc-modal ${className}`}
      aria-label={label}
      onCancel={(e) => locked && e.preventDefault()}
      onClose={onClose}
    >
      {children}
    </dialog>,
    document.body,
  );
}
