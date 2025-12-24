"use client"

import React, { useState, useRef } from 'react'
import { ThemeToggle } from '../../components/theme-toggle'

export default function AddMarginPage() {
  const [file, setFile] = useState(null)
  const [pages, setPages] = useState([])
  const [loading, setLoading] = useState(false)
  const [loadingPages, setLoadingPages] = useState(false)
  const [error, setError] = useState('')
  const [dragActive, setDragActive] = useState(false)
  const fileInputRef = useRef(null)
  
  const [marginValues, setMarginValues] = useState({ left: 20, top: 20, right: 20, bottom: 20 })
  const [applyTo, setApplyTo] = useState('all')
  const [selectedPages, setSelectedPages] = useState(new Set())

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

  const handleAddMargin = async () => {
    setLoading(true)
    setError('')
    
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('left', marginValues.left)
      formData.append('top', marginValues.top)
      formData.append('right', marginValues.right)
      formData.append('bottom', marginValues.bottom)
      formData.append('pages', applyTo === 'all' ? 'all' : Array.from(selectedPages).join(','))
      
      const response = await fetch('http://139.59.8.58/api/add-margin', {
        method: 'POST',
        body: formData
      })
      
      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.detail || 'Failed to add margin')
      }
      
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `margined_${file.name}`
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
    setMarginValues({ left: 20, top: 20, right: 20, bottom: 20 })
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-teal-50 to-emerald-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 transition-all duration-500">
      <header className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg shadow-lg border-b border-gray-200/50 dark:border-gray-700/50 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-4">
            <a href="/" className="flex items-center space-x-2 text-gray-600 dark:text-gray-300 hover:text-teal-600 dark:hover:text-teal-400 transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              <span className="font-medium">Back</span>
            </a>
            <div className="h-6 w-px bg-gray-300 dark:bg-gray-600"></div>
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-gradient-to-r from-teal-600 to-emerald-600 rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                </svg>
              </div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">PDF Workspace - Add Margins</h1>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <p className="text-gray-600 dark:text-gray-400 text-lg">Add margins around your PDF pages</p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-100 dark:bg-red-900/30 border border-red-300 dark:border-red-700 rounded-lg text-red-700 dark:text-red-300 text-center">
            {error}
          </div>
        )}

        {!file ? (
          <div
            className={`border-2 border-dashed ${dragActive ? 'border-teal-400 bg-teal-50/50' : 'border-gray-300 dark:border-gray-600'} rounded-xl p-12 text-center transition-colors cursor-pointer hover:border-teal-400 bg-white dark:bg-gray-800`}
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
            <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-r from-teal-100 to-emerald-100 dark:from-teal-900/50 dark:to-emerald-900/50 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 text-teal-600 dark:text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
            </div>
            <p className="text-lg font-medium text-gray-700 dark:text-gray-300 mb-2">Drop your PDF here or click to upload</p>
          </div>
        ) : loadingPages ? (
          <div className="text-center py-12">
            <div className="w-12 h-12 border-4 border-teal-200 border-t-teal-600 rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-gray-600 dark:text-gray-400">Loading PDF pages...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Margin Settings */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6">
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-200 dark:border-gray-700">
                <h3 className="font-semibold text-gray-900 dark:text-white">Margin Settings</h3>
                <button onClick={reset} className="text-sm text-teal-600 dark:text-teal-400 hover:underline">Change File</button>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Left (px)</label>
                    <input
                      type="number"
                      min="0"
                      value={marginValues.left}
                      onChange={(e) => setMarginValues({ ...marginValues, left: parseInt(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Right (px)</label>
                    <input
                      type="number"
                      min="0"
                      value={marginValues.right}
                      onChange={(e) => setMarginValues({ ...marginValues, right: parseInt(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Top (px)</label>
                    <input
                      type="number"
                      min="0"
                      value={marginValues.top}
                      onChange={(e) => setMarginValues({ ...marginValues, top: parseInt(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Bottom (px)</label>
                    <input
                      type="number"
                      min="0"
                      value={marginValues.bottom}
                      onChange={(e) => setMarginValues({ ...marginValues, bottom: parseInt(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                    />
                  </div>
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

                <button
                  onClick={handleAddMargin}
                  disabled={loading || (applyTo === 'selected' && selectedPages.size === 0)}
                  className={`w-full py-3 rounded-xl font-semibold text-white transition-all ${
                    loading || (applyTo === 'selected' && selectedPages.size === 0)
                      ? 'bg-gray-400 cursor-not-allowed'
                      : 'bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-600 hover:to-emerald-700 shadow-lg hover:shadow-xl'
                  }`}
                >
                  {loading ? 'Processing...' : 'Add Margin & Download'}
                </button>
              </div>
            </div>

            {/* Preview */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6 lg:col-span-2">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-4">
                {applyTo === 'selected' ? 'Select Pages' : 'Preview'}
              </h3>
              
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3 max-h-[500px] overflow-y-auto">
                {pages.map((page) => (
                  <div
                    key={page.pageNumber}
                    onClick={() => applyTo === 'selected' && togglePageSelection(page.pageNumber)}
                    className={`relative cursor-pointer rounded-lg overflow-hidden border-2 transition-all ${
                      applyTo === 'selected' && selectedPages.has(page.pageNumber)
                        ? 'border-teal-500 ring-2 ring-teal-500/50'
                        : 'border-gray-200 dark:border-gray-700 hover:border-teal-300'
                    }`}
                  >
                    {/* Margin preview wrapper */}
                    <div 
                      className="bg-teal-100 dark:bg-teal-900/50"
                      style={{
                        padding: `${marginValues.top / 10}px ${marginValues.right / 10}px ${marginValues.bottom / 10}px ${marginValues.left / 10}px`,
                      }}
                    >
                      <img src={page.thumbnail} alt={`Page ${page.pageNumber}`} className="w-full h-auto" />
                    </div>
                    <div className="text-center text-xs py-1 bg-gray-100 dark:bg-gray-700">
                      Page {page.pageNumber}
                    </div>
                  </div>
                ))}
              </div>
              
              {applyTo === 'selected' && (
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-3">
                  {selectedPages.size} page{selectedPages.size !== 1 ? 's' : ''} selected
                </p>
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
