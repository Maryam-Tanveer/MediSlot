import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
      title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
      className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-light-outline bg-light-surface-card text-light-on-surface transition-colors duration-120 hover:bg-light-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:border-dark-outline dark:bg-dark-surface-card dark:text-dark-on-surface dark:hover:bg-dark-surface-muted dark:focus-visible:ring-dark-primary"
    >
      {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
    </button>
  );
}
