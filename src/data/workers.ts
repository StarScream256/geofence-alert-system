import { supabase } from '../lib/supabaseClient'
import type { Worker } from '../types'
import type { WorkerRow } from '../lib/database.types'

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

export async function createWorker(worker: Omit<Worker, 'id'>): Promise<Worker> {
  const { data, error } = await supabase
    .from('worker')
    .insert({
      full_name: worker.fullName,
      role_title: worker.roleTitle,
      company: worker.company,
      active: worker.active,
      emergency_contact: null,
    })
    .select()
    .single()

  if (error) throw error
  if (!data) throw new Error('Tidak ada data yang dikembalikan setelah membuat personel.')

  return {
    id: data.id,
    fullName: data.full_name,
    roleTitle: data.role_title,
    company: data.company,
    active: data.active,
  }
}

export async function updateWorker(
  id: string,
  updates: Partial<Omit<Worker, 'id'>>,
): Promise<Worker> {
  const payload: Partial<WorkerRow> = {}
  if (updates.fullName !== undefined) payload.full_name = updates.fullName
  if (updates.roleTitle !== undefined) payload.role_title = updates.roleTitle
  if (updates.company !== undefined) payload.company = updates.company
  if (updates.active !== undefined) payload.active = updates.active

  const { data, error } = await supabase
    .from('worker')
    .update(payload)
    .eq('id', id)
    .select()
    .single()

  if (error) throw error
  if (!data) throw new Error('Tidak ada data yang dikembalikan setelah memperbarui personel.')

  return {
    id: data.id,
    fullName: data.full_name,
    roleTitle: data.role_title,
    company: data.company,
    active: data.active,
  }
}

export async function deleteWorker(id: string): Promise<void> {
  const { error } = await supabase.from('worker').delete().eq('id', id)

  if (error) throw error
}
