import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import HostDashboard from './HostDashboard'

const { authApi, notify } = vi.hoisted(() => ({
  authApi: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
  notify: vi.fn(),
}))

vi.mock('../../models/authApi', () => ({
  authApi,
  getApiError: () => 'Request failed',
}))

vi.mock('../../components/useToast', () => ({
  useToast: () => notify,
}))

function localInputValue(date) {
  const local = new Date(date)
  local.setMinutes(local.getMinutes() - local.getTimezoneOffset())
  return local.toISOString().slice(0, 16)
}

describe('host event preview', () => {
  beforeEach(() => {
    authApi.get.mockReset().mockResolvedValue({ data: [] })
    authApi.post.mockReset().mockResolvedValue({ data: { id: 1 } })
    authApi.patch.mockReset().mockResolvedValue({ data: { id: 1 } })
    notify.mockReset()
  })

  it('shows a preview before submitting the event for review', async () => {
    render(
      <MemoryRouter initialEntries={['/dashboard?panel=add']}>
        <HostDashboard user={{ first_name: 'Host', profile: {} }} />
      </MemoryRouter>,
    )

    await waitFor(() => expect(authApi.get).toHaveBeenCalled())
    fireEvent.change(screen.getByLabelText(/event title/i), { target: { value: 'Pune Art Night' } })
    fireEvent.change(screen.getByLabelText(/description/i), { target: { value: 'An evening of local art.' } })
    fireEvent.change(screen.getByLabelText(/category/i), { target: { value: 'Exhibitions' } })
    fireEvent.change(screen.getByLabelText(/starts at/i), {
      target: { value: localInputValue(Date.now() + 2 * 24 * 60 * 60 * 1000) },
    })
    fireEvent.change(screen.getByLabelText(/ends at/i), {
      target: { value: localInputValue(Date.now() + 2 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000) },
    })
    fireEvent.change(screen.getByLabelText(/^venue/i), { target: { value: 'Kala Hall' } })
    fireEvent.change(screen.getByLabelText(/area \/ locality/i), { target: { value: 'Koregaon Park' } })

    fireEvent.click(screen.getByRole('button', { name: 'Preview event' }))

    expect(await screen.findByRole('heading', { name: 'Review your event' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Pune Art Night' })).toBeInTheDocument()
    expect(authApi.post).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Submit for review' }))

    await waitFor(() => expect(authApi.post).toHaveBeenCalledWith(
      expect.stringContaining('/host/events/'),
      expect.any(FormData),
      expect.objectContaining({ headers: { 'Content-Type': 'multipart/form-data' } }),
    ))
  })
})
