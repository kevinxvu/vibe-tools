type RuntimeConfig = {
  API_BASE_URL?: string;
  APP_ID?: string;
};

declare global {
  interface Window {
    __APP_CONFIG__?: RuntimeConfig;
  }
}

const runtimeConfig = window.__APP_CONFIG__ ?? {};

const DEFAULTS: Partial<RuntimeConfig> = {
  API_BASE_URL: window.location.origin,
  APP_ID: 'vibe-tools',
};

export const getRuntimeConfig = (key: keyof RuntimeConfig): string => {
  return runtimeConfig[key] || DEFAULTS[key] || '';
};
