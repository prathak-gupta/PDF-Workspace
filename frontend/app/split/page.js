"use client"

import React, { useState, useRef, useMemo } from 'react'
import { ThemeToggle } from '../../components/theme-toggle'

export default function SplitPage() {
  const [file, setFile] = useState(null)
  const [pages, setPages] = useState([])
  const [selectedPages, setSelectedPages] = useState(new Set())
  const [loading, setLoading] = useState(false)
  const [splitting, setSplitting] = useState(false)
  const [message, setMessage] = useState('')
  const [progress, setProgress] = useState(0)
  const [mode, setMode] = useState('select') // 'select', 'single', 'every_n', 'ranges'
  const [everyN, setEveryN] = useState(2)
  const [ranges, setRanges] = useState('')
  const [dragActive, setDragActive] = useState(false)
  const fileInputRef = useRef(null)
  const [showPreview, setShowPreview] = useState(false)

  // Calculate split preview based on mode
  const splitPreview = useMemo(() => {
    if (pages.length === 0) return []
    
    const totalPages = pages.length
    const groups = []
    
    if (mode === 'select') {
      const sorted = Array.from(selectedPages).sort((a, b) => a - b)
      if (sorted.length > 0) {
        groups.push({ name: 'Selected Pages', pages: sorted })
      }
    } else if (mode === 'single') {
      // Each page becomes a separate file
      for (let i = 1; i <= totalPages; i++) {
        groups.push({ name: `File ${i}`, pages: [i] })
      }
    } else if (mode === 'every_n') {
      const n = parseInt(everyN) || 2
      let fileNum = 1
      for (let i = 1; i <= totalPages; i += n) {
        const end = Math.min(i + n - 1, totalPages)
        const pageList = []
        for (let j = i; j <= end; j++) pageList.push(j)
        groups.push({ name: `File ${fileNum}`, pages: pageList })
        fileNum++
      }
    } else if (mode === 'ranges') {
      // Parse ranges like "1-3,5,7-9"
      const parts = ranges.split(',').map(s => s.trim()).filter(s => s)
      let fileNum = 1
      for (const part of parts) {
        if (part.includes('-')) {
          const [start, end] = part.split('-').map(n => parseInt(n.trim()))
          if (!isNaN(start) && !isNaN(end) && start <= end) {
            const pageList = []
            for (let i = start; i <= Math.min(end, totalPages); i++) pageList.push(i)
            if (pageList.length > 0) {
              groups.push({ name: `File ${fileNum}`, pages: pageList })
              fileNum++
            }
          }
        } else {
          const page = parseInt(part)
          if (!isNaN(page) && page >= 1 && page <= totalPages) {
            groups.push({ name: `File ${fileNum}`, pages: [page] })
            fileNum++
          }
        }
      }
    }
    
    return groups
  }, [mode, selectedPages, everyN, ranges, pages])

  const handleDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    const droppedFile = e.dataTransfer?.files?.[0]
    if (droppedFile?.name.toLowerCase().endsWith('.pdf')) {
      setFile(droppedFile)
      loadPdfPreview(droppedFile)
    }
  }

  const handleFileSelect = (e) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      setFile(selectedFile)
      loadPdfPreview(selectedFile)
    }
  }

  const loadPdfPreview = async (pdfFile) => {
    setLoading(true)
    setPages([])
    setSelectedPages(new Set())
    setMessage('')
    
    try {
      // Use backend to get page previews
      const formData = new FormData()
      formData.append('file', pdfFile)
      
      setProgress(20)
      const response = await fetch('http://139.59.8.58/api/get-pdf-pages', {
        method: 'POST',
        body: formData
      })
      
      setProgress(60)
      
      if (!response.ok) {
        throw new Error('Failed to load PDF preview')
      }
      
      const data = await response.json()
      setProgress(90)
      
      const pageImages = data.pages.map((page) => ({
        pageNum: page.pageNumber,
        dataUrl: page.thumbnail,
        width: page.width,
        height: page.height
      }))
      
      setPages(pageImages)
      // By default, select all pages
      setSelectedPages(new Set(pageImages.map(p => p.pageNum)))
      setProgress(100)
    } catch (err) {
      setMessage(`Error loading PDF: ${err.message}`)
    } finally {
      setLoading(false)
      setTimeout(() => setProgress(0), 500)
    }
  }

  const togglePageSelection = (pageNum) => {
    const newSelection = new Set(selectedPages)
    if (newSelection.has(pageNum)) {
      newSelection.delete(pageNum)
    } else {
      newSelection.add(pageNum)
    }
    setSelectedPages(newSelection)
  }

  const selectAll = () => setSelectedPages(new Set(pages.map(p => p.pageNum)))
  const selectNone = () => setSelectedPages(new Set())
  const selectOdd = () => setSelectedPages(new Set(pages.filter(p => p.pageNum % 2 === 1).map(p => p.pageNum)))
  const selectEven = () => setSelectedPages(new Set(pages.filter(p => p.pageNum % 2 === 0).map(p => p.pageNum)))

  const handleSplit = async () => {
    if (!file) {
      setMessage('Please select a PDF file')
      return
    }

    setSplitting(true)
    setMessage('')
    setProgress(10)

    try {
      const formData = new FormData()
      formData.append('file', file)
      
      if (mode === 'select') {
        // Use selected pages as ranges
        const sortedPages = Array.from(selectedPages).sort((a, b) => a - b)
        if (sortedPages.length === 0) {
          setMessage('Please select at least one page')
          setSplitting(false)
          return
        }
        
        // Just extract selected pages
        formData.append('mode', 'ranges')
        formData.append('ranges', sortedPages.join(','))
      } else {
        formData.append('mode', mode)
        if (mode === 'every_n') formData.append('every_n', String(everyN))
        if (mode === 'ranges') formData.append('ranges', ranges)
      }

      setProgress(30)
      const res = await fetch('http://139.59.8.58/api/split', {
        method: 'POST',
        body: formData,
      })

      setProgress(70)

      if (res.ok) {
        const blob = await res.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        const disposition = res.headers.get('content-disposition') || ''
        let filename = 'split_pages.zip'
        const match = disposition.match(/filename=([^;]+)/)
        if (match) filename = match[1].replace(/"/g, '')
        a.download = filename
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
        setProgress(100)
        setMessage('Split completed! Download started.')
      } else {
        const text = await res.text()
        setMessage(`Error: ${text}`)
      }
    } catch (err) {
      setMessage(`Error: ${err.message}`)
    } finally {
      setSplitting(false)
      setTimeout(() => setProgress(0), 1500)
    }
  }

  const clearFile = () => {
    setFile(null)
    setPages([])
    setSelectedPages(new Set())
    setMessage('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-green-50 to-emerald-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 transition-all duration-500">
      {/* Navbar */}
      <header className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg shadow-lg border-b border-gray-200/50 dark:border-gray-700/50 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-4">
            <a href="/" className="flex items-center space-x-2 text-gray-600 dark:text-gray-300 hover:text-green-600 dark:hover:text-green-400 transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              <span className="font-medium">Back</span>
            </a>
            <div className="h-6 w-px bg-gray-300 dark:bg-gray-600"></div>
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-gradient-to-r from-green-600 to-emerald-600 rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                </svg>
              </div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">PDF Workspace - Split PDF</h1>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Split PDF Pages</h2>
          <p className="text-gray-600 dark:text-gray-400">Select pages visually or use split modes to extract pages</p>
        </div>

        {!file ? (
          /* File Upload */
          <div className="max-w-2xl mx-auto">
            <div
              className={`border-2 border-dashed rounded-xl p-12 text-center transition-all cursor-pointer
                ${dragActive 
                  ? 'border-green-500 bg-green-50 dark:bg-green-900/20' 
                  : 'border-gray-300 dark:border-gray-600 hover:border-green-400 bg-white dark:bg-gray-800'
                }`}
              onDragOver={(e) => { e.preventDefault(); setDragActive(true) }}
              onDragEnter={(e) => { e.preventDefault(); setDragActive(true) }}
              onDragLeave={(e) => { e.preventDefault(); setDragActive(false) }}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <svg className="w-16 h-16 mx-auto text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
              <p className="text-lg font-medium text-gray-700 dark:text-gray-300 mb-2">
                Drop your PDF here or click to browse
              </p>
              <p className="text-sm text-gray-500">Upload a PDF to see page thumbnails</p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf"
                onChange={handleFileSelect}
                className="hidden"
              />
            </div>
          </div>
        ) : (
          <div className="grid lg:grid-cols-4 gap-6">
            {/* Left Sidebar - Controls */}
            <div className="lg:col-span-1 space-y-4">
              <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-4 sticky top-24">
                {/* File Info */}
                <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg mb-4">
                  <div className="flex items-center space-x-2 min-w-0">
                    <svg className="w-5 h-5 text-red-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" clipRule="evenodd" />
                    </svg>
                    <span className="text-sm font-medium truncate dark:text-white">{file.name}</span>
                  </div>
                  <button onClick={clearFile} className="text-gray-400 hover:text-red-500 flex-shrink-0">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                {/* Split Mode */}
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Split Mode</label>
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  >
                    <option value="select">Visual Selection</option>
                    <option value="single">Single Pages</option>
                    <option value="every_n">Every N Pages</option>
                    <option value="ranges">Page Ranges</option>
                  </select>
                </div>

                {mode === 'every_n' && (
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Pages per file</label>
                    <input
                      type="number"
                      min="1"
                      value={everyN}
                      onChange={(e) => setEveryN(Number(e.target.value))}
                      className="w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                    />
                  </div>
                )}

                {mode === 'ranges' && (
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Page Ranges</label>
                    <input
                      type="text"
                      placeholder="e.g., 1-3,5,7-9"
                      value={ranges}
                      onChange={(e) => setRanges(e.target.value)}
                      className="w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                    />
                    <p className="text-xs text-gray-500 mt-1">Comma-separated ranges (1-based)</p>
                  </div>
                )}

                {mode === 'select' && (
                  <>
                    {/* Quick Selection */}
                    <div className="mb-4">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Quick Select</label>
                      <div className="grid grid-cols-2 gap-2">
                        <button onClick={selectAll} className="px-2 py-1 text-xs bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 rounded hover:bg-green-200 dark:hover:bg-green-900/50">All</button>
                        <button onClick={selectNone} className="px-2 py-1 text-xs bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded hover:bg-gray-200 dark:hover:bg-gray-600">None</button>
                        <button onClick={selectOdd} className="px-2 py-1 text-xs bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded hover:bg-blue-200 dark:hover:bg-blue-900/50">Odd</button>
                        <button onClick={selectEven} className="px-2 py-1 text-xs bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 rounded hover:bg-purple-200 dark:hover:bg-purple-900/50">Even</button>
                      </div>
                    </div>

                    {/* Selection Stats */}
                    <div className="mb-4 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                      <div className="text-sm text-green-700 dark:text-green-300">
                        <span className="font-bold">{selectedPages.size}</span> of {pages.length} pages selected
                      </div>
                    </div>

                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
                      💡 <strong>Tip:</strong> Click pages to select/deselect them for extraction.
                    </p>
                  </>
                )}

                {/* Split Button */}
                <button
                  onClick={handleSplit}
                  disabled={splitting || !file}
                  className="w-full py-3 px-4 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 disabled:from-gray-400 disabled:to-gray-500 text-white font-semibold rounded-lg transition-all shadow-lg hover:shadow-xl disabled:cursor-not-allowed"
                >
                  {splitting ? 'Splitting...' : 'Split & Download'}
                </button>

                {/* Split Preview Toggle */}
                {splitPreview.length > 0 && (
                  <button
                    onClick={() => setShowPreview(!showPreview)}
                    className="w-full mt-3 py-2 px-4 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 font-medium rounded-lg hover:bg-blue-200 dark:hover:bg-blue-900/50 transition-all flex items-center justify-center gap-2"
                  >
                    <svg className={`w-4 h-4 transition-transform ${showPreview ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                    {showPreview ? 'Hide' : 'Show'} Split Preview
                  </button>
                )}

                {/* Split Preview Panel */}
                {showPreview && splitPreview.length > 0 && (
                  <div className="mt-4 p-4 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-xl border border-blue-200 dark:border-blue-800">
                    <h4 className="font-semibold text-blue-800 dark:text-blue-200 mb-3 flex items-center gap-2">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                      Download Preview
                    </h4>
                    <p className="text-xs text-blue-600 dark:text-blue-400 mb-3">
                      {splitPreview.length} file{splitPreview.length > 1 ? 's' : ''} will be created:
                    </p>
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {splitPreview.map((group, idx) => (
                        <div key={idx} className="flex items-center gap-2 p-2 bg-white/60 dark:bg-gray-800/60 rounded-lg">
                          <div className="w-8 h-8 bg-gradient-to-r from-green-500 to-emerald-500 rounded flex items-center justify-center flex-shrink-0">
                            <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" clipRule="evenodd" />
                            </svg>
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate">
                              {group.name}.pdf
                            </p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                              {group.pages.length > 5 
                                ? `Pages: ${group.pages.slice(0, 3).join(', ')}...${group.pages.slice(-1)} (${group.pages.length} pages)`
                                : `Pages: ${group.pages.join(', ')}`
                              }
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                    {splitPreview.length > 1 && (
                      <p className="mt-3 text-xs text-blue-600 dark:text-blue-400 italic">
                        📦 Files will be downloaded as a ZIP archive
                      </p>
                    )}
                  </div>
                )}

                {/* Progress */}
                {(loading || splitting) && progress > 0 && (
                  <div className="mt-4">
                    <div className="flex justify-between text-sm text-gray-600 dark:text-gray-400 mb-1">
                      <span>{loading ? 'Loading preview...' : 'Processing...'}</span>
                      <span>{progress}%</span>
                    </div>
                    <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                      <div className="bg-green-600 h-2 rounded-full transition-all" style={{ width: `${progress}%` }}></div>
                    </div>
                  </div>
                )}

                {/* Message */}
                {message && (
                  <div className={`mt-4 p-3 rounded-lg text-sm ${message.includes('Error') ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300' : 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300'}`}>
                    {message}
                  </div>
                )}
              </div>
            </div>

            {/* Right Side - Page Thumbnails */}
            <div className="lg:col-span-3">
              {loading ? (
                <div className="flex items-center justify-center h-64">
                  <div className="text-center">
                    <div className="w-12 h-12 border-4 border-green-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-600 dark:text-gray-400">Loading page thumbnails...</p>
                  </div>
                </div>
              ) : (
                <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
                  <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4">
                    {mode === 'select' ? 'Click pages to select for extraction' : 'Page Preview'}
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                    {pages.map((page) => (
                      <div key={page.pageNum} className="relative group">
                        <div
                          onClick={() => mode === 'select' && togglePageSelection(page.pageNum)}
                          className={`cursor-pointer rounded-lg overflow-hidden border-2 transition-all ${
                            selectedPages.has(page.pageNum)
                              ? 'border-green-500 ring-2 ring-green-500/30 shadow-lg'
                              : 'border-gray-200 dark:border-gray-600 hover:border-green-300'
                          }`}
                        >
                          <img
                            src={page.dataUrl}
                            alt={`Page ${page.pageNum}`}
                            className="w-full h-auto"
                          />
                          {/* Checkmark overlay */}
                          {selectedPages.has(page.pageNum) && (
                            <div className="absolute top-2 right-2 w-6 h-6 bg-green-500 rounded-full flex items-center justify-center">
                              <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                              </svg>
                            </div>
                          )}
                        </div>
                        <p className="text-center text-sm text-gray-600 dark:text-gray-400 mt-1">
                          Page {page.pageNum}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">
        <p>PDF Workspace — Fast, secure, and easy to use</p>
      </footer>
    </div>
  )
}
