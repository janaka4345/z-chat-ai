import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

import { AppShell } from '#/features/canvas/app-shell.tsx'

const homeSearchSchema = z.object({
  thread: z.string().uuid().optional(),
  branch: z.coerce.number().optional(),
})

export const Route = createFileRoute('/')({
  validateSearch: homeSearchSchema,
  component: AppShell,
})
