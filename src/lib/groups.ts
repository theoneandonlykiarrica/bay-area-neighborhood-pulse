import { Baby, BookOpen, HeartPulse, Landmark, type LucideIcon, Scale, Trees, UsersRound, Utensils } from 'lucide-react'
import type { CATEGORIES } from '../../supabase/functions/_shared/domain.ts'

type Category = (typeof CATEGORIES)[number]
export type Group = { label: string; Icon: LucideIcon; categories: readonly Category[] }

/** The buttons people browse by. Every category belongs to exactly one. */
export const GROUPS: readonly Group[] = [
  { label: 'Food', Icon: Utensils, categories: ['Food & Essentials', 'Food Banks'] },
  { label: 'Health Care', Icon: HeartPulse, categories: ['Health & Wellness', 'Hospitals & Clinics'] },
  { label: 'Law', Icon: Scale, categories: ['Legal Aid & Attorneys'] },
  { label: 'Civics', Icon: Landmark, categories: ['City & State Services', 'Tax Services & Offices'] },
  { label: 'Parks', Icon: Trees, categories: ['Parks & Outdoors'] },
  { label: 'Family', Icon: Baby, categories: ['Family Support', 'Schools & Youth'] },
  { label: 'Learn & Work', Icon: BookOpen, categories: ['Libraries & Museums', 'Workspaces & Wi-Fi', 'Career & Workshops'] },
  { label: 'Community', Icon: UsersRound, categories: ['Community Gatherings', 'Churches & Faith', 'Nonprofits'] },
]
