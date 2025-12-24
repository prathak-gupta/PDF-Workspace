"use client"

import React, { useState, useRef } from 'react'
import { ThemeToggle } from '../../components/theme-toggle'
import { LargeFileWarning } from '../../components/large-file-warning'

export default function WatermarkPage() {
  const [file, setFile] = useState(null)
  const [pages, setPages] = useState([])
  const [loading, setLoading] = useState(false)
  const [loadingPages, setLoadingPages] = useState(false)
  const [error, setError] = useState('')
  const [dragActive, setDragActive] = useState(false)
  const fileInputRef = useRef(null)
  
  // Watermark settings
  const [watermarkText, setWatermarkText] = useState('CONFIDENTIAL')
  const [opacity, setOpacity] = useState(0.3)
  const [fontSize, setFontSize] = useState(50)
  const [angle, setAngle] = useState(45)
  const [color, setColor] = useState('#808080')
  const [applyTo, setApplyTo] = useState('all')
  const [selectedPages, setSelectedPages] = useState(new Set())
  const [position, setPosition] = useState('behind')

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

  const handleAddWatermark = async () => {
    if (!watermarkText.trim()) {
      setError('Please enter watermark text')
      return
    }
    
    setLoading(true)
    setError('')
    
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('text', watermarkText)
      formData.append('opacity', opacity)
      formData.append('font_size', fontSize)
      formData.append('angle', angle)
      formData.append('color', color)
      formData.append('pages', applyTo === 'all' ? 'all' : Array.from(selectedPages).join(','))
      formData.append('position', position)
      
      const response = await fetch('http://139.59.8.58/api/add-watermark', {
        method: 'POST',
        body: formData
      })
      
      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.detail || 'Failed to add watermark')
      }
      
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `watermarked_${file.name}`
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
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-cyan-50 to-teal-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 transition-all duration-500">
      {/* Navbar */}
      <header className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg shadow-lg border-b border-gray-200/50 dark:border-gray-700/50 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-4">
            <a
              href="/"
              className="flex items-center space-x-2 text-gray-600 dark:text-gray-300 hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              <span className="font-medium">Back</span>
            </a>
            <div className="h-6 w-px bg-gray-300 dark:bg-gray-600"></div>
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-gradient-to-r from-cyan-600 to-teal-600 rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
              </div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">PDF Workspace - Add Watermark</h1>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <p className="text-gray-600 dark:text-gray-400 text-lg">Add text watermark to your PDF pages</p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-100 dark:bg-red-900/30 border border-red-300 dark:border-red-700 rounded-lg text-red-700 dark:text-red-300 text-center">
            {error}
          </div>
        )}

        {/* Large File Warning */}
        <LargeFileWarning file={file} thresholdMB={5} className="mb-6" />

        {!file ? (
          <div
            className={`border-2 border-dashed ${dragActive ? 'border-cyan-400 dark:border-cyan-500 bg-cyan-50/50' : 'border-gray-300 dark:border-gray-600'} rounded-xl p-12 text-center transition-colors cursor-pointer hover:border-cyan-400 dark:hover:border-cyan-500`}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragEnter={handleDragEnter}
            onDragLeave={handleDragLeave}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              type="file"
              accept=".pdf"
              ref={fileInputRef}
              onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
              className="hidden"
            />
            <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-r from-cyan-100 to-teal-100 dark:from-cyan-900/50 dark:to-teal-900/50 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 text-cyan-600 dark:text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
            </div>
            <p className="text-lg font-medium text-gray-700 dark:text-gray-300 mb-2">Drop your PDF here or click to upload</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Supports PDF files</p>
          </div>
        ) : loadingPages ? (
          <div className="text-center py-12">
            <div className="w-12 h-12 border-4 border-cyan-200 border-t-cyan-600 rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-gray-600 dark:text-gray-400">Loading PDF pages...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Watermark Settings */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6 lg:col-span-1">
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-200 dark:border-gray-700">
                <h3 className="font-semibold text-gray-900 dark:text-white">Watermark Settings</h3>
                <button
                  onClick={reset}
                  className="text-sm text-cyan-600 dark:text-cyan-400 hover:underline"
                >
                  Change File
                </button>
              </div>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Watermark Text</label>
                  <input
                    type="text"
                    value={watermarkText}
                    onChange={(e) => setWatermarkText(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                    placeholder="Enter watermark text"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Opacity: {Math.round(opacity * 100)}%
                  </label>
                  <input
                    type="range"
                    min="0.1"
                    max="1"
                    step="0.1"
                    value={opacity}
                    onChange={(e) => setOpacity(parseFloat(e.target.value))}
                    className="w-full"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Font Size: {fontSize}px
                  </label>
                  <input
                    type="range"
                    min="20"
                    max="100"
                    step="5"
                    value={fontSize}
                    onChange={(e) => setFontSize(parseInt(e.target.value))}
                    className="w-full"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Rotation Angle: {angle}°
                  </label>
                  <input
                    type="range"
                    min="-90"
                    max="90"
                    step="15"
                    value={angle}
                    onChange={(e) => setAngle(parseInt(e.target.value))}
                    className="w-full"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Color</label>
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-full h-10 border border-gray-300 dark:border-gray-600 rounded-lg cursor-pointer"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Apply To</label>
                  <select
                    value={applyTo}
                    onChange={(e) => setApplyTo(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                  >
                    <option value="all">All Pages</option>
                    <option value="selected">Selected Pages</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Watermark Position</label>
                  <select
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                  >
                    <option value="behind">Behind Text (Background)</option>
                    <option value="front">On Top of Text (Foreground)</option>
                  </select>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    "Behind Text" places watermark behind PDF content
                  </p>
                </div>
              </div>
            </div>

            {/* Preview Area */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6 lg:col-span-2">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-4">Preview</h3>
              
              {/* Watermark Preview */}
              <div className="mb-6 p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
                <div className="relative border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden bg-white dark:bg-gray-800 min-h-[300px] flex items-center justify-center">
                  {pages[0] && (
                    <img
                      src={pages[0].thumbnail}
                      alt="Preview"
                      className="max-h-[280px] w-auto"
                    />
                  )}
                  {/* Watermark overlay preview */}
                  <div 
                    className="absolute inset-0 flex items-center justify-center pointer-events-none"
                    style={{
                      transform: `rotate(${angle}deg)`,
                    }}
                  >
                    <span
                      style={{
                        fontSize: `${fontSize / 3}px`,
                        color: color,
                        opacity: opacity,
                        fontWeight: 'bold',
                        textTransform: 'uppercase',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {watermarkText}
                    </span>
                  </div>
                </div>
                <p className="text-center text-sm text-gray-500 dark:text-gray-400 mt-2">
                  Preview of watermark on first page
                </p>
              </div>

              {/* Page Selection (if selected pages mode) */}
              {applyTo === 'selected' && (
                <div className="mb-6">
                  <h4 className="font-medium text-gray-900 dark:text-white mb-3">Select Pages to Watermark</h4>
                  <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2 max-h-[200px] overflow-y-auto">
                    {pages.map((page) => (
                      <div
                        key={page.pageNumber}
                        onClick={() => togglePageSelection(page.pageNumber)}
                        className={`cursor-pointer rounded-lg overflow-hidden border-2 transition-all ${
                          selectedPages.has(page.pageNumber)
                            ? 'border-cyan-500 ring-2 ring-cyan-500/50'
                            : 'border-gray-200 dark:border-gray-700 hover:border-cyan-300'
                        }`}
                      >
                        <img src={page.thumbnail} alt={`Page ${page.pageNumber}`} className="w-full h-auto" />
                        <div className="text-center text-xs py-1 bg-gray-100 dark:bg-gray-700">
                          {page.pageNumber}
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                    {selectedPages.size} page{selectedPages.size !== 1 ? 's' : ''} selected
                  </p>
                </div>
              )}

              {/* Action Button */}
              <div className="flex justify-center">
                <button
                  onClick={handleAddWatermark}
                  disabled={loading || !watermarkText.trim() || (applyTo === 'selected' && selectedPages.size === 0)}
                  className={`px-8 py-3 rounded-xl font-semibold text-white transition-all ${
                    loading || !watermarkText.trim() || (applyTo === 'selected' && selectedPages.size === 0)
                      ? 'bg-gray-400 cursor-not-allowed'
                      : 'bg-gradient-to-r from-cyan-500 to-teal-600 hover:from-cyan-600 hover:to-teal-700 shadow-lg hover:shadow-xl'
                  }`}
                >
                  {loading ? (
                    <span className="flex items-center space-x-2">
                      <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      <span>Processing...</span>
                    </span>
                  ) : (
                    'Add Watermark & Download'
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">
        <p>PDF Workspace — Fast, secure, and easy to use</p>
      </footer>
    </div>
  )
}
