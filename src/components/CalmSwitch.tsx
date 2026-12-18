interface CalmSwitchProps {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  ariaLabel: string;
}

/** Tactile borderless pill toggle switch inspired by calm smart-home UI */
export function CalmSwitch({ checked, onChange, disabled = false, ariaLabel }: CalmSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onChange}
      className={`relative inline-flex h-[24px] w-[42px] shrink-0 items-center rounded-full p-[3px] transition-colors duration-200 focus:outline-none ${
        disabled
          ? 'opacity-30 cursor-not-allowed bg-[var(--surface-hover)]'
          : checked
            ? 'bg-[var(--ink)] cursor-pointer'
            : 'bg-[var(--surface-hover)] cursor-pointer hover:opacity-90'
      }`}
    >
      <span
        className={`inline-block h-[18px] w-[18px] rounded-full bg-[var(--surface)] shadow-[0_1px_3px_rgba(0,0,0,0.18)] transition-transform duration-200 ${
          checked ? 'translate-x-[18px]' : 'translate-x-0'
        }`}
      />
    </button>
  );
}
