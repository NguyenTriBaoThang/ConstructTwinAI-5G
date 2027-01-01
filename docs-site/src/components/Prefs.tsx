import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

type ThemeMode = 'dark' | 'light'

interface PrefsContextValue {
  dark: boolean
  toggleTheme: () => void
}

function readInitialTheme(): ThemeMode {
  try {
    return localStorage.getItem('constructtwin.docs.mode') === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

const PrefsContext = createContext<PrefsContextValue>({
  dark: true,
  toggleTheme: () => {},
})

export function Preferences({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>(readInitialTheme)
  const dark = mode === 'dark'

  useEffect(() => {
    document.documentElement.dataset.mode = mode
    try {
      localStorage.setItem('constructtwin.docs.mode', mode)
    } catch {
      /* Trình duyệt chế độ riêng tư có thể chặn lưu trữ cục bộ */
    }
  }, [mode])

  return (
    <PrefsContext.Provider
      value={{
        dark,
        toggleTheme: () => setMode((prev) => (prev === 'dark' ? 'light' : 'dark')),
      }}
    >
      {children}
    </PrefsContext.Provider>
  )
}

export function usePrefs(): PrefsContextValue {
  return useContext(PrefsContext)
}
