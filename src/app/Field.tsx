import { useId, type ReactNode } from 'react';

interface FieldProps {
  label: string;
  /** Đơn vị hoặc câu giải thích, hiện dưới ô nhập khi không có lỗi. */
  help?: string;
  error?: string;
  invalid?: boolean;
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }) => ReactNode;
}

export function Field({ label, help, error, invalid = false, children }: FieldProps) {
  const id = useId();
  const note = error ?? help;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': invalid || Boolean(error), 'aria-describedby': note ? `${id}-note` : undefined })}
      {note && (
        <p id={`${id}-note`} data-tone={error ? 'bad' : 'quiet'}>
          {note}
        </p>
      )}
    </div>
  );
}
