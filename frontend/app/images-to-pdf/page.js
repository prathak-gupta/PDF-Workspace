"use client"

import { useState } from "react"
import { ThemeToggle } from "../../components/theme-toggle"

export default function ImagesToPdf() {
  const [images, setImages] = useState([])
  const [isConverting, setIsConverting] = useState(false)
  const [message, setMessage] = useState("")
  const [pdfUrl, setPdfUrl] = useState(null)
  const [dragActive, setDragActive] = useState(false)
  const [progress, setProgress] = useState(0)

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files).filter(file => 
      file.type.startsWith('image/') || file.name.toLowerCase().endsWith('.svg')
    )
    setImages(prev => [...prev, ...files])
  }

  const handleDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    const files = Array.from(e.dataTransfer.files).filter(file => 
      file.type.startsWith('image/') || file.name.toLowerCase().endsWith('.svg')
    )
    setImages(prev => [...prev, ...files])
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    e.stopPropagation()
  }

  const handleDragEnter = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(true)
  }

  const handleDragLeave = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
  }

  const removeImage = (index) => {
    setImages(prev => prev.filter((_, i) => i !== index))
  }

  const moveImage = (fromIndex, toIndex) => {
    const newImages = [...images]
    const [moved] = newImages.splice(fromIndex, 1)
    newImages.splice(toIndex, 0, moved)
    setImages(newImages)
  }

  const handleConvert = async () => {
    if (images.length === 0) {
      setMessage("Please select at least one image.")
      return
    }
    setIsConverting(true)
    setMessage("")
    setPdfUrl(null)
    setProgress(10)

    const formData = new FormData()
    images.forEach((image, index) => {
      formData.append("images", image)
    })

    try {
      // Use XMLHttpRequest for upload progress
      const xhr = new XMLHttpRequest()
      
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          const pct = Math.round((e.loaded / e.total) * 50) + 10 // 10-60%
          setProgress(pct)
        }
      }
      
      xhr.onload = () => {
        if (xhr.status === 200) {
          setProgress(90)
          const blob = new Blob([xhr.response], { type: 'application/pdf' })
          const url = window.URL.createObjectURL(blob)
          setPdfUrl(url)
          setMessage("PDF created successfully!")
          setProgress(100)
        } else {
          setMessage("Error: " + xhr.responseText)
        }
        setIsConverting(false)
        setTimeout(() => setProgress(0), 1500)
      }
      
      xhr.onerror = () => {
        setMessage("Error: Network error occurred")
        setIsConverting(false)
        setProgress(0)
      }
      
      xhr.open('POST', 'http://139.59.8.58/api/images-to-pdf')
      xhr.responseType = 'arraybuffer'
      xhr.send(formData)
    } catch (err) {
      setMessage("Error: " + err.message)
      setIsConverting(false)
      setProgress(0)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 via-rose-50 to-purple-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 transition-all duration-500">
      <header className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg shadow-lg border-b border-gray-200/50 dark:border-gray-700/50 sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-4">
            <a href="/" className="flex items-center space-x-2 text-gray-600 dark:text-gray-300 hover:text-pink-600 dark:hover:text-pink-400 transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              <span className="font-medium">Back</span>
            </a>
            <div className="h-6 w-px bg-gray-300 dark:bg-gray-600"></div>
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-gradient-to-r from-pink-600 to-rose-600 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-pink-600 to-rose-600 bg-clip-text text-transparent">PDF Workspace - Images to PDF</h1>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-bold text-gray-900 dark:text-white mb-4 bg-gradient-to-r from-pink-600 to-rose-600 bg-clip-text text-transparent">Convert Images to PDF</h2>
            <p className="text-xl text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">Upload multiple images, reorder them as needed, and generate a single PDF with a preview.</p>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl p-8 border border-gray-100 dark:border-gray-700 mb-8">
            <div className="flex items-center mb-6">
              <div className="w-12 h-12 bg-pink-100 dark:bg-pink-900 rounded-lg flex items-center justify-center mr-4">
                <svg className="w-6 h-6 text-pink-600 dark:text-pink-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <div>
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Upload Images</h2>
                <p className="text-gray-600 dark:text-gray-400">Select multiple images to convert into a PDF. You can reorder them below.</p>
              </div>
            </div>

            <div className={`border-2 border-dashed ${dragActive ? 'border-pink-400 dark:border-pink-500 bg-pink-50/50' : 'border-gray-300 dark:border-gray-600'} rounded-lg p-8 text-center transition-colors mb-6`} onDrop={handleDrop} onDragOver={handleDragOver} onDragEnter={handleDragEnter} onDragLeave={handleDragLeave}>
              <input type="file" multiple accept="image/*" onChange={handleFileChange} id="image-upload" className="hidden" />
              <label htmlFor="image-upload" className="cursor-pointer">
                <svg className="w-12 h-12 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
                <p className="text-lg font-medium text-gray-900 dark:text-white mb-2">Drop images here or click to browse</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">Supported formats: JPG, PNG, GIF, etc.</p>
              </label>
            </div>

            {images.length > 0 && (
              <div className="mb-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300">Selected Images ({images.length})</h3>
                  <button
                    onClick={() => setImages([])}
                    className="text-sm text-red-500 hover:text-red-700 dark:hover:text-red-400 flex items-center gap-1"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                    Clear All
                  </button>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {images.map((image, index) => (
                    <div key={index} className="relative group bg-gray-100 dark:bg-gray-700 rounded-lg overflow-hidden">
                      <img src={URL.createObjectURL(image)} alt={`Image ${index + 1}`} className="w-full h-32 object-cover" />
                      {/* Always visible remove button */}
                      <button 
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); removeImage(index); }} 
                        className="absolute top-2 right-2 bg-red-500 hover:bg-red-600 text-white rounded-full w-7 h-7 flex items-center justify-center shadow-lg z-10"
                        title="Remove image"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                      {/* Image number badge */}
                      <div className="absolute bottom-2 left-2 bg-black/70 text-white px-2 py-1 rounded text-sm font-medium">
                        {index + 1}
                      </div>
                      {/* Reorder buttons on hover */}
                      <div className="absolute bottom-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); moveImage(index, Math.max(0, index - 1)); }} 
                          disabled={index === 0} 
                          className="bg-blue-500 hover:bg-blue-600 text-white w-7 h-7 rounded flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed shadow"
                          title="Move up"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 11l5-5m0 0l5 5m-5-5v12" />
                          </svg>
                        </button>
                        <button 
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); moveImage(index, Math.min(images.length - 1, index + 1)); }} 
                          disabled={index === images.length - 1} 
                          className="bg-blue-500 hover:bg-blue-600 text-white w-7 h-7 rounded flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed shadow"
                          title="Move down"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 13l-5 5m0 0l-5-5m5 5V6" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button onClick={handleConvert} disabled={isConverting || images.length === 0} className="w-full bg-gradient-to-r from-pink-600 to-rose-700 hover:from-pink-700 hover:to-rose-800 disabled:from-gray-400 disabled:to-gray-500 text-white font-bold py-4 px-6 rounded-lg transition-all duration-300 ease-in-out transform hover:scale-[1.02] disabled:hover:scale-100 disabled:cursor-not-allowed shadow-lg hover:shadow-xl">
              {isConverting ? "Converting..." : "Convert to PDF"}
            </button>

            {/* Progress Bar */}
            {isConverting && progress > 0 && (
              <div className="mt-4">
                <div className="flex justify-between text-sm text-gray-600 dark:text-gray-400 mb-1">
                  <span>Converting images to PDF...</span>
                  <span>{progress}%</span>
                </div>
                <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5">
                  <div 
                    className="bg-pink-500 h-2.5 rounded-full transition-all duration-300" 
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            {message && (
              <div className={`mt-6 p-4 rounded-lg ${message.includes("Error") ? "bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800" : "bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800"}`}>
                <p className={`text-center font-medium ${message.includes("Error") ? "text-red-800 dark:text-red-400" : "text-green-800 dark:text-green-400"}`}>{message}</p>
              </div>
            )}
          </div>

          {pdfUrl && (
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl p-8 border border-gray-100 dark:border-gray-700">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">PDF Preview</h3>
              <div className="flex justify-center">
                <iframe src={pdfUrl} className="w-full h-96 border rounded-lg" title="PDF Preview"></iframe>
              </div>
              <div className="mt-4 text-center">
                <a href={pdfUrl} download="images.pdf" className="bg-pink-600 text-white px-6 py-2 rounded-lg hover:bg-pink-700 transition-colors">Download PDF</a>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}