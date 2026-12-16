import { fileURLToPath } from 'node:url'

export default {
  root: fileURLToPath(new URL('..', import.meta.url)),
  resolve: {
    alias: [
      {
        find: /^@\//,
        replacement: '@/',
        async customResolver(source: string, importer: string | undefined) {
          const app = importer?.includes('/apps/cms/') ? '../../cms/src/' : '../src/'
          return this.resolve(
            fileURLToPath(new URL(app + source.slice(2), import.meta.url)),
            importer,
            { skipSelf: true }
          )
        },
      },
      {
        find: '@testing-library/react',
        replacement: fileURLToPath(
          new URL('../../cms/node_modules/@testing-library/react', import.meta.url)
        ),
      },
    ],
    dedupe: ['react', 'react-dom', 'antd'],
  },
  esbuild: { jsx: 'automatic' as const },
  test: {
    environment: 'jsdom',
    include: ['tests/consent-signup-filled-preview.test.tsx', 'tests/portrait-signup-filled-document.test.ts'],
    css: true,
  },
}
