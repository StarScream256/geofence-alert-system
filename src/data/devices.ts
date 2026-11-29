import { supabase } from '../lib/supabaseClient'
import type { Device } from '../types'
import type { DeviceRow } from '../lib/database.rows'

export type SimulateDeviceTelemetryInput = {
  deviceId: string
  battery: number
  latitude: number
  longitude: number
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