import { supabase } from '../lib/supabaseClient'
import type {
  Device,
  PointGeometry,
  SafetyEvent,
  Zone,
} from '../types'

export type WorkerPortalState = {
  device: Device
  assignment: {
    id: string
    shiftStart: string
    shiftEnd: string | null
  }
  worker: {
    id: string
    fullName: string
    roleTitle: string | null
    company: string | null
    active: boolean
  }
  latestFix: {
    timestamp: string
    accuracy: number
    geometry: PointGeometry
  } | null
  zones: Zone[]
  events: SafetyEvent[]
}

export async function fetchWorkerPortalState(
  deviceId: string,
): Promise<WorkerPortalState> {
  const trimmed = deviceId.trim()
  if (!trimmed) {
    throw new Error('Masukkan ID perangkat terlebih dahulu.')
  }

  const { data, error } = await supabase.rpc('get_worker_portal_state', {
    p_device_id: trimmed,
  })

  if (error) {
    throw new Error(error.message || 'Gagal memuat dashboard pekerja.')
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Format data portal pekerja tidak valid.')
  }

  return data as unknown as WorkerPortalState
}

export type ReportWorkerGpsInput = {
  deviceId: string
  latitude: number
  longitude: number
  accuracy: number
  battery?: number | null
}

export async function reportWorkerGps(
  input: ReportWorkerGpsInput,
): Promise<void> {
  const { error } = await supabase.rpc('report_worker_gps', {
    p_device_id: input.deviceId,
    p_latitude: input.latitude,
    p_longitude: input.longitude,
    p_accuracy: Math.max(0, Math.round(input.accuracy * 10) / 10),
    p_battery: input.battery ?? null,
  })

  if (error) {
    throw new Error(error.message || 'Gagal mengirim koordinat GPS ke server.')
  }
}
