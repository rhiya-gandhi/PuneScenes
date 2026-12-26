import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import RegisterPage from './RegisterPage'

const { register } = vi.hoisted(() => ({ register: vi.fn() }))

vi.mock('../controllers/useAuth', () => ({
  useAuth: () => ({ register }),
}))

function CurrentPath() {
  const location = useLocation()
  return <output data-testid="current-path">{location.pathname}</output>
}

function renderRegistrationPage() {
  return render(
    <MemoryRouter initialEntries={['/register']}>
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/login" element={<CurrentPath />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('registration form', () => {
  beforeEach(() => register.mockReset())

  it('shows field errors and does not submit incomplete details', async () => {
    renderRegistrationPage()

    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('Please enter your first name.')).toBeInTheDocument()
    expect(screen.getByText('Please enter your last name.')).toBeInTheDocument()
    expect(screen.getByText('Please enter your email address.')).toBeInTheDocument()
    expect(register).not.toHaveBeenCalled()
  })

  it('requires an organization when registering as a host', async () => {
    renderRegistrationPage()
    fireEvent.change(screen.getByLabelText('I am joining as'), { target: { value: 'host' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('Organization name is required for Host accounts.')).toBeInTheDocument()
    expect(register).not.toHaveBeenCalled()
  })

  it('registers valid viewer details and moves to login', async () => {
    register.mockResolvedValueOnce({})
    renderRegistrationPage()
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Asha' } })
    fireEvent.change(screen.getByLabelText('Last name'), { target: { value: 'Kulkarni' } })
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'asha@example.com' } })
    fireEvent.change(screen.getByLabelText('Password', { selector: 'input' }), { target: { value: 'RiverStone2026!' } })
    fireEvent.change(screen.getByLabelText('Confirm password', { selector: 'input' }), { target: { value: 'RiverStone2026!' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    await waitFor(() => expect(register).toHaveBeenCalledWith(expect.objectContaining({
      first_name: 'Asha',
      last_name: 'Kulkarni',
      email: 'asha@example.com',
      role: 'viewer',
    })))
    expect(await screen.findByTestId('current-path')).toHaveTextContent('/login')
  })
})
