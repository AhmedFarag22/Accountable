import { Logo } from '../components/Logo'
import { PageTitle } from '../components/Page'
import { SignInForm, type SignInProps } from './SignInForm'

export function SignInScreen(props: SignInProps) {
  return (
    <main className="grid min-h-screen place-items-center py-7">
      <PageTitle>Sign in</PageTitle>
      <section aria-label="Sign in" className="w-[420px] rounded-panel bg-panel p-8 shadow-panel">
        <div className="mb-7 flex flex-col items-center text-center">
          <Logo className="mb-4" />
          <h1>Accountable</h1>
          <p className="font-serif text-[21px] leading-[normal] text-slate italic">
            Your customers and sales in one place
          </p>
        </div>
        <SignInForm {...props} />
      </section>
    </main>
  )
}
