import { useState } from 'react'

export default function GoogleRegistrationChoice({ identity, onComplete, disabled = false }) {
  const [role, setRole] = useState('')
  const [organizationName, setOrganizationName] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function finishRegistration(selectedRole) {
    if (selectedRole === 'host' && !organizationName.trim()) {
      setError('Organization name is required for Host accounts.')
      return
    }
    setError('')
    setSaving(true)
    try {
      await onComplete({
        role: selectedRole,
        ...(selectedRole === 'host' ? { organization_name: organizationName.trim() } : {}),
      })
    } catch (requestError) {
      setError(requestError.message || 'Could not complete registration. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="google-registration" aria-labelledby="google-registration-title">
      <p className="google-verified">Google verified: <strong>{identity.email}</strong></p>
      <h3 id="google-registration-title">How would you like to join Pune Scenes?</h3>
      {!role ? (
        <div className="google-role-options">
          <button type="button" className="google-role-button" disabled={disabled || saving} onClick={() => finishRegistration('viewer')}>
            <strong>Stay as a Viewer</strong>
            <span>Explore events and plan your Pune outings.</span>
          </button>
          <button type="button" className="google-role-button" disabled={disabled || saving} onClick={() => setRole('host')}>
            <strong>Register as a Host</strong>
            <span>Organize and manage experiences.</span>
          </button>
        </div>
      ) : (
        <div className="google-host-details">
          <label htmlFor="google-organization-name">Organization name</label>
          <input
            id="google-organization-name"
            autoComplete="organization"
            value={organizationName}
            onChange={(event) => setOrganizationName(event.target.value)}
            aria-invalid={Boolean(error)}
          />
          <button className="primary-button" type="button" disabled={disabled || saving} onClick={() => finishRegistration('host')}>
            {saving ? 'Creating Host account…' : 'Continue as Host'}
          </button>
          <button className="google-back-button" type="button" disabled={saving} onClick={() => { setRole(''); setError('') }}>
            Choose Viewer instead
          </button>
        </div>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
    </section>
  )
}
