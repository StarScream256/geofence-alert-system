import { supabase } from '../lib/supabaseClient'
import type { ActiveAssignment, Device } from '../types'
import type { DeviceRow } from '../lib/database.rows'

export type SimulateDeviceTelemetryInput = {
  deviceId: string
  battery: number
  latitude: number
  longitude: number
}

export type AssignDeviceInput = {
  deviceId: string
  workerId: string
  shiftEnd?: string | null
  existingAssignment?: ActiveAssignment | null
}

export async function fetchDevices(): Promise<Device[]> {
  const { data, error } = await supabase
    .from('device')
    .select('id, battery, last_seen, zones_version_synced, state')
    .order('id', { ascending: true })

  if (error) throw error

  return data.map((row) => ({
    id: row.id,
    battery: row.battery,
    lastSeen: row.last_seen,
    zonesVersionSynced: row.zones_version_synced,
    state: row.state,
  }))
}

export async function createDevice(id: string): Promise<Device> {
  const { data, error } = await supabase
    .from('device')
    .insert({
      id: id,
      battery: null,
      last_seen: null,
      zones_version_synced: null,
      state: null,
      secret_hash: null,
    })
    .select('id, battery, last_seen, zones_version_synced, state')
    .single()

  if (error) throw error
  if (!data) throw new Error('Tidak ada data yang dikembalikan setelah membuat perangkat.')

  return {
    id: data.id,
    battery: data.battery,
    lastSeen: data.last_seen,
    zonesVersionSynced: data.zones_version_synced,
    state: data.state,
  }
}

export async function updateDevice(
  id: string,
  updates: Partial<Omit<Device, 'id'>>,
): Promise<Device> {
  const payload: Partial<DeviceRow> = {}

  if (updates.battery !== undefined) payload.battery = updates.battery
  if (updates.lastSeen !== undefined) payload.last_seen = updates.lastSeen
  if (updates.zonesVersionSynced !== undefined) {
    payload.zones_version_synced = updates.zonesVersionSynced
  }
  if (updates.state !== undefined) payload.state = updates.state

  const { data, error } = await supabase
    .from('device')
    .update(payload)
    .eq('id', id)
    .select()
    .single()

  if (error) throw error
  if (!data) throw new Error('Tidak ada data yang dikembalikan setelah memperbarui perangkat.')

  return {
    id: data.id,
    battery: data.battery,
    lastSeen: data.last_seen,
    zonesVersionSynced: data.zones_version_synced,
    state: data.state,
  }
}

export async function deleteDevice(id: string): Promise<void> {
  const { error } = await supabase
    .from('device')
    .delete()
    .eq('id', id)

  if (error) throw error
}

export async function simulateDeviceTelemetry(
  values: SimulateDeviceTelemetryInput,
) {
  const { data, error } = await supabase.rpc(
    'simulate_device_telemetry',
    {
      p_device_id: values.deviceId,
      p_battery: values.battery,
      p_latitude: values.latitude,
      p_longitude: values.longitude,
      p_accuracy: 10,
    },
  )

  if (error) throw error

  return data
}

export async function endDeviceAssignment(
  assignment: Pick<ActiveAssignment, 'id' | 'shiftStart'>,
): Promise<void> {
  const shiftStartMs = Date.parse(assignment.shiftStart)
  const endMs = Number.isFinite(shiftStartMs)
    ? Math.max(Date.now(), shiftStartMs + 1000)
    : Date.now()

  const { error } = await supabase
    .from('assignment')
    .update({ shift_end: new Date(endMs).toISOString() })
    .eq('id', assignment.id)

  if (error) throw error
}

export async function assignDeviceToWorker({
  deviceId,
  workerId,
  shiftEnd = null,
  existingAssignment = null,
}: AssignDeviceInput): Promise<void> {
  const existingStartMs = existingAssignment
    ? Date.parse(existingAssignment.shiftStart)
    : NaN
  const startMs =
    existingAssignment && Number.isFinite(existingStartMs)
      ? Math.max(Date.now(), existingStartMs + 1000)
      : Date.now()

  if (shiftEnd) {
    const endMs = Date.parse(shiftEnd)
    if (!Number.isFinite(endMs) || endMs <= startMs) {
      throw new Error('Waktu akhir shift harus lebih besar dari waktu mulai sekarang.')
    }
  }

  const startIso = new Date(startMs).toISOString()

  if (existingAssignment) {
    const { error: endError } = await supabase
      .from('assignment')
      .update({ shift_end: startIso })
      .eq('id', existingAssignment.id)

    if (endError) throw endError
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { error: insertError } = await supabase.from('assignment').insert({
    device_id: deviceId,
    worker_id: workerId,
    shift_start: startIso,
    shift_end: shiftEnd,
    verified_by: user?.id ?? null,
  })

  if (insertError) throw insertError
}