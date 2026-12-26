import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import LoginPage from './LoginPage'

const { login, notify } = vi.hoisted(() => ({ login: vi.fn(), notify: vi.fn() }))

vi.mock('../controllers/useAuth', () => ({
  useAuth: () => ({ login }),
}))

vi.mock('../components/useToast', () => ({
  useToast: () => notify,
}))

describe('login form', () => {
  beforeEach(() => {
    login.mockReset()
    notify.mockReset()
  })

  it('reports missing email and password without sending an API request', async () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <LoginPage />
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('button', { name: /log in/i }))

    expect(await screen.findByText('Please enter your email.')).toBeInTheDocument()
    expect(screen.getByText('Please enter your password.')).toBeInTheDocument()
    expect(login).not.toHaveBeenCalled()
  })
})
