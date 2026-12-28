// made changes in login page / error handling 
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import PasswordField from '../components/PasswordField'
import GoogleSignInButton from '../components/GoogleSignInButton'
import GoogleRegistrationChoice from '../components/GoogleRegistrationChoice'
import { useToast } from '../components/useToast'
import { useAuth } from '../controllers/useAuth'
import { getApiError } from '../models/authApi'
import { validateEmail } from '../models/formValidation'

export default function LoginPage() {
  const { login, googleLogin, completeGoogleRegistration } = useAuth()
  const notify = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [pendingGoogle, setPendingGoogle] = useState(null)

  async function handleGoogleLogin(idToken) {
    setSubmitting(true)
    try {
      const user = await googleLogin(idToken)
      if (user.registration_required) {
        setPendingGoogle({ idToken, identity: user })
        return
      }
      notify(`Logged in successfully. Welcome, ${user.first_name || user.email}!`, 'success')
      const requested = searchParams.get('next')
      const roleWorkspace = user.role === 'viewer' ? '/' : `/dashboard/${user.role}`
      navigate(requested?.startsWith('/') && requested !== '/' ? requested : roleWorkspace, { replace: true })
    } catch (requestError) {
      throw new Error(getApiError(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  async function finishGoogleRegistration(registration) {
    try {
      const user = await completeGoogleRegistration(pendingGoogle.idToken, registration)
      const roleWorkspace = user.role === 'viewer' ? '/' : `/dashboard/${user.role}`
      navigate(roleWorkspace, { replace: true })
    } catch (requestError) {
      throw new Error(getApiError(requestError))
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    const emailError = email.trim()
      ? validateEmail(email)
      : 'Please enter your email.'

    const passwordError = password
      ? ''
      : 'Please enter your password.'

    const nextErrors = {
      email: emailError,
      password: passwordError
    }

    setFieldErrors(nextErrors)

    const firstError = emailError || passwordError

    if (firstError) {
      return
    }

    setSubmitting(true)

    try {
      const user = await login({
        email: email.trim(),
        password
      })

      notify(
        `Logged in successfully. Welcome, ${user.first_name || user.email}!`,
        'success'
      )

      const requested = searchParams.get('next')
      const roleWorkspace = user.role === 'viewer' ? '/' : `/dashboard/${user.role}`
      // The home page uses `next=/` on its login link. Keep that default from
      // sending hosts and admins back to the public screen after signing in.
      const destination = requested?.startsWith('/') && requested !== '/'
        ? requested
        : roleWorkspace

      navigate(destination, { replace: true })

    } catch (requestError) {
      const message = getApiError(requestError)
      setError(message)
      notify(message, 'error')

    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout mode="login">
      <div className="auth-card">
        <h2>Welcome back</h2>
        <p className="auth-intro">
          Log in to find your next Pune moment.
        </p>

        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}

        {!pendingGoogle && <GoogleSignInButton
          onGoogleLogin={handleGoogleLogin}
          disabled={submitting}
          onError={(message) => { setError(message); if (message) notify(message, 'error') }}
        />}
        {pendingGoogle && (
          <GoogleRegistrationChoice
            identity={pendingGoogle.identity}
            onComplete={finishGoogleRegistration}
            disabled={submitting}
          />
        )}
        {!pendingGoogle && <div className="auth-divider"><span>OR</span></div>}

        <form
          className="form-stack"
          onSubmit={handleSubmit}
          noValidate
          hidden={Boolean(pendingGoogle)}
        >
          <div className="field">
            <label htmlFor="email">Email address</label>

            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                setFieldErrors((current) => ({
                  ...current,
                  email: ''
                }))
              }}
              onBlur={() => {
                const message = email.trim()
                  ? validateEmail(email)
                  : 'Please enter your email.'

                setFieldErrors((current) => ({
                  ...current,
                  email: message
                }))
              }}
              aria-invalid={Boolean(fieldErrors.email)}
              required
            />

            {fieldErrors.email && (
              <span className="field-error">
                {fieldErrors.email}
              </span>
            )}
          </div>

          <PasswordField
            id="password"
            label="Password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value)
              setFieldErrors((current) => ({
                ...current,
                password: ''
              }))
            }}
            onBlur={() => {
              const message = password
                ? ''
                : 'Please enter your password.'

              setFieldErrors((current) => ({
                ...current,
                password: message
              }))
            }}
            autoComplete="current-password"
            error={fieldErrors.password}
          />

          <button
            className="primary-button"
            type="submit"
            disabled={submitting}
          >
            {submitting ? 'Logging in…' : 'Log in'}
          </button>
        </form>

        <p className="auth-foot" hidden={Boolean(pendingGoogle)}>
          New to Pune Scenes?{' '}
          <Link className="text-link" to="/register">
            Create an account
          </Link>
        </p>
      </div>
    </AuthLayout>
  )
}
