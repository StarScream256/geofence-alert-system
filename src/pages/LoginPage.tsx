import { useState, type FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, Shield } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'

export function LoginPage({ initialError = '' }: { initialError?: string }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState(initialError)

  const submitLogin = async (event: FormEvent<HTMLFormElement>) => {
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

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="login-title">
        <div className="auth-brand">
          <span className="auth-brand-mark"><Shield size={22} /></span>
          <span className="auth-brand-name">SafeZone<span>Control</span></span>
          <span className="auth-environment">AKSES AMAN</span>
        </div>

        <div className="auth-intro">
          <span className="auth-eyebrow">RUANG KENDALI · AUTENTIKASI</span>
          <h1 id="login-title">Masuk ke akun Anda</h1>
          <p>Gunakan akun yang telah terdaftar untuk melanjutkan ke dashboard.</p>
        </div>

        {error && (
          <div className="auth-error" role="alert">
            <LockKeyhole size={16} />
            <span>{error}</span>
          </div>
        )}

        <form className="auth-form" onSubmit={submitLogin}>
          <label htmlFor="login-email">Email</label>
          <div className="auth-input-wrap">
            <Mail size={17} aria-hidden="true" />
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="nama@perusahaan.co.id"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              disabled={isSubmitting}
            />
          </div>

          <div className="auth-password-label">
            <label htmlFor="login-password">Kata sandi</label>
          </div>
          <div className="auth-input-wrap">
            <LockKeyhole size={17} aria-hidden="true" />
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Masukkan kata sandi"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              disabled={isSubmitting}
            />
            <button
              className="auth-password-toggle"
              type="button"
              aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
              onClick={() => setShowPassword((visible) => !visible)}
              disabled={isSubmitting}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>

          <button className="auth-submit" type="submit" disabled={isSubmitting || !email.trim() || !password}>
            <span>{isSubmitting ? 'Memverifikasi…' : 'Masuk'}</span>
            <ArrowRight size={17} />
          </button>
        </form>

        <div className="auth-security-note">
          <LockKeyhole size={15} />
          <span>Autentikasi dikelola secara aman oleh Supabase.</span>
        </div>
        <p className="auth-footer">Jika belum memiliki akun, hubungi administrator sistem.</p>
      </section>
      <span className="auth-background-label">SAFEZONE CONTROL · ACCESS GATE</span>
    </main>
  )
}
