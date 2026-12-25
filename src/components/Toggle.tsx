type ToggleProps = {
  label: string;
  detail?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
};

export function Toggle({ label, detail, value, onChange, disabled = false }: ToggleProps) {
  return (
    <div className="flex min-h-[44px] items-center gap-3">
      <div className="min-w-0 flex-1">
        <div className="text-[17px] leading-[22px] text-foreground">{label}</div>
        {detail ? <div className="text-[15px] leading-[20px] text-muted-foreground">{detail}</div> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!value)}
        className={`relative inline-flex h-[31px] w-[51px] shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50 ${
          value ? "bg-primary" : "bg-input border border-border"
        }`}
      >
        <span
          className={`inline-block h-[27px] w-[27px] transform rounded-full bg-white shadow-sm transition-transform ${
            value ? "translate-x-[22px]" : "translate-x-[2px]"
          }`}
        />
      </button>
    </div>
  );
}
