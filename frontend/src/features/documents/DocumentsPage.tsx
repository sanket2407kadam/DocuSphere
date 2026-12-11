import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, Eye, FileText, FolderOpen, Pencil, Search, Trash2, Upload, X } from 'lucide-react'
import { api } from '../../lib/api'
import { useAuth } from '../auth/AuthContext'
import './DocumentsPage.css'

type DocumentItem = {
  id: string
  title: string
  description: string
  original_filename: string
  file_size: number
  file_extension: string
  uploaded_by: string
  uploaded_by_name: string
  created_at: string
}

type DocumentPage = { count: number; results: DocumentItem[] }

export function DocumentsPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [showUpload, setShowUpload] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [editingDocument, setEditingDocument] = useState<DocumentItem | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [previewDocument, setPreviewDocument] = useState<DocumentItem | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const defaultPermissions = user?.role === 'viewer'
    ? ['documents.view', 'documents.download']
    : ['documents.view', 'documents.upload', 'documents.edit', 'documents.download', 'documents.delete']
  const documentPermissions = user?.document_permissions ?? defaultPermissions
  const canUpload = documentPermissions.includes('documents.upload')
  const canEdit = documentPermissions.includes('documents.edit')
  const canDownload = documentPermissions.includes('documents.download')
  const canDelete = documentPermissions.includes('documents.delete')
  const canDeleteOthers = user?.role === 'super_admin' || user?.is_superuser

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  const documents = useQuery({
    queryKey: ['documents', search],
    queryFn: async () => (await api.get<DocumentPage>('/documents/', {
      params: search.trim() ? { search: search.trim() } : undefined,
    })).data,
  })

  const upload = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error('Choose a file to upload.')
      const body = new FormData()
      body.append('title', title.trim() || file.name)
      body.append('description', description.trim())
      body.append('file', file)
      return api.post('/documents/', body, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['documents'] })
      setTitle('')
      setDescription('')
      setFile(null)
      setShowUpload(false)
    },
  })

  const download = useMutation({
    mutationFn: async (document: DocumentItem) => {
      const response = await api.get<Blob>(`/documents/${document.id}/download/`, {
        responseType: 'blob',
      })
      return { blob: response.data, filename: document.original_filename }
    },
    onSuccess: ({ blob, filename }) => {
      const url = URL.createObjectURL(blob)
      const anchor = window.document.createElement('a')
      anchor.href = url
      anchor.download = filename
      window.document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    },
  })

  const preview = useMutation({
    mutationFn: async (document: DocumentItem) => {
      const response = await api.get<Blob>(`/documents/${document.id}/preview/`, {
        responseType: 'blob',
      })
      return { blob: response.data, document }
    },
    onSuccess: ({ blob, document }) => {
      setPreviewUrl(URL.createObjectURL(blob))
      setPreviewDocument(document)
    },
  })

  const updateDocument = useMutation({
    mutationFn: async () => {
      if (!editingDocument) throw new Error('Choose a document to edit.')
      return api.patch(`/documents/${editingDocument.id}/`, {
        title: editTitle.trim(),
        description: editDescription.trim(),
      })
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['documents'] })
      setEditingDocument(null)
    },
  })

  const remove = useMutation({
    mutationFn: async (id: string) => api.delete(`/documents/${id}/`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['documents'] })
    },
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    upload.mutate()
  }

  function requestDelete(document: DocumentItem) {
    if (window.confirm(`Delete "${document.title}" from the workspace?`)) {
      remove.mutate(document.id)
    }
  }

  function editDocument(document: DocumentItem) {
    setEditingDocument(document)
    setEditTitle(document.title)
    setEditDescription(document.description)
    updateDocument.reset()
  }

  function closePreview() {
    setPreviewUrl(null)
    setPreviewDocument(null)
  }

  return (
    <div className="documents-page">
      <header className="documents-heading">
        <div>
          <p className="page-eyebrow">SHARED WORKSPACE</p>
          <h1>Document vault</h1>
          <p>Store and find documents shared with your organization.</p>
        </div>
        {canUpload && <button className="documents-upload-button" onClick={() => setShowUpload((visible) => !visible)}>
          {showUpload ? <X size={17} /> : <Upload size={17} />}
          {showUpload ? 'Close upload' : 'Upload document'}
        </button>}
      </header>

      {showUpload && (
        <form className="documents-upload-form" onSubmit={submit}>
          <div className="documents-form-heading">
            <div><h2>Add a document</h2><p>Files are visible only to members of this organization. Maximum size: 25 MB.</p></div>
          </div>
          <div className="documents-form-fields">
            <label>Document title<input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} placeholder={file?.name ?? 'e.g. Team handbook'} /></label>
            <label>Description <span>(optional)</span><textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={3} maxLength={2000} placeholder="Add context for your team" /></label>
            <label className="documents-file-field">Choose file<input type="file" aria-label="Choose file" accept=".csv,.doc,.docx,.jpeg,.jpg,.pdf,.png,.ppt,.pptx,.txt,.xls,.xlsx" required onChange={(event) => setFile(event.target.files?.[0] ?? null)} /><small>{file ? `${file.name} · ${formatBytes(file.size)}` : 'PDF, Office, CSV, text or image files'}</small></label>
          </div>
          {upload.isError && <p className="documents-error" role="alert">{getErrorMessage(upload.error)}</p>}
          <div className="documents-form-actions"><button type="button" className="documents-cancel-button" onClick={() => { setShowUpload(false); upload.reset() }}>Cancel</button><button type="submit" className="documents-upload-button" disabled={upload.isPending || !file}>{upload.isPending ? 'Uploading…' : 'Upload to vault'}</button></div>
        </form>
      )}

      {editingDocument && (
        <form className="documents-upload-form" onSubmit={(event) => {
          event.preventDefault()
          updateDocument.mutate()
        }}>
          <div className="documents-form-heading">
            <div><h2>Edit document details</h2><p>Update the title or description for “{editingDocument.title}”.</p></div>
            <button type="button" className="document-icon-button" aria-label="Close edit form" onClick={() => setEditingDocument(null)}><X size={17} /></button>
          </div>
          <div className="documents-form-fields">
            <label>Document title<input value={editTitle} onChange={(event) => setEditTitle(event.target.value)} maxLength={200} required /></label>
            <label>Description<textarea value={editDescription} onChange={(event) => setEditDescription(event.target.value)} rows={3} maxLength={2000} /></label>
          </div>
          {updateDocument.isError && <p className="documents-error" role="alert">{getErrorMessage(updateDocument.error)}</p>}
          <div className="documents-form-actions">
            <button type="button" className="documents-cancel-button" onClick={() => setEditingDocument(null)}>Cancel</button>
            <button type="submit" className="documents-upload-button" disabled={updateDocument.isPending || !editTitle.trim()}>{updateDocument.isPending ? 'Saving…' : 'Save details'}</button>
          </div>
        </form>
      )}

      <section className="documents-library">
        <div className="documents-toolbar">
          <div><h2>Workspace documents <span>{documents.data?.count ?? 0}</span></h2><p>Documents uploaded by you and your teammates.</p></div>
          <label className="documents-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search documents" aria-label="Search documents" /></label>
        </div>
        {(documents.isError || download.isError || preview.isError || remove.isError) && (
          <p className="documents-error" role="alert">
            {documents.isError ? 'Documents could not be loaded.' : getErrorMessage(download.error ?? preview.error ?? remove.error)}
            {documents.isError && <button onClick={() => void documents.refetch()}>Retry</button>}
          </p>
        )}
        {documents.isLoading ? <div className="documents-empty">Loading your documents…</div> : documents.data?.results.length ? (
          <div className="documents-list">
            {documents.data.results.map((document) => (
              <article className="document-row" key={document.id}>
                <span className="document-file-icon"><FileText size={20} /></span>
                <div className="document-details">
                  <strong>{document.title}</strong>
                  <small>{document.original_filename} · {formatBytes(document.file_size)}</small>
                  {document.description && <p>{document.description}</p>}
                </div>
                <div className="document-meta"><span>{document.uploaded_by_name}</span><small>{new Date(document.created_at).toLocaleDateString()}</small></div>
                <div className="document-actions">
                  {['pdf', 'jpeg', 'jpg', 'png'].includes(document.file_extension) && <button className="document-icon-button" aria-label={`Preview ${document.title}`} disabled={preview.isPending} onClick={() => preview.mutate(document)}><Eye size={17} /></button>}
                  {canEdit && document.uploaded_by === user?.id && <button className="document-icon-button" aria-label={`Edit ${document.title}`} onClick={() => editDocument(document)}><Pencil size={16} /></button>}
                  {canDownload && <button className="document-icon-button" aria-label={`Download ${document.title}`} disabled={download.isPending} onClick={() => download.mutate(document)}><Download size={17} /></button>}
                  {(canDeleteOthers || (canDelete && document.uploaded_by === user?.id)) && <button className="document-icon-button document-delete-button" aria-label={`Delete ${document.title}`} disabled={remove.isPending} onClick={() => requestDelete(document)}><Trash2 size={17} /></button>}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="documents-empty">
            <span><FolderOpen size={22} /></span>
            <strong>{search ? 'No matching documents' : 'Your document vault is empty'}</strong>
            <small>{search ? 'Try another search term.' : 'Upload a document to share it with your organization.'}</small>
            {!search && canUpload && <button className="documents-empty-action" onClick={() => setShowUpload(true)}><Upload size={15} />Upload your first document</button>}
          </div>
        )}
      </section>

      {previewUrl && previewDocument && (
        <div className="document-preview-backdrop">
          <section className="document-preview-panel" role="dialog" aria-modal="true" aria-labelledby="document-preview-title">
            <header><h2 id="document-preview-title">{previewDocument.title}</h2><button className="document-icon-button" aria-label="Close preview" onClick={closePreview}><X size={17} /></button></header>
            <div className="document-preview-content">
              {previewDocument.file_extension === 'pdf'
                ? <iframe title={`Preview ${previewDocument.title}`} src={previewUrl} />
                : <img src={previewUrl} alt={previewDocument.title} />}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`
}

function getErrorMessage(error: unknown) {
  if (typeof error === 'object' && error && 'response' in error) {
    const data = (error as { response?: { data?: unknown } }).response?.data
    if (typeof data === 'object' && data) {
      const errors = Object.values(data).flatMap((value) => Array.isArray(value) ? value : [value]).filter((value): value is string => typeof value === 'string')
      if (errors.length) return errors.join(' ')
    }
  }
  if (error instanceof Error && error.message) return error.message
  return 'The request could not be completed. Please try again.'
}
