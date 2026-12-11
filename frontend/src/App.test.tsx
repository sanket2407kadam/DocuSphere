import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from './lib/api'
import App from './App'

describe('App', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('renders the DocuSphere sign-in page', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/login']}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(
      screen.getByRole('heading', { name: 'Welcome back.' }),
    ).toBeInTheDocument()
    expect(document.title).toBe('Sign in | DocuSphere')
    expect(document.querySelector('meta[name="description"]')).toHaveAttribute(
      'content',
      'Sign in to your secure DocuSphere workspace to find and manage shared documents.',
    )
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow',
    )
  })

  it('opens an employee workspace and supports document uploads', async () => {
    localStorage.setItem('docusphere_access', 'member-access-token')
    localStorage.setItem('docusphere_user', JSON.stringify({
      id: 'employee-id',
      username: 'member',
      email: 'member@example.com',
      first_name: 'Taylor',
      last_name: 'Reed',
      role: 'employee',
      is_superuser: false,
      organization: 'organization-id',
      organization_name: 'Orchid Operations',
      department_name: null,
    }))
    const getDocuments = vi.spyOn(api, 'get').mockImplementation(async (url) => {
      if (url === '/analytics/workspace/') {
        return {
          data: {
            organization: 'Orchid Operations',
            users: 1,
            departments: 0,
            documents: 3,
            storage_used_bytes: 2048,
            storage_quota_bytes: 4096,
          },
        } as never
      }
      return { data: { count: 0, results: [] } } as never
    })
    const uploadDocument = vi.spyOn(api, 'post').mockResolvedValue({ data: {} } as never)
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/']}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(await screen.findByRole('heading', { name: 'Welcome, Taylor' })).toBeInTheDocument()
    expect(await screen.findByText('Workspace documents')).toBeInTheDocument()
    expect(await screen.findByText('3')).toBeInTheDocument()
    expect(screen.getByText('50% used')).toBeInTheDocument()
    expect(screen.getByText('2.0 KB of 4.0 KB used')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Open document vault/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: 'Documents' }))
    expect(await screen.findByRole('heading', { name: 'Document vault' })).toBeInTheDocument()
    expect(await screen.findByText('Your document vault is empty')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Upload document' }))
    expect(await screen.findByRole('heading', { name: 'Add a document' })).toBeInTheDocument()
    const file = new File(['report'], 'report.pdf', { type: 'application/pdf' })
    fireEvent.change(screen.getByLabelText('Choose file'), { target: { files: [file] } })
    const uploadForm = screen.getByRole('button', { name: 'Upload to vault' }).closest('form')
    if (!uploadForm) throw new Error('Document upload form was not rendered.')
    fireEvent.submit(uploadForm)

    await waitFor(() => {
      expect(uploadDocument).toHaveBeenCalledWith(
        '/documents/',
        expect.any(FormData),
        expect.objectContaining({ headers: { 'Content-Type': 'multipart/form-data' } }),
      )
    })
    getDocuments.mockRestore()
    uploadDocument.mockRestore()
  })

  it('opens the user workspace for organization admins instead of exposing admin tools', async () => {
    localStorage.setItem('docusphere_access', 'admin-access-token')
    localStorage.setItem('docusphere_user', JSON.stringify({
      id: 'admin-id',
      username: 'orchid-admin',
      email: 'admin@example.com',
      first_name: 'Morgan',
      last_name: 'Reed',
      role: 'organization_admin',
      is_superuser: false,
      organization: 'organization-id',
      organization_name: 'Orchid Operations',
      department_name: null,
    }))
    vi.spyOn(api, 'get').mockResolvedValue({
      data: {
        organization: 'Orchid Operations',
        departments: 2,
        users: 5,
        custom_roles: 1,
        storage_quota_bytes: 1024 ** 3,
      },
    } as never)
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/']}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(await screen.findByRole('heading', { name: 'Welcome, Morgan' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Documents' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'People' })).not.toBeInTheDocument()
  })

  it('lets users edit metadata for documents they uploaded', async () => {
    localStorage.setItem('docusphere_access', 'member-access-token')
    localStorage.setItem('docusphere_user', JSON.stringify({
      id: 'employee-id',
      username: 'member',
      email: 'member@example.com',
      first_name: 'Taylor',
      last_name: 'Reed',
      role: 'employee',
      is_superuser: false,
      organization: 'organization-id',
      organization_name: 'DocuSphere Workspace',
      department_name: null,
    }))
    const document = {
      id: 'document-id',
      title: 'Quarterly report',
      description: 'First version',
      original_filename: 'quarterly-report.pdf',
      file_size: 12,
      file_extension: 'pdf',
      uploaded_by: 'employee-id',
      uploaded_by_name: 'Taylor Reed',
      created_at: '2026-01-01T00:00:00Z',
    }
    vi.spyOn(api, 'get').mockResolvedValue({
      data: { count: 1, results: [document] },
    } as never)
    const updateDocument = vi.spyOn(api, 'patch').mockResolvedValue({
      data: { ...document, title: 'Reviewed report' },
    } as never)
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/workspace/documents']}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Edit Quarterly report' }))
    fireEvent.change(screen.getByLabelText('Document title'), {
      target: { value: 'Reviewed report' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save details' }))

    await waitFor(() => {
      expect(updateDocument).toHaveBeenCalledWith('/documents/document-id/', {
        title: 'Reviewed report',
        description: 'First version',
      })
    })
  })

  it('opens the admin dashboard only for the platform administrator', async () => {
    localStorage.setItem('docusphere_access', 'admin-access-token')
    localStorage.setItem('docusphere_user', JSON.stringify({
      id: 'admin-id',
      username: 'platform-admin',
      email: 'admin@example.com',
      first_name: 'Platform',
      last_name: 'Admin',
      role: 'super_admin',
      is_superuser: true,
      organization: 'organization-id',
      organization_name: 'DocuSphere Workspace',
      department_name: null,
    }))
    vi.spyOn(api, 'get').mockResolvedValue({
      data: {
        users: 5,
        active_users: 4,
        documents: 12,
        storage_used_bytes: 1024 ** 2,
        new_users_7d: 2,
        uploads_7d: 3,
        sign_ins_7d: 14,
        activity: [
          { date: '2026-01-01', new_users: 0, uploads: 1, sign_ins: 2 },
          { date: '2026-01-02', new_users: 1, uploads: 0, sign_ins: 3 },
          { date: '2026-01-03', new_users: 0, uploads: 2, sign_ins: 1 },
          { date: '2026-01-04', new_users: 1, uploads: 0, sign_ins: 2 },
          { date: '2026-01-05', new_users: 0, uploads: 0, sign_ins: 2 },
          { date: '2026-01-06', new_users: 0, uploads: 0, sign_ins: 1 },
          { date: '2026-01-07', new_users: 0, uploads: 0, sign_ins: 3 },
        ],
      },
    } as never)
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/']}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(await screen.findByRole('heading', { name: 'Platform dashboard' })).toBeInTheDocument()
    expect(screen.getByText('Workspace documents')).toBeInTheDocument()
    expect(await screen.findByText('12')).toBeInTheDocument()
    expect(await screen.findByText('1.0 MB')).toBeInTheDocument()
    expect(screen.getByText('Last 7 days')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument()
  })
})
