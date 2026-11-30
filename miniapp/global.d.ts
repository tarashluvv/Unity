declare module '*.css' {}

declare module 'vitest/config' {
  export function defineConfig(config: Record<string, any>): Record<string, any>;
}

// Import comprehensive Telegram WebApp types
/// <reference path="./src/types/telegram-webapp.d.ts" />
