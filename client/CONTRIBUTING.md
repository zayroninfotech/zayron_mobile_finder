# Client Contributing Guide

## Code Style

- TypeScript strict mode enabled
- ESLint + Prettier configured
- Component naming: PascalCase
- Hook naming: camelCase with 'use' prefix
- File naming: kebab-case for non-components

## Component Structure

```
ComponentName/
├── ComponentName.tsx
├── ComponentName.styles.ts (if needed)
├── index.ts
└── ComponentName.test.tsx
```

## State Management

- React hooks for local state
- React Query / SWR for server state
- Context for shared UI state
