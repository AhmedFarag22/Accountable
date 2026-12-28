import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { errorMessage } from '../api/client'
import type { Person } from '../api/me'
import { Button } from '../components/Button'
import { TextField } from '../components/fields'
import { NAME_RULES, saveOrShowErrors } from '../components/FormPanel'
import { FormError } from '../components/messages'
import type { SignInSettings } from './entrance'

type SignIn = (email: string, password?: string) => Promise<void>
export type SignInProps = { settings: SignInSettings; signIn: SignIn }

/** An email and a password, or in practice the made-up teammates. */
export function SignInForm({ settings, signIn, email = '' }: SignInProps & { email?: string }) {
  return settings.practice ? (
    <Teammates teammates={settings.teammates} signIn={signIn} />
  ) : (
    <EmailAndPassword signIn={signIn} email={email} />
  )
}

const REQUIRED = { validate: NAME_RULES.validate }

function EmailAndPassword({ signIn, email }: { signIn: SignIn; email: string }) {
  const form = useForm({ defaultValues: { email, password: '' } })
  const { errors, isSubmitting } = form.formState
  const { setFocus } = form
  // In the dialog the email is filled in. A form that's open behind it takes back the focus until the dialog has settled.
  useEffect(() => {
    const settled = setTimeout(() => setFocus(email ? 'password' : 'email'))
    return () => clearTimeout(settled)
  }, [email, setFocus])
  const submit = form.handleSubmit(async (values) => {
    await saveOrShowErrors(form, () => signIn(values.email.trim(), values.password))
  })
  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      <TextField
        label="Email"
        type="email"
        autoComplete="username"
        error={errors.email?.message}
        {...form.register('email', REQUIRED)}
      />
      <TextField
        label="Password"
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...form.register('password', { required: 'This is required.' })}
      />
      {errors.root?.message && <FormError>{errors.root.message}</FormError>}
      <Button type="submit" className="mt-1" disabled={isSubmitting}>
        {isSubmitting ? 'Signing in' : 'Sign in'}
      </Button>
      <p className="text-sm text-slate">Need an account or a new password? Ask the person who set up Accountable.</p>
    </form>
  )
}

function Teammates({ teammates, signIn }: { teammates: Person[]; signIn: SignIn }) {
  const [choosing, setChoosing] = useState(false)
  const [problem, setProblem] = useState('')
  const choose = async (email: string) => {
    setChoosing(true)
    setProblem('')
    try {
      await signIn(email)
    } catch (error) {
      setProblem(errorMessage(error))
    }
    setChoosing(false)
  }
  return (
    <div className="grid gap-3">
      <p className="mb-1 text-slate">Practice data. Choose who to sign in as.</p>
      {teammates.map(({ name, email, initials }) => (
        <Button
          key={email}
          look="secondary"
          className="justify-start"
          disabled={choosing}
          onClick={() => void choose(email)}
        >
          <span
            aria-hidden="true"
            className="grid size-8 place-items-center rounded-full bg-solid text-[13px] text-on-solid"
          >
            {initials}
          </span>
          {name}
        </Button>
      ))}
      {problem && <FormError>{problem}</FormError>}
    </div>
  )
}
