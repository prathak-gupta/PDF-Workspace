"use client"

import React, { useState, useRef } from 'react'
import { ThemeToggle } from '../../components/theme-toggle'
import { LargeFileWarning } from '../../components/large-file-warning'

export default function RotatePagesPage() {
  const [file, setFile] = useState(null)
  const [pages, setPages] = useState([])
  const [rotations, setRotations] = useState({})
  const [selectedPage, setSelectedPage] = useState(null)
  const [loading, setLoading] = useState(false)
  const [loadingPages, setLoadingPages] = useState(false)
  const [error, setError] = useState('')
  const [dragActive, setDragActive] = useState(false)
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
    setRotations({})
    setSelectedPage(null)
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
      if (data.pages.length > 0) {
        setSelectedPage(1)
      }
    } catch (err) {
      setError(err.message)
      setFile(null)
      setPages([])
    } finally {
      setLoadingPages(false)
    }
  }

  const rotatePage = (pageNum, angle) => {
    setRotations(prev => {
      const current = prev[pageNum] || 0
      const newAngle = (current + angle) % 360
      if (newAngle === 0) {
        const { [pageNum]: _, ...rest } = prev
        return rest
      }
      return { ...prev, [pageNum]: newAngle }
    })
  }

  const rotateAllPages = (angle) => {
    const newRotations = {}
    pages.forEach(page => {
      const current = rotations[page.pageNumber] || 0
      const newAngle = (current + angle) % 360
      if (newAngle !== 0) {
        newRotations[page.pageNumber] = newAngle
      }
    })
    setRotations(newRotations)
  }

  const getRotationStyle = (pageNum) => {
    const angle = rotations[pageNum] || 0
    return { transform: `rotate(${angle}deg)` }
  }

  const handleRotate = async () => {
    if (Object.keys(rotations).length === 0) {
      setError('Please rotate at least one page')
      return
    }
    
    setLoading(true)
    setError('')
    
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('rotations', JSON.stringify(rotations))
      
      const response = await fetch('http://139.59.8.58/api/rotate-pages', {
        method: 'POST',
        body: formData
      })
      
      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.detail || 'Failed to rotate pages')
      }
      
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `rotated_${file.name}`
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
    setRotations({})
    setSelectedPage(null)
    setError('')
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-violet-50 to-purple-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 transition-all duration-500">
      {/* Navbar */}
      <header className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg shadow-lg border-b border-gray-200/50 dark:border-gray-700/50 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-4">
            <a
              href="/"
              className="flex items-center space-x-2 text-gray-600 dark:text-gray-300 hover:text-violet-600 dark:hover:text-violet-400 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              <span className="font-medium">Back</span>
            </a>
            <div className="h-6 w-px bg-gray-300 dark:bg-gray-600"></div>
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-gradient-to-r from-violet-600 to-purple-600 rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              </div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">PDF Workspace - Rotate Pages</h1>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <p className="text-gray-600 dark:text-gray-400 text-lg">Rotate individual pages or all pages at once</p>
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
            className={`border-2 border-dashed ${dragActive ? 'border-violet-400 dark:border-violet-500 bg-violet-50/50' : 'border-gray-300 dark:border-gray-600'} rounded-xl p-12 text-center transition-colors cursor-pointer hover:border-violet-400 dark:hover:border-violet-500`}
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
            <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-r from-violet-100 to-purple-100 dark:from-violet-900/50 dark:to-purple-900/50 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 text-violet-600 dark:text-violet-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
            </div>
            <p className="text-lg font-medium text-gray-700 dark:text-gray-300 mb-2">Drop your PDF here or click to upload</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Supports PDF files</p>
          </div>
        ) : loadingPages ? (
          <div className="text-center py-12">
            <div className="w-12 h-12 border-4 border-violet-200 border-t-violet-600 rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-gray-600 dark:text-gray-400">Loading PDF pages...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Page Thumbnails */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-4 lg:col-span-1 max-h-[700px] overflow-y-auto">
              <div className="flex items-center justify-between mb-4 pb-4 border-b border-gray-200 dark:border-gray-700">
                <h3 className="font-semibold text-gray-900 dark:text-white">Pages ({pages.length})</h3>
                <button
                  onClick={reset}
                  className="text-sm text-violet-600 dark:text-violet-400 hover:underline"
                >
                  Change File
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {pages.map((page) => (
                  <div
                    key={page.pageNumber}
                    onClick={() => setSelectedPage(page.pageNumber)}
                    className={`relative cursor-pointer rounded-lg overflow-hidden border-2 transition-all ${
                      selectedPage === page.pageNumber
                        ? 'border-violet-500 ring-2 ring-violet-500/50'
                        : 'border-gray-200 dark:border-gray-700 hover:border-violet-300'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <img 
                        src={page.thumbnail} 
                        alt={`Page ${page.pageNumber}`} 
                        className="w-full h-auto transition-transform duration-300"
                        style={getRotationStyle(page.pageNumber)}
                      />
                    </div>
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-1">
                      <div className="flex items-center justify-between">
                        <span className="text-white text-xs font-medium">{page.pageNumber}</span>
                        {rotations[page.pageNumber] && (
                          <span className="text-violet-300 text-xs">{rotations[page.pageNumber]}°</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Main Preview Area */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6 lg:col-span-2">
              {/* BATCH ROTATION - Rotate All Pages Section */}
              <div className="mb-8">
                <div className="flex items-center space-x-3 mb-4">
                  <div className="w-8 h-8 bg-gradient-to-r from-amber-500 to-orange-500 rounded-full flex items-center justify-center">
                    <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="font-bold text-gray-900 dark:text-white text-lg">Batch Rotation</h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Apply rotation to ALL {pages.length} pages at once</p>
                  </div>
                </div>
                <div className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border border-amber-200 dark:border-amber-700/50 rounded-xl p-4">
                  <div className="flex flex-wrap gap-3 justify-center">
                    <button
                      onClick={() => rotateAllPages(270)}
                      className="px-5 py-3 bg-white dark:bg-gray-800 border-2 border-amber-300 dark:border-amber-600 rounded-xl hover:bg-amber-100 dark:hover:bg-amber-900/30 transition-all shadow-sm hover:shadow-md flex items-center space-x-2"
                    >
                      <svg className="w-6 h-6 text-amber-600 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                      </svg>
                      <span className="font-semibold text-amber-700 dark:text-amber-300">Rotate All 90° Left</span>
                    </button>
                    <button
                      onClick={() => rotateAllPages(90)}
                      className="px-5 py-3 bg-white dark:bg-gray-800 border-2 border-amber-300 dark:border-amber-600 rounded-xl hover:bg-amber-100 dark:hover:bg-amber-900/30 transition-all shadow-sm hover:shadow-md flex items-center space-x-2"
                    >
                      <svg className="w-6 h-6 text-amber-600 dark:text-amber-400 transform scale-x-[-1]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                      </svg>
                      <span className="font-semibold text-amber-700 dark:text-amber-300">Rotate All 90° Right</span>
                    </button>
                    <button
                      onClick={() => rotateAllPages(180)}
                      className="px-5 py-3 bg-white dark:bg-gray-800 border-2 border-amber-300 dark:border-amber-600 rounded-xl hover:bg-amber-100 dark:hover:bg-amber-900/30 transition-all shadow-sm hover:shadow-md flex items-center space-x-2"
                    >
                      <svg className="w-6 h-6 text-amber-600 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      <span className="font-semibold text-amber-700 dark:text-amber-300">Rotate All 180°</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Divider */}
              <div className="relative mb-8">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t-2 border-gray-200 dark:border-gray-700"></div>
                </div>
                <div className="relative flex justify-center">
                  <span className="px-4 bg-white dark:bg-gray-800 text-sm font-medium text-gray-500 dark:text-gray-400">OR</span>
                </div>
              </div>

              {/* INDIVIDUAL PAGE ROTATION - Selected Page Section */}
              {selectedPage && (
                <div>
                  <div className="flex items-center space-x-3 mb-4">
                    <div className="w-8 h-8 bg-gradient-to-r from-violet-500 to-purple-500 rounded-full flex items-center justify-center">
                      <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900 dark:text-white text-lg">Single Page Rotation</h3>
                      <p className="text-sm text-gray-500 dark:text-gray-400">Rotate only Page {selectedPage} (click thumbnails to select different page)</p>
                    </div>
                  </div>
                  <div className="bg-gradient-to-r from-violet-50 to-purple-50 dark:from-violet-900/20 dark:to-purple-900/20 border border-violet-200 dark:border-violet-700/50 rounded-xl p-4">
                    <div className="flex items-center justify-between mb-4">
                      <span className="inline-flex items-center px-3 py-1 bg-violet-100 dark:bg-violet-900/50 text-violet-700 dark:text-violet-300 rounded-full text-sm font-medium">
                        <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                        Previewing Page {selectedPage}
                      </span>
                      <div className="flex space-x-2">
                        <button
                          onClick={() => rotatePage(selectedPage, 270)}
                          className="p-2.5 bg-violet-100 dark:bg-violet-900/50 rounded-lg hover:bg-violet-200 dark:hover:bg-violet-800/50 transition-colors border border-violet-200 dark:border-violet-700"
                          title="Rotate this page 90° Left"
                        >
                          <svg className="w-5 h-5 text-violet-600 dark:text-violet-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                          </svg>
                        </button>
                        <button
                          onClick={() => rotatePage(selectedPage, 90)}
                          className="p-2.5 bg-violet-100 dark:bg-violet-900/50 rounded-lg hover:bg-violet-200 dark:hover:bg-violet-800/50 transition-colors border border-violet-200 dark:border-violet-700"
                          title="Rotate this page 90° Right"
                        >
                          <svg className="w-5 h-5 text-violet-600 dark:text-violet-400 transform scale-x-[-1]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                          </svg>
                        </button>
                        <button
                          onClick={() => rotatePage(selectedPage, 180)}
                          className="p-2.5 bg-violet-100 dark:bg-violet-900/50 rounded-lg hover:bg-violet-200 dark:hover:bg-violet-800/50 transition-colors border border-violet-200 dark:border-violet-700"
                          title="Rotate this page 180°"
                        >
                          <svg className="w-5 h-5 text-violet-600 dark:text-violet-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                          </svg>
                        </button>
                      </div>
                    </div>
                    <div className="border border-violet-200 dark:border-violet-700 rounded-lg p-4 flex items-center justify-center bg-white dark:bg-gray-900 min-h-[350px]">
                      <div className="overflow-hidden max-w-full">
                        <img
                          src={pages.find(p => p.pageNumber === selectedPage)?.thumbnail}
                          alt={`Page ${selectedPage}`}
                          className="max-h-[300px] w-auto transition-transform duration-300"
                          style={getRotationStyle(selectedPage)}
                        />
                      </div>
                    </div>
                    <p className="text-center text-sm text-violet-600 dark:text-violet-400 mt-3 font-medium">
                      Current rotation: {rotations[selectedPage] || 0}°
                    </p>
                  </div>
                </div>
              )}

              {/* Action Button */}
              <div className="flex justify-center mt-6">
                <button
                  onClick={handleRotate}
                  disabled={loading || Object.keys(rotations).length === 0}
                  className={`px-8 py-3 rounded-xl font-semibold text-white transition-all ${
                    loading || Object.keys(rotations).length === 0
                      ? 'bg-gray-400 cursor-not-allowed'
                      : 'bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-600 hover:to-purple-700 shadow-lg hover:shadow-xl'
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
                    `Rotate & Download (${Object.keys(rotations).length} page${Object.keys(rotations).length !== 1 ? 's' : ''} changed)`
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
