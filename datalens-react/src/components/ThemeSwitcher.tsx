import React from 'react';
import { useTheme, type ThemeColor, type ThemeMode } from '../context/ThemeContext';
import { Sun, Moon, Monitor } from 'lucide-react';
import { cn } from '../lib/utils';

const themeColors: { value: ThemeColor; label: string; class: string }[] = [
  { value: 'blue', label: 'Blue', class: 'bg-blue-500' },
  { value: 'green', label: 'Green', class: 'bg-green-500' },
  { value: 'orange', label: 'Orange', class: 'bg-orange-500' },
  { value: 'red', label: 'Red', class: 'bg-red-500' },
  { value: 'rose', label: 'Rose', class: 'bg-rose-500' },
  { value: 'violet', label: 'Violet', class: 'bg-violet-500' },
  { value: 'yellow', label: 'Yellow', class: 'bg-yellow-500' },
];

const themeModes: { value: ThemeMode; label: string; icon: React.ReactNode }[] = [
  { value: 'light', label: 'Light', icon: <Sun className="h-4 w-4" /> },
  { value: 'dark', label: 'Dark', icon: <Moon className="h-4 w-4" /> },
  { value: 'system', label: 'System', icon: <Monitor className="h-4 w-4" /> },
];

interface ThemeSwitcherProps {
  className?: string;
  showLabels?: boolean;
}

export function ThemeSwitcher({ className, showLabels = true }: ThemeSwitcherProps) {
  const { color, mode, setColor, setMode } = useTheme();

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {/* Color Theme */}
      <div>
        {showLabels && (
          <p className="text-sm font-medium text-foreground mb-2">Color Theme</p>
        )}
        <div className="flex flex-wrap gap-2">
          {themeColors.map((theme) => (
            <button
              key={theme.value}
              onClick={() => setColor(theme.value)}
              className={cn(
                'h-8 w-8 rounded-full transition-all',
                theme.class,
                color === theme.value
                  ? 'ring-2 ring-offset-2 ring-offset-background ring-foreground scale-110'
                  : 'opacity-70 hover:opacity-100'
              )}
              title={theme.label}
            />
          ))}
        </div>
      </div>

      {/* Mode Toggle */}
      <div>
        {showLabels && (
          <p className="text-sm font-medium text-foreground mb-2">Appearance</p>
        )}
        <div className="flex rounded-lg border p-1 w-fit">
          {themeModes.map((m) => (
            <button
              key={m.value}
              onClick={() => setMode(m.value)}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm transition-colors',
                mode === m.value
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {m.icon}
              {showLabels && <span>{m.label}</span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// Compact version for embedding in chat
export function ThemeSwitcherCompact({ className }: { className?: string }) {
  const { color, mode, setColor, setMode } = useTheme();

  return (
    <div className={cn('flex items-center gap-3', className)}>
      {/* Color dots */}
      <div className="flex gap-1">
        {themeColors.map((theme) => (
          <button
            key={theme.value}
            onClick={() => setColor(theme.value)}
            className={cn(
              'h-5 w-5 rounded-full transition-all',
              theme.class,
              color === theme.value
                ? 'ring-2 ring-offset-1 ring-offset-background ring-foreground'
                : 'opacity-50 hover:opacity-100'
            )}
            title={theme.label}
          />
        ))}
      </div>

      {/* Mode toggle */}
      <div className="flex rounded-md border">
        {themeModes.map((m) => (
          <button
            key={m.value}
            onClick={() => setMode(m.value)}
            className={cn(
              'p-1.5 transition-colors',
              mode === m.value
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground'
            )}
            title={m.label}
          >
            {m.icon}
          </button>
        ))}
      </div>
    </div>
  );
}
