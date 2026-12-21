/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_MODE: 'mock' | 'live'
  readonly VITE_APP_NAME: string
  readonly VITE_DEFAULT_LOCALE: 'ar' | 'en'
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
