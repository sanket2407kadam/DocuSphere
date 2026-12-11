import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../../lib/api'
import { AuthProvider } from './AuthContext'
import { LoginPage } from './LoginPage'
import { RegisterPage } from './RegisterPage'

describe('authentication forms', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('validates required login credentials before calling the API', async () => {
    const request = vi.spyOn(api, 'post')
    render(
      <MemoryRouter>
        <AuthProvider><LoginPage /></AuthProvider>
      </MemoryRouter>,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('Enter your username.')).toBeInTheDocument()
    expect(screen.getByText('Enter your password.')).toBeInTheDocument()
    expect(request).not.toHaveBeenCalled()
    request.mockRestore()
  })

  it('validates registration before sending a user account request', async () => {
    const request = vi.spyOn(api, 'post')
    render(
      <MemoryRouter>
        <AuthProvider><RegisterPage /></AuthProvider>
      </MemoryRouter>,
    )
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('First name'), 'Jamie')
    await user.type(screen.getByLabelText('Last name'), 'Taylor')
    await user.type(screen.getByLabelText('Username'), 'jamie-taylor')
    await user.type(screen.getByLabelText('Email'), 'jamie@example.com')
    await user.type(screen.getByLabelText('Password'), 'Workspace-Signup-Secure-2026')
    await user.type(screen.getByLabelText('Confirm password'), 'Different-Secure-2026')
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument()
    expect(request).not.toHaveBeenCalled()
    request.mockRestore()
  })

})
