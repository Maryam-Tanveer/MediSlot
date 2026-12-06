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
    onChange(cleaned ? `${prefix} ${cleaned}` : '');
  };

  return (
    <div>
      {label && (
        <label
          htmlFor={id}
          className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300"
        >
          {label}
        </label>
      )}
      <div className="flex overflow-hidden rounded-lg border border-zinc-300 bg-white focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-600/20 dark:border-zinc-700 dark:bg-zinc-900">
        <select
          aria-label="Country phone prefix"
          value={prefix}
          onChange={(e) => handlePrefixChange(e.target.value)}
          className="border-r border-zinc-200 bg-zinc-50 px-2.5 py-2 text-sm text-zinc-800 outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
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
          className="w-full bg-transparent px-3 py-2 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 dark:text-zinc-100 dark:placeholder:text-zinc-500"
        />
      </div>
    </div>
  );
}
