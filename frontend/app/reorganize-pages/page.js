"use client"

import React, { useState, useRef } from 'react'
import { ThemeToggle } from '../../components/theme-toggle'
import { LargeFileWarning } from '../../components/large-file-warning'

export default function ReorganizePagesPage() {
  const [file, setFile] = useState(null)
  const [pages, setPages] = useState([])
  const [loading, setLoading] = useState(false)
  const [loadingPages, setLoadingPages] = useState(false)
  const [error, setError] = useState('')
  const [dragActive, setDragActive] = useState(false)
  const [draggedPage, setDraggedPage] = useState(null)
  const fileInputRef = useRef(null)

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
      setPages(data.pages.map((p, i) => ({ ...p, order: i })))
    } catch (err) {
      setError(err.message)
      setFile(null)
      setPages([])
    } finally {
      setLoadingPages(false)
    }
  }

  const handlePageDragStart = (e, index) => {
    setDraggedPage(index)
    e.dataTransfer.effectAllowed = 'move'
  }

  const handlePageDragOver = (e, index) => {
    e.preventDefault()
    if (draggedPage === null || draggedPage === index) return
    
    const newPages = [...pages]
    const draggedItem = newPages[draggedPage]
    newPages.splice(draggedPage, 1)
    newPages.splice(index, 0, draggedItem)
    
    setPages(newPages)
    setDraggedPage(index)
  }

  const handlePageDragEnd = () => {
    setDraggedPage(null)
  }

  const movePageUp = (index) => {
    if (index === 0) return
    const newPages = [...pages]
    const temp = newPages[index - 1]
    newPages[index - 1] = newPages[index]
    newPages[index] = temp
    setPages(newPages)
  }

  const movePageDown = (index) => {
    if (index === pages.length - 1) return
    const newPages = [...pages]
    const temp = newPages[index + 1]
    newPages[index + 1] = newPages[index]
    newPages[index] = temp
    setPages(newPages)
  }

  const handleReorganize = async () => {
    setLoading(true)
    setError('')
    
    try {
      const pageOrder = pages.map(p => p.pageNumber).join(',')
      
      const formData = new FormData()
      formData.append('file', file)
      formData.append('page_order', pageOrder)
      
      const response = await fetch('http://139.59.8.58/api/reorganize-pages', {
        method: 'POST',
        body: formData
      })
      
      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.detail || 'Failed to reorganize pages')
      }
      
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `reorganized_${file.name}`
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
    setError('')
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-amber-50 to-orange-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 transition-all duration-500">
      {/* Navbar */}
      <header className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg shadow-lg border-b border-gray-200/50 dark:border-gray-700/50 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-4">
            <a
              href="/"
              className="flex items-center space-x-2 text-gray-600 dark:text-gray-300 hover:text-amber-600 dark:hover:text-amber-400 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              <span className="font-medium">Back</span>
            </a>
            <div className="h-6 w-px bg-gray-300 dark:bg-gray-600"></div>
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-gradient-to-r from-amber-600 to-orange-600 rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
                </svg>
              </div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">PDF Workspace - Reorganize Pages</h1>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 py-12">
        <div className="text-center mb-8">
          <p className="text-gray-600 dark:text-gray-400 text-lg">Drag and drop to reorder your PDF pages</p>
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
            className={`border-2 border-dashed ${dragActive ? 'border-amber-400 dark:border-amber-500 bg-amber-50/50' : 'border-gray-300 dark:border-gray-600'} rounded-xl p-12 text-center transition-colors cursor-pointer hover:border-amber-400 dark:hover:border-amber-500`}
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
            <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-r from-amber-100 to-orange-100 dark:from-amber-900/50 dark:to-orange-900/50 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 text-amber-600 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
            </div>
            <p className="text-lg font-medium text-gray-700 dark:text-gray-300 mb-2">Drop your PDF here or click to upload</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Supports PDF files</p>
          </div>
        ) : loadingPages ? (
          <div className="text-center py-12">
            <div className="w-12 h-12 border-4 border-amber-200 border-t-amber-600 rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-gray-600 dark:text-gray-400">Loading PDF pages...</p>
          </div>
        ) : (
          <div className="flex gap-6">
            {/* Sticky Sidebar for Large PDFs */}
            <div className="hidden lg:block w-64 flex-shrink-0">
              <div className="sticky top-24 bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-4">
                <div className="flex items-center space-x-3 mb-4">
                  <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/50 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 text-amber-600 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white text-sm truncate max-w-[150px]">{file.name}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{pages.length} pages</p>
                  </div>
                </div>
                
                <div className="space-y-3">
                  <div className="p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
                    <p className="text-xs text-amber-700 dark:text-amber-300">
                      <strong>Tip:</strong> Drag pages to reorder or use arrow buttons
                    </p>
                  </div>
                  
                  <button
                    onClick={reset}
                    className="w-full px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
                  >
                    Change File
                  </button>
                  
                  <button
                    onClick={handleReorganize}
                    disabled={loading}
                    className={`w-full px-4 py-3 rounded-xl font-semibold text-white transition-all ${
                      loading
                        ? 'bg-gray-400 cursor-not-allowed'
                        : 'bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 shadow-lg hover:shadow-xl'
                    }`}
                  >
                    {loading ? 'Processing...' : 'Reorganize & Download'}
                  </button>
                </div>
                
                {/* Quick Page Navigation */}
                {pages.length > 12 && (
                  <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                    <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">Quick Jump</p>
                    <div className="flex flex-wrap gap-1">
                      {[...Array(Math.ceil(pages.length / 10))].map((_, i) => (
                        <button
                          key={i}
                          onClick={() => {
                            const el = document.getElementById(`reorg-page-${i * 10}`)
                            el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                          }}
                          className="px-2 py-1 text-xs bg-gray-100 dark:bg-gray-700 rounded hover:bg-amber-100 dark:hover:bg-amber-900/30 transition-colors"
                        >
                          {i * 10 + 1}-{Math.min((i + 1) * 10, pages.length)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Main Content Area */}
            <div className="flex-1 bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6">
              {/* Mobile Header */}
              <div className="lg:hidden flex flex-wrap items-center justify-between gap-4 mb-6 pb-6 border-b border-gray-200 dark:border-gray-700">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/50 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 text-amber-600 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">{file.name}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">{pages.length} pages</p>
                  </div>
                </div>
                <button
                  onClick={reset}
                  className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
                >
                  Change File
                </button>
              </div>

              {/* Desktop Header */}
              <div className="hidden lg:block mb-6 p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
                <p className="text-sm text-amber-800 dark:text-amber-200">
                  <strong>Tip:</strong> Drag pages to reorder them, or use the arrow buttons. The new order will be applied when you click "Reorganize & Download".
                </p>
              </div>

              {/* Page Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 gap-4 mb-6">
                {pages.map((page, index) => (
                  <div
                    key={`${page.pageNumber}-${index}`}
                    id={`reorg-page-${index}`}
                    draggable
                    onDragStart={(e) => handlePageDragStart(e, index)}
                    onDragOver={(e) => handlePageDragOver(e, index)}
                    onDragEnd={handlePageDragEnd}
                    className={`relative cursor-grab active:cursor-grabbing rounded-lg overflow-hidden border-2 transition-all ${
                      draggedPage === index
                        ? 'border-amber-500 ring-2 ring-amber-500/50 opacity-50'
                        : 'border-gray-200 dark:border-gray-700 hover:border-amber-300 dark:hover:border-amber-600'
                    }`}
                  >
                    <img
                      src={page.thumbnail}
                      alt={`Page ${page.pageNumber}`}
                      className="w-full h-auto"
                      draggable={false}
                    />
                    <div className="absolute top-2 right-2 flex flex-col space-y-1">
                      <button
                        onClick={(e) => { e.stopPropagation(); movePageUp(index); }}
                        disabled={index === 0}
                        className={`w-6 h-6 rounded bg-white/90 dark:bg-gray-800/90 flex items-center justify-center ${index === 0 ? 'opacity-30' : 'hover:bg-amber-100 dark:hover:bg-amber-900'}`}
                      >
                        <svg className="w-4 h-4 text-gray-700 dark:text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                        </svg>
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); movePageDown(index); }}
                        disabled={index === pages.length - 1}
                        className={`w-6 h-6 rounded bg-white/90 dark:bg-gray-800/90 flex items-center justify-center ${index === pages.length - 1 ? 'opacity-30' : 'hover:bg-amber-100 dark:hover:bg-amber-900'}`}
                      >
                        <svg className="w-4 h-4 text-gray-700 dark:text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </button>
                    </div>
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-2">
                      <div className="flex items-center justify-between">
                        <span className="text-white text-xs font-medium">#{index + 1}</span>
                        <span className="text-white/70 text-xs">was {page.pageNumber}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Mobile Action Button */}
              <div className="lg:hidden flex justify-center">
                <button
                  onClick={handleReorganize}
                  disabled={loading}
                  className={`px-8 py-3 rounded-xl font-semibold text-white transition-all ${
                    loading
                      ? 'bg-gray-400 cursor-not-allowed'
                      : 'bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 shadow-lg hover:shadow-xl'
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
                    'Reorganize & Download'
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
