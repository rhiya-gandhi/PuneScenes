import { useState } from 'react'
import { getGoogleIdToken } from '../models/googleAuthService'

function googleErrorMessage(error) {
  if (error.code === 'auth/popup-closed-by-user' || error.code === 'auth/cancelled-popup-request') {
    return 'Google sign-in was cancelled. Please try again.'
  }
  if (error.code === 'auth/popup-blocked') {
    return 'Your browser blocked the Google sign-in popup. Allow popups and try again.'
  }
  if (error.code?.startsWith('auth/')) {
    return 'Google sign-in could not start. Check the Firebase configuration and try again.'
  }
  return error.message || 'Google sign-in failed. Please try again.'
}

export default function GoogleSignInButton({ onGoogleLogin, disabled = false, onError }) {
  const [loading, setLoading] = useState(false)

  async function handleClick() {
    setLoading(true)
    onError('')
    try {
      const idToken = await getGoogleIdToken()
      await onGoogleLogin(idToken)
    } catch (error) {
      onError(error.message && error.code === undefined ? error.message : googleErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }

  return (
    <button className="google-button" type="button" onClick={handleClick} disabled={disabled || loading}>
      <svg aria-hidden="true" viewBox="0 0 48 48" width="20" height="20">
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" transform="translate(0 4)" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.75 7.18l7.73 6C44.43 37.98 46.98 31.87 46.98 24.55Z" />
        <path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.9 23.9 0 0 0 0 21.56l7.98-6.19Z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.14 1.45-4.88 2.3-8.18 2.3-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
      </svg>
      {loading ? 'Connecting to Google…' : 'Continue with Google'}
    </button>
  )
}
