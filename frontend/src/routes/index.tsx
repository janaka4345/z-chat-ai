import { createFileRoute } from '@tanstack/react-router'

import { Home } from '#/lib/home-shell.tsx'

export const Route = createFileRoute('/')({ component: Home })
