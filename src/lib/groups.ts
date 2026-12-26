import { Baby, BookOpen, HeartPulse, Landmark, type LucideIcon, Scale, Trees, UsersRound, Utensils } from 'lucide-react'
import type { CATEGORIES } from '../../supabase/functions/_shared/domain.ts'

type Category = (typeof CATEGORIES)[number]
export type Group = { label: string; Icon: LucideIcon; color: string; categories: readonly Category[] }

/** The buttons people browse by. Every category belongs to exactly one. */
export const GROUPS: readonly Group[] = [
  { label: 'Food', Icon: Utensils, color: '#c8372d', categories: ['Food & Essentials', 'Food Banks'] },
  { label: 'Health Care', Icon: HeartPulse, color: '#0c4da2', categories: ['Health & Wellness', 'Hospitals & Clinics'] },
  { label: 'Law', Icon: Scale, color: '#6a4596', categories: ['Legal Aid & Attorneys'] },
  { label: 'Civics', Icon: Landmark, color: '#4b5563', categories: ['City & State Services', 'Tax Services & Offices'] },
  { label: 'Parks', Icon: Trees, color: '#1e7b45', categories: ['Parks & Outdoors'] },
  { label: 'Family', Icon: Baby, color: '#b0500a', categories: ['Family Support', 'Schools & Youth'] },
  { label: 'Learn & Work', Icon: BookOpen, color: '#0b7285', categories: ['Libraries & Museums', 'Workspaces & Wi-Fi', 'Career & Workshops'] },
  { label: 'Community', Icon: UsersRound, color: '#a62a68', categories: ['Community Gatherings', 'Churches & Faith', 'Nonprofits'] },
]

export const groupOf = (category: string) => GROUPS.find((g) => (g.categories as readonly string[]).includes(category))
