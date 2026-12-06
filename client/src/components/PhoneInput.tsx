import {
  formatPhoneWithPrefix,
  GLOBAL_PHONE_PREFIXES,
  splitPhoneWithPrefix,
} from '../lib/globalPrefixes';

interface PhoneInputProps {
  id?: string;
  label?: string;
  value: string;
  onChange: (fullPhone: string) => void;
  placeholder?: string;
  required?: boolean;
}

export function PhoneInput({
  id = 'phone',
  label,
  value,
  onChange,
  placeholder = '3001234567',
  required = false,
}: PhoneInputProps) {
  const { prefix, number } = splitPhoneWithPrefix(value);

  const handlePrefixChange = (nextPrefix: string) => {
    if (!number) {
      onChange(`${nextPrefix} `);
      return;
    }
    onChange(formatPhoneWithPrefix(nextPrefix, number));
  };

  const handleNumberChange = (rawDigits: string) => {
    const cleaned = rawDigits.replace(/[^\d]/g, '');
    onChange(cleaned ? `${prefix} ${cleaned}` : `${prefix} `);
  };

  return (
    <div>
      {label && (
        <label
          htmlFor={id}
          className="mb-1.5 block text-xs font-semibold text-light-on-surface dark:text-dark-on-surface"
        >
          {label}
        </label>
      )}
      <div className="flex overflow-hidden rounded-lg border border-light-outline bg-light-surface focus-within:border-light-primary focus-within:ring-1 focus-within:ring-light-primary dark:border-dark-outline dark:bg-dark-surface dark:focus-within:border-dark-primary dark:focus-within:ring-dark-primary">
        <select
          aria-label="Country phone prefix"
          value={prefix}
          onChange={(e) => handlePrefixChange(e.target.value)}
          className="border-r border-light-outline bg-light-surface-muted px-2.5 py-2.5 font-mono text-xs text-light-on-surface outline-none dark:border-dark-outline dark:bg-dark-surface-muted dark:text-dark-on-surface"
        >
          {GLOBAL_PHONE_PREFIXES.map((item) => (
            <option key={`${item.iso}-${item.code}`} value={item.code}>
              {item.iso} ({item.code})
            </option>
          ))}
        </select>
        <input
          id={id}
          type="tel"
          required={required}
          value={number}
          onChange={(e) => handleNumberChange(e.target.value)}
          placeholder={placeholder}
          className="w-full bg-transparent px-3 py-2.5 font-mono text-sm text-light-on-surface outline-none placeholder:text-light-on-surface-muted dark:text-dark-on-surface dark:placeholder:text-dark-on-surface-muted"
        />
      </div>
    </div>
  );
}
