"use client"

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { ThemeToggle } from '../../components/theme-toggle'

export default function CropPDFPage() {
  const [file, setFile] = useState(null)
  const [pages, setPages] = useState([])
  const [loading, setLoading] = useState(false)
  const [loadingPages, setLoadingPages] = useState(false)
  const [error, setError] = useState('')
  const [dragActive, setDragActive] = useState(false)
  const fileInputRef = useRef(null)
  
  const [cropValues, setCropValues] = useState({ left: 0, top: 0, right: 0, bottom: 0 })
  const [applyTo, setApplyTo] = useState('all')
  const [selectedPages, setSelectedPages] = useState(new Set())
  const [selectedPreviewPage, setSelectedPreviewPage] = useState(0)
  
  // Drag crop state
  const [isDragging, setIsDragging] = useState(false)
  const [dragType, setDragType] = useState(null)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const previewContainerRef = useRef(null)

  const handleDragOver = (e) => { e.preventDefault(); e.stopPropagation(); setDragActive(true) }
  const handleDragEnter = (e) => { e.preventDefault(); e.stopPropagation(); setDragActive(true) }
  const handleDragLeave = (e) => { e.preventDefault(); e.stopPropagation(); setDragActive(false) }
  
  const handleDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    const droppedFile = e.dataTransfer?.files?.[0]
    if (droppedFile && droppedFile.name.toLowerCase().endsWith('.pdf')) {
      handleFileSelect(droppedFile)
    }
  }

  const handleFileSelect = async (selectedFile) => {
    setFile(selectedFile)
    setError('')
    setLoadingPages(true)
    
    try {
      const formData = new FormData()
      formData.append('file', selectedFile)
      
      const response = await fetch('http://139.59.8.58/api/get-pdf-pages', {
        method: 'POST',
        body: formData
      })
      
      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.detail || 'Failed to load PDF pages')
      }
      
      const data = await response.json()
      setPages(data.pages)
      setSelectedPreviewPage(0)
    } catch (err) {
      setError(err.message)
      setFile(null)
      setPages([])
    } finally {
      setLoadingPages(false)
    }
  }

  const togglePageSelection = (pageNum) => {
    const newSelected = new Set(selectedPages)
    if (newSelected.has(pageNum)) {
      newSelected.delete(pageNum)
    } else {
      newSelected.add(pageNum)
    }
    setSelectedPages(newSelected)
  }

  const handleCrop = async () => {
    setLoading(true)
    setError('')
    
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('left', cropValues.left)
      formData.append('top', cropValues.top)
      formData.append('right', cropValues.right)
      formData.append('bottom', cropValues.bottom)
      formData.append('pages', applyTo === 'all' ? 'all' : Array.from(selectedPages).join(','))
      
      const response = await fetch('http://139.59.8.58/api/crop-pdf', {
        method: 'POST',
        body: formData
      })
      
      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.detail || 'Failed to crop PDF')
      }
      
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `cropped_${file.name}`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const reset = () => {
    setFile(null)
    setPages([])
    setSelectedPages(new Set())
    setError('')
    setCropValues({ left: 0, top: 0, right: 0, bottom: 0 })
  }

  const handleCropDragStart = (e, type) => {
    e.preventDefault()
    setIsDragging(true)
    setDragType(type)
    setDragStart({ x: e.clientX, y: e.clientY })
  }

  const handleCropDragMove = useCallback((e) => {
    if (!isDragging || !dragType || !previewContainerRef.current) return

    const container = previewContainerRef.current
    const rect = container.getBoundingClientRect()
    const scaleX = (pages[selectedPreviewPage]?.width || 612) / rect.width
    const scaleY = (pages[selectedPreviewPage]?.height || 792) / rect.height

    const deltaX = (e.clientX - dragStart.x) * scaleX
    const deltaY = (e.clientY - dragStart.y) * scaleY

    setCropValues(prev => {
      const newValues = { ...prev }
      const maxWidth = pages[selectedPreviewPage]?.width || 612
      const maxHeight = pages[selectedPreviewPage]?.height || 792

      if (dragType.includes('left')) {
        newValues.left = Math.max(0, Math.min(maxWidth - prev.right - 50, prev.left + deltaX))
      }
      if (dragType.includes('right')) {
        newValues.right = Math.max(0, Math.min(maxWidth - prev.left - 50, prev.right - deltaX))
      }
      if (dragType.includes('top')) {
        newValues.top = Math.max(0, Math.min(maxHeight - prev.bottom - 50, prev.top + deltaY))
      }
      if (dragType.includes('bottom')) {
        newValues.bottom = Math.max(0, Math.min(maxHeight - prev.top - 50, prev.bottom - deltaY))
      }

      return newValues
    })

    setDragStart({ x: e.clientX, y: e.clientY })
  }, [isDragging, dragType, dragStart, pages, selectedPreviewPage])

  const handleCropDragEnd = useCallback(() => {
    setIsDragging(false)
    setDragType(null)
  }, [])

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleCropDragMove)
      window.addEventListener('mouseup', handleCropDragEnd)
      return () => {
        window.removeEventListener('mousemove', handleCropDragMove)
        window.removeEventListener('mouseup', handleCropDragEnd)
      }
    }
  }, [isDragging, handleCropDragMove, handleCropDragEnd])

  const getCropOverlayStyle = () => {
    const pageWidth = pages[selectedPreviewPage]?.width || 612
    const pageHeight = pages[selectedPreviewPage]?.height || 792
    
    return {
      left: `${(cropValues.left / pageWidth) * 100}%`,
      top: `${(cropValues.top / pageHeight) * 100}%`,
      right: `${(cropValues.right / pageWidth) * 100}%`,
      bottom: `${(cropValues.bottom / pageHeight) * 100}%`,
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-yellow-50 to-amber-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      <header className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg shadow-lg border-b border-gray-200/50 dark:border-gray-700/50 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-4">
            <a href="/" className="flex items-center space-x-2 text-gray-600 dark:text-gray-300 hover:text-amber-600">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              <span className="font-medium">Back</span>
            </a>
            <div className="h-6 w-px bg-gray-300 dark:bg-gray-600"></div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">PDF Workspace - Crop PDF</h1>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <p className="text-gray-600 dark:text-gray-400 text-lg">Drag the crop handles or enter values to crop your PDF</p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-100 dark:bg-red-900/30 border border-red-300 dark:border-red-700 rounded-lg text-red-700 dark:text-red-300 text-center">
            {error}
          </div>
        )}

        {!file ? (
          <div
            className={`border-2 border-dashed ${dragActive ? 'border-amber-400 bg-amber-50/50' : 'border-gray-300 dark:border-gray-600'} rounded-xl p-12 text-center cursor-pointer hover:border-amber-400 bg-white dark:bg-gray-800`}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragEnter={handleDragEnter}
            onDragLeave={handleDragLeave}
            onClick={() => fileInputRef.current?.click()}
          >
            <input type="file" accept=".pdf" ref={fileInputRef} onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])} className="hidden" />
            <div className="w-16 h-16 mx-auto mb-4 bg-amber-100 dark:bg-amber-900/50 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
            </div>
            <p className="text-lg font-medium text-gray-700 dark:text-gray-300">Drop your PDF here or click to upload</p>
          </div>
        ) : loadingPages ? (
          <div className="text-center py-12">
            <div className="w-12 h-12 border-4 border-amber-200 border-t-amber-600 rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-gray-600 dark:text-gray-400">Loading PDF pages...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* Crop Settings */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6">
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-200 dark:border-gray-700">
                <h3 className="font-semibold text-gray-900 dark:text-white">Crop Settings</h3>
                <button onClick={reset} className="text-sm text-amber-600 hover:underline">Change File</button>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Left (px)</label>
                    <input type="number" min="0" value={Math.round(cropValues.left)} onChange={(e) => setCropValues({ ...cropValues, left: parseInt(e.target.value) || 0 })} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-white" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Right (px)</label>
                    <input type="number" min="0" value={Math.round(cropValues.right)} onChange={(e) => setCropValues({ ...cropValues, right: parseInt(e.target.value) || 0 })} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-white" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Top (px)</label>
                    <input type="number" min="0" value={Math.round(cropValues.top)} onChange={(e) => setCropValues({ ...cropValues, top: parseInt(e.target.value) || 0 })} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-white" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Bottom (px)</label>
                    <input type="number" min="0" value={Math.round(cropValues.bottom)} onChange={(e) => setCropValues({ ...cropValues, bottom: parseInt(e.target.value) || 0 })} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-white" />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Apply To</label>
                  <select value={applyTo} onChange={(e) => setApplyTo(e.target.value)} className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-white">
                    <option value="all">All Pages</option>
                    <option value="selected">Selected Pages</option>
                  </select>
                </div>

                <button onClick={() => setCropValues({ left: 0, top: 0, right: 0, bottom: 0 })} className="w-full py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700">
                  Reset Crop
                </button>

                <button onClick={handleCrop} disabled={loading || (applyTo === 'selected' && selectedPages.size === 0)} className={`w-full py-3 rounded-xl font-semibold text-white ${loading || (applyTo === 'selected' && selectedPages.size === 0) ? 'bg-gray-400 cursor-not-allowed' : 'bg-gradient-to-r from-yellow-500 to-amber-600 hover:from-yellow-600 hover:to-amber-700 shadow-lg'}`}>
                  {loading ? 'Processing...' : 'Crop & Download'}
                </button>
              </div>
            </div>

            {/* Visual Crop Preview */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6 lg:col-span-2">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-4">Visual Crop Editor - Drag handles to adjust</h3>
              
              <div ref={previewContainerRef} className="relative mx-auto bg-gray-100 dark:bg-gray-900 rounded-lg overflow-hidden" style={{ maxWidth: '500px', aspectRatio: '8.5/11' }}>
                {pages[selectedPreviewPage] && (
                  <>
                    <img src={pages[selectedPreviewPage].thumbnail} alt={`Page ${selectedPreviewPage + 1}`} className="w-full h-full object-contain" draggable={false} />
                    
                    {/* Crop overlay - darkened areas */}
                    <div className="absolute bg-black/40 pointer-events-none" style={{ top: 0, left: 0, right: 0, height: getCropOverlayStyle().top }} />
                    <div className="absolute bg-black/40 pointer-events-none" style={{ bottom: 0, left: 0, right: 0, height: getCropOverlayStyle().bottom }} />
                    <div className="absolute bg-black/40 pointer-events-none" style={{ top: getCropOverlayStyle().top, left: 0, width: getCropOverlayStyle().left, bottom: getCropOverlayStyle().bottom }} />
                    <div className="absolute bg-black/40 pointer-events-none" style={{ top: getCropOverlayStyle().top, right: 0, width: getCropOverlayStyle().right, bottom: getCropOverlayStyle().bottom }} />
                    
                    {/* Crop border */}
                    <div className="absolute border-2 border-amber-500 border-dashed pointer-events-none" style={{ top: getCropOverlayStyle().top, left: getCropOverlayStyle().left, right: getCropOverlayStyle().right, bottom: getCropOverlayStyle().bottom }} />
                    
                    {/* Drag handles */}
                    <div className="absolute w-3 h-12 bg-amber-500 rounded cursor-ew-resize hover:bg-amber-600 transform -translate-y-1/2" style={{ left: getCropOverlayStyle().left, top: '50%', marginLeft: '-6px' }} onMouseDown={(e) => handleCropDragStart(e, 'left')} />
                    <div className="absolute w-3 h-12 bg-amber-500 rounded cursor-ew-resize hover:bg-amber-600 transform -translate-y-1/2" style={{ right: getCropOverlayStyle().right, top: '50%', marginRight: '-6px' }} onMouseDown={(e) => handleCropDragStart(e, 'right')} />
                    <div className="absolute w-12 h-3 bg-amber-500 rounded cursor-ns-resize hover:bg-amber-600 transform -translate-x-1/2" style={{ top: getCropOverlayStyle().top, left: '50%', marginTop: '-6px' }} onMouseDown={(e) => handleCropDragStart(e, 'top')} />
                    <div className="absolute w-12 h-3 bg-amber-500 rounded cursor-ns-resize hover:bg-amber-600 transform -translate-x-1/2" style={{ bottom: getCropOverlayStyle().bottom, left: '50%', marginBottom: '-6px' }} onMouseDown={(e) => handleCropDragStart(e, 'bottom')} />
                    
                    {/* Corner handles */}
                    <div className="absolute w-4 h-4 bg-amber-500 rounded cursor-nwse-resize hover:bg-amber-600" style={{ top: getCropOverlayStyle().top, left: getCropOverlayStyle().left, marginTop: '-8px', marginLeft: '-8px' }} onMouseDown={(e) => handleCropDragStart(e, 'topleft')} />
                    <div className="absolute w-4 h-4 bg-amber-500 rounded cursor-nesw-resize hover:bg-amber-600" style={{ top: getCropOverlayStyle().top, right: getCropOverlayStyle().right, marginTop: '-8px', marginRight: '-8px' }} onMouseDown={(e) => handleCropDragStart(e, 'topright')} />
                    <div className="absolute w-4 h-4 bg-amber-500 rounded cursor-nesw-resize hover:bg-amber-600" style={{ bottom: getCropOverlayStyle().bottom, left: getCropOverlayStyle().left, marginBottom: '-8px', marginLeft: '-8px' }} onMouseDown={(e) => handleCropDragStart(e, 'bottomleft')} />
                    <div className="absolute w-4 h-4 bg-amber-500 rounded cursor-nwse-resize hover:bg-amber-600" style={{ bottom: getCropOverlayStyle().bottom, right: getCropOverlayStyle().right, marginBottom: '-8px', marginRight: '-8px' }} onMouseDown={(e) => handleCropDragStart(e, 'bottomright')} />
                  </>
                )}
              </div>
              
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-3 text-center">Drag the amber handles to adjust crop area</p>
            </div>

            {/* Page Selector */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-4">{applyTo === 'selected' ? 'Select Pages' : 'Pages'}</h3>
              
              <div className="grid grid-cols-2 gap-2 max-h-[400px] overflow-y-auto">
                {pages.map((page, index) => (
                  <div key={page.pageNumber} onClick={() => { setSelectedPreviewPage(index); if (applyTo === 'selected') togglePageSelection(page.pageNumber); }} className={`relative cursor-pointer rounded-lg overflow-hidden border-2 transition-all ${index === selectedPreviewPage ? 'border-amber-500 ring-2 ring-amber-500/50' : applyTo === 'selected' && selectedPages.has(page.pageNumber) ? 'border-green-500 ring-2 ring-green-500/50' : 'border-gray-200 dark:border-gray-700 hover:border-amber-300'}`}>
                    <img src={page.thumbnail} alt={`Page ${page.pageNumber}`} className="w-full h-auto" />
                    <div className="absolute bottom-0 left-0 right-0 text-center text-xs py-1 bg-gray-900/70 text-white">{page.pageNumber}</div>
                    {applyTo === 'selected' && selectedPages.has(page.pageNumber) && (
                      <div className="absolute top-1 right-1 w-5 h-5 bg-green-500 rounded-full flex items-center justify-center">
                        <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              
              {applyTo === 'selected' && <p className="text-sm text-gray-500 dark:text-gray-400 mt-3">{selectedPages.size} page{selectedPages.size !== 1 ? 's' : ''} selected</p>}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
