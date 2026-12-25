import { Languages, Moon, Sun } from 'lucide-react'
import { usePreferencesStore } from '../../stores/preferences-store'

export function AppearanceControls() {
  const theme = usePreferencesStore((state) => state.theme)
  const direction = usePreferencesStore((state) => state.direction)
  const toggleTheme = usePreferencesStore((state) => state.toggleTheme)
  const toggleDirection = usePreferencesStore((state) => state.toggleDirection)

  return (
    <div className="appearance-controls" aria-label="إعدادات المظهر واللغة">
      <button
        className="icon-button appearance-button"
        type="button"
        onClick={toggleTheme}
        aria-label={theme === 'light' ? 'تفعيل الوضع الداكن' : 'تفعيل الوضع الفاتح'}
        title={theme === 'light' ? 'الوضع الداكن' : 'الوضع الفاتح'}
      >
        {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
      </button>
      <button
        className="icon-button appearance-button direction-button"
        type="button"
        onClick={toggleDirection}
        aria-label={direction === 'rtl' ? 'تغيير اتجاه التخطيط إلى اليسار' : 'تغيير اتجاه التخطيط إلى اليمين'}
        title={direction === 'rtl' ? 'اتجاه التخطيط: من اليسار إلى اليمين' : 'اتجاه التخطيط: من اليمين إلى اليسار'}
      >
        <Languages size={17} />
        <span>{direction === 'rtl' ? 'LTR' : 'RTL'}</span>
      </button>
    </div>
  )
}
