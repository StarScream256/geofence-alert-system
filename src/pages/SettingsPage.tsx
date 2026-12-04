import { Check, Monitor, Moon, Palette, Sun } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card'
import type { ResolvedTheme, ThemePreference } from '../lib/theme'

type Props = {
  theme: ThemePreference
  resolvedTheme: ResolvedTheme
  systemTheme: ResolvedTheme
  onThemeChange: (theme: ThemePreference) => void
}

type ThemeOption = {
  value: ThemePreference
  label: string
  description: string
  icon: LucideIcon
}

export function SettingsPage({
  theme,
  resolvedTheme,
  systemTheme,
  onThemeChange,
}: Props) {
  const options: ThemeOption[] = [
    {
      value: 'light',
      label: 'Light',
      description: 'Tampilan terang dengan kontras bersih untuk ruangan bercahaya.',
      icon: Sun,
    },
    {
      value: 'dark',
      label: 'Dark',
      description: 'Tampilan gelap ruang kontrol yang nyaman untuk pemantauan lama.',
      icon: Moon,
    },
    {
      value: 'system',
      label: 'System',
      description: `Mengikuti preferensi perangkat secara otomatis (saat ini ${
        systemTheme === 'dark' ? 'Dark' : 'Light'
      }).`,
      icon: Monitor,
    },
  ]

  return (
    <div className="grid max-w-4xl gap-4">
      <Card className="gap-0 overflow-hidden">
        <CardHeader className="border-b border-border p-4 sm:p-5">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Palette size={18} className="text-muted-foreground" aria-hidden="true" />
            Tema tampilan
          </CardTitle>
          <CardDescription className="text-sm">
            Pilih tema antarmuka untuk aplikasi. Perubahan diterapkan secara langsung dan
            disimpan pada browser ini.
          </CardDescription>
        </CardHeader>

        <CardContent className="grid gap-4 p-4 sm:p-5">
          <div
            className="grid gap-3 sm:grid-cols-3"
            role="radiogroup"
            aria-label="Pilihan tema tampilan"
          >
            {options.map(({ value, label, description, icon: Icon }) => {
              const selected = theme === value
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onThemeChange(value)}
                  className={`group grid content-start gap-3 rounded-xl border p-4 text-left transition-all ${
                    selected
                      ? 'border-primary bg-primary/10 ring-1 ring-primary'
                      : 'border-border bg-background/50 hover:border-ring hover:bg-muted/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`grid size-9 place-items-center rounded-lg border ${
                        selected
                          ? 'border-primary/40 bg-primary/15 text-primary'
                          : 'border-border bg-muted text-muted-foreground'
                      }`}
                    >
                      <Icon size={17} aria-hidden="true" />
                    </span>

                    {selected && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground">
                        <Check size={12} aria-hidden="true" />
                        Aktif
                      </span>
                    )}
                  </div>

                  {/* Mini theme preview */}
                  <div
                    className="grid h-14 overflow-hidden rounded-lg border border-border"
                    aria-hidden="true"
                  >
                    {value === 'light' && (
                      <div className="grid grid-cols-[26%_1fr] bg-[#f4f7fb]">
                        <div className="border-r border-[#dce4ee] bg-white p-1.5">
                          <div className="h-1.5 w-3/4 rounded bg-[#cbd5e1]" />
                          <div className="mt-1.5 h-1.5 w-1/2 rounded bg-[#e2e8f0]" />
                        </div>
                        <div className="grid gap-1.5 p-2">
                          <div className="h-2 w-1/2 rounded bg-[#94a3b8]" />
                          <div className="h-4 rounded border border-[#dce4ee] bg-white" />
                        </div>
                      </div>
                    )}
                    {value === 'dark' && (
                      <div className="grid grid-cols-[26%_1fr] bg-[#07121d]">
                        <div className="border-r border-[#263747] bg-[#0e1b28] p-1.5">
                          <div className="h-1.5 w-3/4 rounded bg-[#3b526b]" />
                          <div className="mt-1.5 h-1.5 w-1/2 rounded bg-[#263747]" />
                        </div>
                        <div className="grid gap-1.5 p-2">
                          <div className="h-2 w-1/2 rounded bg-[#7898bc]" />
                          <div className="h-4 rounded border border-[#263747] bg-[#111f2d]" />
                        </div>
                      </div>
                    )}
                    {value === 'system' && (
                      <div className="grid grid-cols-2">
                        <div className="grid gap-1.5 border-r border-[#dce4ee] bg-[#f4f7fb] p-2">
                          <div className="h-2 w-2/3 rounded bg-[#94a3b8]" />
                          <div className="h-4 rounded border border-[#dce4ee] bg-white" />
                        </div>
                        <div className="grid gap-1.5 bg-[#07121d] p-2">
                          <div className="h-2 w-2/3 rounded bg-[#7898bc]" />
                          <div className="h-4 rounded border border-[#263747] bg-[#111f2d]" />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="grid gap-1">
                    <strong className="text-sm font-semibold text-foreground">
                      {label}
                    </strong>
                    <span className="text-xs leading-relaxed text-muted-foreground">
                      {description}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3.5 py-2.5 text-xs text-muted-foreground">
            <span>
              Tema aktif saat ini:{' '}
              <strong className="font-medium text-foreground">
                {resolvedTheme === 'dark' ? 'Dark' : 'Light'}
              </strong>
              {theme === 'system' ? ' (otomatis dari sistem)' : ''}
            </span>
            <span className="font-mono text-[11px]">localStorage: safezone-theme</span>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
