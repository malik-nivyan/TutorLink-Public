import { useState } from 'react';

function PasswordInput({ id, label = 'password', ...inputProps }) {
  // Each field has its own visibility state and always starts hidden.
  const [showPassword, setShowPassword] = useState(false);
  const buttonLabel = `${showPassword ? 'Hide' : 'Show'} ${label}`;

  return (
    <div className="password-field">
      <input {...inputProps} id={id} type={showPassword ? 'text' : 'password'} />
      <button
        type="button"
        className="password-toggle"
        aria-label={buttonLabel}
        aria-controls={id}
        aria-pressed={showPassword}
        title={buttonLabel}
        onClick={() => setShowPassword((visible) => !visible)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
          {showPassword ? (
            <>
              <path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.8 5.2A11.5 11.5 0 0 1 12 5c6 0 10 7 10 7a18 18 0 0 1-3.2 3.8M6.2 6.2A20 20 0 0 0 2 12s4 7 10 7a11.5 11.5 0 0 0 5.8-1.8" />
            </>
          ) : (
            <>
              <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" />
              <circle cx="12" cy="12" r="3" />
            </>
          )}
        </svg>
      </button>
    </div>
  );
}

export default PasswordInput;
