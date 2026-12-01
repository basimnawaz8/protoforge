import { useState, useMemo, useEffect } from 'react'
import { X, Copy, Download, Check, FileCode, Code, Layers } from '@/lib/ui-icons'
import { toast } from 'sonner'
import { useConfigStore } from '@/store/configStore'
import { exportToHTML, downloadHTML } from '@/lib/export-html'
import { exportToReactTSX } from '@/lib/export-react'

interface ExportModalProps {
  isOpen: boolean
  onClose: () => void
}

type ExportTab = 'react' | 'html' | 'json'

export function ExportModal({ isOpen, onClose }: ExportModalProps) {
  const [activeTab, setActiveTab] = useState<ExportTab>('react')
  const [copied, setCopied] = useState(false)
  const [htmlCode, setHtmlCode] = useState('')
  const config = useConfigStore((s) => s.config)

  const reactCode = useMemo(() => exportToReactTSX(config), [config])
  const jsonCode = useMemo(() => JSON.stringify(config, null, 2), [config])

  useEffect(() => {
    if (isOpen) {
      exportToHTML(config).then(setHtmlCode)
    }
  }, [config, isOpen])

  if (!isOpen) return null

  const currentCode = activeTab === 'react' ? reactCode : activeTab === 'html' ? htmlCode : jsonCode

  function handleCopy() {
    navigator.clipboard.writeText(currentCode)
    setCopied(true)
    toast.success('Code copied to clipboard')
    setTimeout(() => setCopied(false), 2000)
  }

  function handleDownload() {
    const siteName = (config.name || 'protoforge-prototype').toLowerCase().replace(/\s+/g, '-')
    if (activeTab === 'html') {
      downloadHTML(htmlCode, `${siteName}.html`)
      toast.success('Downloaded standalone HTML bundle')
    } else if (activeTab === 'react') {
      const blob = new Blob([reactCode], { type: 'text/typescript' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${siteName}.tsx`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Downloaded React TSX component')
    } else {
      const blob = new Blob([jsonCode], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${siteName}.json`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Downloaded JSON layout schema')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-3xl bg-bg-1 border border-border-default rounded-2xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-border-default flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-text-0 flex items-center gap-2">
              <Download size={16} className="text-indigo-400" /> Export Prototype
            </h2>
            <p className="text-xs text-text-2 mt-0.5">
              Export your prototype in your preferred format. All exports contain ready-to-run code.
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-text-3 hover:text-text-0 hover:bg-bg-3 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Tab switcher */}
        <div className="px-6 pt-3 flex gap-2 border-b border-border-default bg-bg-2/30">
          <button
            onClick={() => setActiveTab('react')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-t-lg transition-all flex items-center gap-1.5 border-b-2 ${
              activeTab === 'react'
                ? 'text-indigo-400 border-indigo-500 bg-bg-1'
                : 'text-text-2 border-transparent hover:text-text-0'
            }`}
          >
            <FileCode size={13} /> React / Tailwind TSX
          </button>
          <button
            onClick={() => setActiveTab('html')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-t-lg transition-all flex items-center gap-1.5 border-b-2 ${
              activeTab === 'html'
                ? 'text-indigo-400 border-indigo-500 bg-bg-1'
                : 'text-text-2 border-transparent hover:text-text-0'
            }`}
          >
            <Layers size={13} /> Standalone HTML
          </button>
          <button
            onClick={() => setActiveTab('json')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-t-lg transition-all flex items-center gap-1.5 border-b-2 ${
              activeTab === 'json'
                ? 'text-indigo-400 border-indigo-500 bg-bg-1'
                : 'text-text-2 border-transparent hover:text-text-0'
            }`}
          >
            <Code size={13} /> JSON Layout Schema
          </button>
        </div>

        {/* Code Preview */}
        <div className="flex-1 overflow-y-auto p-4 bg-bg-0 font-mono text-[12px] leading-relaxed text-text-1 selection:bg-indigo-500 selection:text-white">
          <pre className="whitespace-pre-wrap">{currentCode}</pre>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-3.5 border-t border-border-default bg-bg-2/50 flex items-center justify-between">
          <span className="text-[11px] text-text-3">
            Format: {activeTab === 'react' ? 'TypeScript React (.tsx)' : activeTab === 'html' ? 'HTML5 Bundle (.html)' : 'JSON Layout Schema (.json)'}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="px-3.5 py-2 rounded-lg border border-border-default bg-bg-2 hover:bg-bg-3 text-text-1 hover:text-text-0 text-xs font-medium transition-all flex items-center gap-1.5"
            >
              {copied ? <Check size={13} className="text-indigo-400" /> : <Copy size={13} />}
              <span>{copied ? 'Copied!' : 'Copy Code'}</span>
            </button>
            <button
              onClick={handleDownload}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-all shadow-sm flex items-center gap-1.5"
            >
              <Download size={13} />
              <span>Download File</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
