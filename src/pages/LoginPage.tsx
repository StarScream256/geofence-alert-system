import { useState, type FormEvent } from 'react'
import {
  ArrowRight,
  Eye,
  EyeOff,
  HardHat,
  LockKeyhole,
  Mail,
  Radio,
  Shield,
  TriangleAlert,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { supabase } from '../lib/supabaseClient'
import {
  fetchWorkerPortalState,
  type WorkerPortalState,
} from '../data/workerPortal'
import type { ResolvedTheme } from '../lib/theme'

type LoginMode = 'admin' | 'worker'

type Props = {
  initialError?: string
  initialMode?: LoginMode
  resolvedTheme?: ResolvedTheme
  onWorkerLogin: (deviceId: string, state: WorkerPortalState) => void
}

export function LoginPage({
  initialError = '',
  initialMode = 'admin',
  resolvedTheme = 'dark',
  onWorkerLogin,
}: Props) {
  const [mode, setMode] = useState<LoginMode>(initialMode)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [deviceId, setDeviceId] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState(initialError)

  const switchMode = (nextMode: LoginMode) => {
    if (isSubmitting) return
    setMode(nextMode)
    setError('')
  }

  const submitAdminLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

      if (signInError) setError(signInError.message)
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Tidak dapat menghubungi layanan autentikasi. Coba lagi.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const submitWorkerLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    const trimmed = deviceId.trim()
    if (!trimmed) {
      setError('Masukkan ID perangkat Anda terlebih dahulu.')
      return
    }

    setIsSubmitting(true)
    try {
      const state = await fetchWorkerPortalState(trimmed)
      onWorkerLogin(state.device.id, state)
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Gagal masuk ke Portal Pekerja. Periksa ID perangkat Anda.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main
      className={`${
        resolvedTheme === 'dark' ? 'dark ' : ''
      }relative grid min-h-screen place-items-center overflow-hidden bg-background px-4 py-8 text-foreground`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-96 bg-gradient-to-b from-muted/40 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 size-[min(90vw,44rem)] -translate-x-1/2 -translate-y-1/2 rounded-full border border-border/30"
      />

      <section
        className="relative z-10 w-full max-w-md rounded-xl border border-border bg-card/95 p-6 shadow-2xl sm:p-8"
        aria-labelledby="login-title"
      >
        <div className="flex items-center gap-3 border-b border-border pb-5">
          <span className="grid size-10 place-items-center rounded-lg border border-border bg-secondary text-secondary-foreground">
            <Shield size={21} />
          </span>
          <span className="grid text-base font-semibold leading-tight">
            SafeZone
            <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
              Control
            </span>
          </span>
          <span className="ml-auto rounded-full border border-border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
            Akses aman
          </span>
        </div>

        {/* Mode Switcher: Admin vs Worker */}
        <div
          className="mt-5 grid grid-cols-2 gap-1 rounded-lg border border-border bg-muted/40 p-1"
          role="tablist"
          aria-label="Pilih portal masuk"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'admin'}
            onClick={() => switchMode('admin')}
            className={`inline-flex items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition-colors ${
              mode === 'admin'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Shield size={14} />
            Admin Control
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'worker'}
            onClick={() => switchMode('worker')}
            className={`inline-flex items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition-colors ${
              mode === 'worker'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <HardHat size={14} />
            Portal Pekerja
          </button>
        </div>

        <div className="py-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
            {mode === 'admin'
              ? 'Ruang kendali · autentikasi admin'
              : 'Portal keselamatan · pekerja lapangan'}
          </p>
          <h1
            id="login-title"
            className="mt-2 text-2xl font-semibold tracking-tight"
          >
            {mode === 'admin'
              ? 'Masuk ke akun Anda'
              : 'Masuk ke Dashboard Pekerja'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {mode === 'admin'
              ? 'Gunakan akun admin yang telah terdaftar untuk mengelola zona dan personel.'
              : 'Masukkan ID perangkat GPS yang ditugaskan pada shift Anda untuk memantau status keselamatan dan arah keluar zona bahaya.'}
          </p>
        </div>

        {error && (
          <div
            className="mb-5 flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
            role="alert"
          >
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {mode === 'admin' ? (
          <form className="grid gap-2" onSubmit={submitAdminLogin}>
            <label className="text-sm font-medium" htmlFor="login-email">
              Email
            </label>
            <div className="relative mb-3">
              <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="login-email"
                name="email"
                type="email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="nama@perusahaan.co.id"
                className="h-11 rounded-lg bg-background/70 pl-10"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                disabled={isSubmitting}
              />
            </div>

            <label className="text-sm font-medium" htmlFor="login-password">
              Kata sandi
            </label>
            <div className="relative mb-2">
              <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Masukkan kata sandi"
                className="h-11 rounded-lg bg-background/70 px-10"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                disabled={isSubmitting}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="absolute right-1 top-1/2 -translate-y-1/2 rounded-md text-muted-foreground"
                aria-label={
                  showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'
                }
                onClick={() => setShowPassword((visible) => !visible)}
                disabled={isSubmitting}
              >
                {showPassword ? <EyeOff /> : <Eye />}
              </Button>
            </div>

            <Button
              type="submit"
              size="lg"
              variant="default"
              className="mt-2 h-11 w-full justify-between rounded-lg px-4 font-semibold"
              disabled={isSubmitting || !email.trim() || !password}
            >
              <span>{isSubmitting ? 'Memverifikasi…' : 'Masuk'}</span>
              <ArrowRight />
            </Button>
          </form>
        ) : (
          <form className="grid gap-2" onSubmit={submitWorkerLogin}>
            <label className="text-sm font-medium" htmlFor="worker-device-id">
              ID Perangkat Shift
            </label>
            <div className="relative mb-2">
              <Radio className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="worker-device-id"
                name="deviceId"
                type="text"
                autoCapitalize="characters"
                spellCheck={false}
                placeholder="Contoh: DEV-002 atau GPS-002"
                className="h-11 rounded-lg bg-background/70 pl-10 font-mono"
                value={deviceId}
                onChange={(event) => setDeviceId(event.target.value)}
                required
                disabled={isSubmitting}
              />
            </div>

            <p className="mb-2 text-xs text-muted-foreground">
              Gunakan ID perangkat yang sedang aktif ditugaskan ke nama Anda di
              menu Perangkat.
            </p>

            <Button
              type="submit"
              size="lg"
              variant="default"
              className="mt-1 h-11 w-full justify-between rounded-lg px-4 font-semibold"
              disabled={isSubmitting || !deviceId.trim()}
            >
              <span>
                {isSubmitting
                  ? 'Memeriksa perangkat…'
                  : 'Buka Dashboard Pekerja'}
              </span>
              <ArrowRight />
            </Button>
          </form>
        )}

        <div className="mt-6 flex items-center justify-center gap-2 border-t border-border pt-5 text-xs text-muted-foreground">
          <LockKeyhole className="size-4 shrink-0" />
          <span>Terhubung langsung ke sistem geofence Supabase.</span>
        </div>
      </section>

      <span className="absolute bottom-4 right-5 font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground/70">
        SafeZone Control · Access gate
      </span>
    </main>
  )
}
