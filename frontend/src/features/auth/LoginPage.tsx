import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, EyeOff, LogIn, Lock, Mail } from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { Button } from '@/components/ui/Button'
import { Logo } from '@/components/Logo'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { InlineAlert } from '@/components/feedback/States'
import { useAuth } from '@/features/auth/AuthProvider'
import { authApi } from '@/features/auth/api'
import { usePlatform } from '@/features/auth/usePlatform'
import { ApiError } from '@/lib/api-client'
import { applyApiErrors } from '@/lib/form-errors'

const schema = z.object({
  email: z.string().min(1, "L'e-mail est obligatoire.").email("Format d'e-mail invalide."),
  password: z.string().min(1, 'Le mot de passe est obligatoire.'),
})
type LoginValues = z.infer<typeof schema>

const VERIFIED_NOTICES: Record<string, { tone: 'info' | 'danger'; text: string }> = {
  '1': { tone: 'info', text: 'Adresse e-mail confirmée. Vous pouvez vous connecter.' },
  expired: {
    tone: 'danger',
    text: 'Ce lien de confirmation a expiré. Connectez-vous pour en recevoir un nouveau.',
  },
  invalid: { tone: 'danger', text: "Ce lien de confirmation n'est pas valide." },
}

export function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const platform = usePlatform()
  const [formError, setFormError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const [needsVerification, setNeedsVerification] = useState(false)
  const [resendMessage, setResendMessage] = useState<string | null>(null)
  const {
    getValues,
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  })

  if (user) return <Navigate to="/" replace />

  const from = (location.state as { from?: string } | null)?.from

  const verifiedNotice = VERIFIED_NOTICES[searchParams.get('verified') ?? '']
  const resetDone = searchParams.get('reset') === '1'

  const resend = async () => {
    setResendMessage(null)
    try {
      setResendMessage((await authApi.resendVerification(getValues('email'))).message)
    } catch (error) {
      setResendMessage(error instanceof Error ? error.message : 'Une erreur est survenue.')
    }
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    setNeedsVerification(false)
    setResendMessage(null)
    try {
      const signedIn = await login(values.email, values.password)
      navigate(
        from && from !== '/login' ? from : signedIn.role.scope === 'platform' ? '/admin' : '/',
        {
          replace: true,
        },
      )
    } catch (error) {
      setNeedsVerification(error instanceof ApiError && error.code === 'email_not_verified')
      setFormError(applyApiErrors(error, setError))
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div className="mb-2 flex flex-col items-center text-center">
        <span className="mb-4 flex size-20 items-center justify-center rounded-full bg-brand-50 ring-8 ring-brand-50/60">
          <Logo variant="icon" className="h-10" />
        </span>
        <h1 className="text-2xl font-bold text-brand-700">Connexion</h1>
        <p className="mt-1 text-sm text-ink-muted">Accédez à votre espace de travail.</p>
        <span aria-hidden="true" className="mt-3 h-0.5 w-10 rounded-full bg-brand-500" />
      </div>
      {verifiedNotice && (
        <InlineAlert tone={verifiedNotice.tone}>{verifiedNotice.text}</InlineAlert>
      )}
      {resetDone && (
        <InlineAlert tone="info">
          Mot de passe modifié. Connectez-vous avec le nouveau mot de passe.
        </InlineAlert>
      )}
      {formError && <InlineAlert>{formError}</InlineAlert>}
      {needsVerification && (
        <div className="space-y-2">
          <Button type="button" variant="secondary" size="sm" onClick={resend}>
            Renvoyer l&apos;e-mail de confirmation
          </Button>
          {resendMessage && <InlineAlert tone="info">{resendMessage}</InlineAlert>}
        </div>
      )}
      <FormField label="Adresse e-mail" error={errors.email?.message} required>
        {(control) => (
          <div className="relative">
            <Mail
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-brand-600"
              aria-hidden="true"
            />
            <Input
              type="email"
              autoComplete="username"
              autoFocus
              placeholder="nom@entreprise.com"
              {...control}
              {...register('email')}
              className="pl-10"
            />
          </div>
        )}
      </FormField>
      <FormField label="Mot de passe" error={errors.password?.message} required>
        {(control) => (
          <div className="relative">
            <Lock
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-brand-600"
              aria-hidden="true"
            />
            <Input
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              {...control}
              {...register('password')}
              className="pr-11 pl-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
              aria-pressed={showPassword}
              className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-control text-ink-muted hover:bg-brand-50 hover:text-brand-700"
            >
              {showPassword ? (
                <EyeOff className="size-4" aria-hidden="true" />
              ) : (
                <Eye className="size-4" aria-hidden="true" />
              )}
            </button>
          </div>
        )}
      </FormField>
      <Button
        type="submit"
        loading={isSubmitting}
        icon={<LogIn className="size-4" aria-hidden="true" />}
        className="h-11 w-full"
      >
        Se connecter
      </Button>
      <div className="flex items-center gap-3 text-sm">
        <span aria-hidden="true" className="h-px flex-1 bg-line" />
        <Link to="/forgot-password" className="font-medium text-brand-700 hover:underline">
          Mot de passe oublié ?
        </Link>
        <span aria-hidden="true" className="h-px flex-1 bg-line" />
      </div>
      {platform?.registration_enabled && (
        <div className="border-t border-line pt-4">
          <p className="mb-2 text-center text-sm text-ink-muted">Pas encore de compte ?</p>
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={() => navigate('/register')}
          >
            S&apos;inscrire
          </Button>
        </div>
      )}
    </form>
  )
}
