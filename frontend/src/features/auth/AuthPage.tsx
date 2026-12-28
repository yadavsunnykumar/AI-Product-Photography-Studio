import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { Camera } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, Navigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { errorMessage } from '@/lib/api-client'
import { authService } from './auth-service'
import { useAuthStore } from './auth-store'
import { loginSchema, registerSchema, type RegisterValues } from './schemas'

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const isRegister = mode === 'register'
  const { token, signIn } = useAuthStore()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterValues>({
    // The login schema has no full_name, so the extra field is simply not validated there.
    resolver: zodResolver((isRegister ? registerSchema : loginSchema) as typeof registerSchema),
    defaultValues: { full_name: '', email: '', password: '' },
  })
  const submit = useMutation({
    mutationFn: ({ full_name, ...credentials }: RegisterValues) =>
      isRegister
        ? authService.register({ full_name, ...credentials })
        : authService.login(credentials),
    onSuccess: (data) => signIn(data.access_token),
  })

  if (token) return <Navigate to="/" replace />

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="mb-3 rounded-xl bg-primary p-3 text-primary-foreground">
            <Camera className="size-5" aria-hidden />
          </span>
          <h1 className="text-2xl font-semibold tracking-tight">
            {isRegister ? 'Create your account' : 'Welcome back'}
          </h1>
          <p className="text-sm text-muted-foreground">AI Product Photography Studio</p>
        </div>
        <Card>
          <CardContent className="pt-6">
            <form
              noValidate
              className="space-y-4"
              onSubmit={handleSubmit((values) => submit.mutate(values))}
            >
              {isRegister && (
                <FormField label="Full name" error={errors.full_name?.message}>
                  {(props) => <Input {...props} autoComplete="name" {...register('full_name')} />}
                </FormField>
              )}
              <FormField label="Email" error={errors.email?.message}>
                {(props) => (
                  <Input {...props} type="email" autoComplete="email" {...register('email')} />
                )}
              </FormField>
              <FormField label="Password" error={errors.password?.message}>
                {(props) => (
                  <Input
                    {...props}
                    type="password"
                    autoComplete={isRegister ? 'new-password' : 'current-password'}
                    {...register('password')}
                  />
                )}
              </FormField>
              {submit.isError && (
                <p role="alert" className="text-sm text-destructive">
                  {errorMessage(submit.error)}
                </p>
              )}
              <Button className="w-full" disabled={submit.isPending}>
                {submit.isPending ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
              </Button>
            </form>
          </CardContent>
        </Card>
        <p className="mt-4 text-center text-sm text-muted-foreground">
          {isRegister ? 'Already have an account?' : 'New here?'}{' '}
          <Link className="font-medium text-primary" to={isRegister ? '/login' : '/register'}>
            {isRegister ? 'Sign in' : 'Create an account'}
          </Link>
        </p>
      </div>
    </main>
  )
}
