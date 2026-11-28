import { supabase } from '../lib/supabaseClient'
import type { Worker } from '../types'

export async function fetchWorkers(): Promise<Worker[]> {
  const { data, error } = await supabase
    .from('worker')
    .select('id, full_name, role_title, company, active')
    .order('full_name', { ascending: true })

  if (error) throw error

  return data.map((row) => ({
    id: row.id,
    fullName: row.full_name,
    roleTitle: row.role_title,
    company: row.company,
    active: row.active,
  }))
}
