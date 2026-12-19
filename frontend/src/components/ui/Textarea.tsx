import { useId, type TextareaHTMLAttributes } from 'react';

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  helperText?: string;
  error?: string;
}

export function Textarea({
  label,
  helperText,
  error,
  id,
  rows = 3,
  className = '',
  ...props
}: TextareaProps) {
  const generatedId = useId();
  const textareaId = id || generatedId;
  const errorId = `${textareaId}-error`;
  const helperId = `${textareaId}-helper`;

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label htmlFor={textareaId} className="block text-sm font-medium text-ink">
          {label}
        </label>
      )}
      <textarea
        id={textareaId}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : helperText ? helperId : undefined}
        className={`w-full bg-surface text-body placeholder:text-muted text-base rounded-input border px-3.5 py-2.5 transition-colors duration-150 ease-out focus:outline-none focus:ring-2 focus:ring-primary/25 ${
          error
            ? 'border-danger focus:border-danger'
            : 'border-border focus:border-primary'
        } ${className}`}
        {...props}
      />
      {error ? (
        <p id={errorId} className="text-xs font-medium text-danger">
          {error}
        </p>
      ) : (
        helperText && (
          <p id={helperId} className="text-xs text-muted">
            {helperText}
          </p>
        )
      )}
    </div>
  );
}
