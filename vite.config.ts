/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    // Pure-function tests (lib/geo, lib/rating) don't touch the DOM, so a
    // plain node environment is enough — no jsdom dependency needed.
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
