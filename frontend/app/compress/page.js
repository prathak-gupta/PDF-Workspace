"use client"

import React, { useState, useEffect } from "react"
import { ThemeToggle } from "../../components/theme-toggle"

export default function CompressPage() {
  const [file, setFile] = useState(null)
  const [isCompressing, setIsCompressing] = useState(false)
  const [message, setMessage] = useState("")
  const [progress, setProgress] = useState(0)
  const [dragActive, setDragActive] = useState(false)
  const [compressionMode, setCompressionMode] = useState("auto") // "auto", "quality", "target"
  const [quality, setQuality] = useState(50)
  const [targetSizeMB, setTargetSizeMB] = useState("")
  const [result, setResult] = useState(null) // Store compression results

  const handleFileChange = (e) => {
    setFile(e.target.files?.[0] ?? null)
    setResult(null)
    setMessage("")
  }

  const handleDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    const dt = e.dataTransfer
    if (dt && dt.files && dt.files.length) {
      const dropped = Array.from(dt.files).find((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'))
      if (dropped) {
        setFile(dropped)
        setResult(null)
        setMessage("")
      }
    }
  }

  const handleDragOver = (e) => { e.preventDefault(); e.stopPropagation() }
  const handleDragEnter = (e) => { e.preventDefault(); e.stopPropagation(); setDragActive(true) }
  const handleDragLeave = (e) => { e.preventDefault(); e.stopPropagation(); setDragActive(false) }

  const handleCompress = async () => {
    if (!file) { setMessage("Please select a PDF file to compress."); return }
    
    // Validate target size if in target mode
    if (compressionMode === "target") {
      const targetMB = parseFloat(targetSizeMB)
      if (isNaN(targetMB) || targetMB <= 0) {
        setMessage("Please enter a valid target size in MB.")
        return
      }
      if (targetMB * 1024 * 1024 >= file.size) {
        setMessage("Target size must be smaller than the original file size.")
        return
      }
    }
    
    setIsCompressing(true)
    setMessage("")
    setResult(null)
    setProgress(5)

    // Progress simulation for better UX
    let progressInterval = null
    let currentProgress = 5
    const startProgressSimulation = () => {
      progressInterval = setInterval(() => {
        currentProgress += Math.random() * 3
        if (currentProgress > 85) currentProgress = 85 // Cap at 85% until done
        setProgress(Math.round(currentProgress))
      }, 500)
    }

    try {
      const formData = new FormData()
      formData.append("file", file)
      
      // Add compression parameters based on mode
      if (compressionMode === "target" && targetSizeMB) {
        const targetKB = Math.round(parseFloat(targetSizeMB) * 1024)
        formData.append("target_size_kb", targetKB)
      } else if (compressionMode === "quality") {
        formData.append("quality", quality)
      } else {
        // Auto mode - use default quality of 50
        formData.append("quality", 50)
      }
      
      setProgress(15)
      startProgressSimulation()

      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 120000) // 2 min timeout for target mode

      let res
      try {
        res = await fetch("http://139.59.8.58/api/compress", { method: "POST", body: formData, signal: controller.signal })
      } catch (err) {
        if (progressInterval) clearInterval(progressInterval)
        setMessage(err.name === 'AbortError' ? 'Error: request timed out' : `Error: ${err.message}`)
        clearTimeout(timeout)
        setIsCompressing(false)
        setProgress(0)
        return
      }

      if (progressInterval) clearInterval(progressInterval)
      clearTimeout(timeout)
      setProgress(90)

      if (res.ok) {
        try {
          // Get compression stats from headers
          const originalSize = parseInt(res.headers.get("X-Original-Size") || "0")
          const compressedSize = parseInt(res.headers.get("X-Compressed-Size") || "0")
          const reduction = res.headers.get("X-Reduction-Percent") || "0"
          const finalQuality = res.headers.get("X-Image-Quality") || "N/A"
          const targetAchieved = res.headers.get("X-Target-Achieved")
          
          // Debug log to see what headers we're getting
          console.log("Response headers:", {
            originalSize,
            compressedSize,
            reduction,
            finalQuality,
            targetAchieved,
            allHeaders: [...res.headers.entries()]
          })
          
          const blob = await res.blob()
          
          // Use blob size as fallback if headers aren't available
          const finalOriginalSize = originalSize || file.size
          const finalCompressedSize = compressedSize || blob.size
          const finalReduction = reduction !== "0" ? reduction : ((1 - finalCompressedSize / finalOriginalSize) * 100).toFixed(1)
          
          setResult({
            originalSize: finalOriginalSize,
            compressedSize: finalCompressedSize,
            reduction: finalReduction,
            finalQuality,
            targetAchieved: targetAchieved === "true"
          })
          
          const url = window.URL.createObjectURL(blob)
          const a = document.createElement("a")
          a.href = url
          a.download = `compressed_${file.name}`
          document.body.appendChild(a)
          a.click()
          window.URL.revokeObjectURL(url)
          document.body.removeChild(a)
          setProgress(100)
          
          if (compressionMode === "target" && targetAchieved === "false") {
            setMessage(`Compression completed but couldn't reach target. Best result: ${(finalCompressedSize/1024/1024).toFixed(2)} MB`)
          } else {
            setMessage("Compression completed! Download started.")
          }
        } catch (err) {
          setMessage(err.name === 'AbortError' ? 'Error: download timed out' : `Error: ${err.message}`)
          setProgress(0)
        }
      } else {
        const text = await res.text()
        setMessage(`Error: ${res.status} ${text}`)
        setProgress(0)
      }
    } catch (err) {
      setMessage(`Error: ${err.message}`)
      setProgress(0)
    } finally {
      if (progressInterval) clearInterval(progressInterval)
      setIsCompressing(false)
      setTimeout(() => setProgress(0), 2000)
    }
  }

  useEffect(() => {
    let mounted = true
    ;(async () => {
      try {
        await fetch('http://139.59.8.58/api/health')
        if (!mounted) return
      } catch (e) {
        if (!mounted) return
      }
    })()
    return () => { mounted = false }
  }, [])

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-indigo-50 to-blue-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 transition-all duration-500">
      <header className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg shadow-lg border-b border-gray-200/50 dark:border-gray-700/50 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-4">
            <a href="/" className="flex items-center space-x-2 text-gray-600 dark:text-gray-300 hover:text-purple-600 dark:hover:text-purple-400 transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
              <span className="font-medium">Back</span>
            </a>
            <div className="h-6 w-px bg-gray-300 dark:bg-gray-600"></div>
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-gradient-to-r from-purple-600 to-indigo-600 rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 4V2a1 1 0 011-1h8a1 1 0 011 1v2m-9 0h10m-9 0V1m10 3V1m0 3l1 1v16a2 2 0 01-2 2H6a2 2 0 01-2-2V5l1-1z" /></svg>
              </div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">PDF Workspace - Compress PDF</h1>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-12">
        <div className="text-center mb-8">
          <p className="text-gray-600 dark:text-gray-400 text-lg">Reduce the size of your PDF file for easier sharing and storage</p>
        </div>

        <div className="max-w-2xl mx-auto bg-white dark:bg-gray-800 rounded-xl shadow-xl p-8 border border-gray-100 dark:border-gray-700">
          <div className="flex items-center mb-6">
            <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900 rounded-lg flex items-center justify-center mr-4">
              <svg className="w-6 h-6 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 4V2a1 1 0 011-1h8a1 1 0 011 1v2m-9 0h10m-9 0V1m10 3V1m0 3l1 1v16a2 2 0 01-2 2H6a2 2 0 01-2-2V5l1-1z" /></svg>
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Compress PDF</h2>
              <p className="text-gray-600 dark:text-gray-400">Upload a PDF to compress and download the optimized file.</p>
            </div>
          </div>

          <div className={`border-2 border-dashed ${dragActive ? 'border-purple-400 dark:border-purple-500 bg-purple-50/50' : 'border-gray-300 dark:border-gray-600'} rounded-lg p-8 text-center transition-colors mb-6`} onDrop={handleDrop} onDragOver={handleDragOver} onDragEnter={handleDragEnter} onDragLeave={handleDragLeave}>
            <input type="file" accept=".pdf" onChange={handleFileChange} id="compress-file-upload" className="hidden" />
            <label htmlFor="compress-file-upload" className="cursor-pointer">
              <svg className="w-12 h-12 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
              <p className="text-lg font-medium text-gray-900 dark:text-white mb-2">Drop a PDF here or click to browse</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">Upload a PDF to compress</p>
            </label>
          </div>

          {file && (
            <div className="mb-6">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Selected file</h3>
              <div className="flex items-center justify-between bg-gray-50 dark:bg-gray-700 rounded-lg p-3">
                <div className="flex items-center">
                  <svg className="w-5 h-5 text-red-500 mr-3" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" /></svg>
                  <span className="text-sm font-medium text-gray-900 dark:text-white truncate">{file.name}</span>
                </div>
                <span className="text-xs text-gray-500 dark:text-gray-400">{(file.size / 1024 / 1024).toFixed(2)} MB</span>
              </div>
            </div>
          )}

          {/* Compression Options */}
          {file && (
            <div className="mb-6 space-y-4">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Compression Options</h3>
              
              {/* Mode Selection */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setCompressionMode("auto")}
                  className={`p-3 rounded-lg border-2 transition-all ${
                    compressionMode === "auto"
                      ? "border-purple-500 bg-purple-50 dark:bg-purple-900/30"
                      : "border-gray-200 dark:border-gray-600 hover:border-purple-300"
                  }`}
                >
                  <div className="text-sm font-medium text-gray-900 dark:text-white">Auto</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">Balanced</div>
                </button>
                <button
                  type="button"
                  onClick={() => setCompressionMode("quality")}
                  className={`p-3 rounded-lg border-2 transition-all ${
                    compressionMode === "quality"
                      ? "border-purple-500 bg-purple-50 dark:bg-purple-900/30"
                      : "border-gray-200 dark:border-gray-600 hover:border-purple-300"
                  }`}
                >
                  <div className="text-sm font-medium text-gray-900 dark:text-white">Quality</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">Set quality</div>
                </button>
                <button
                  type="button"
                  onClick={() => setCompressionMode("target")}
                  className={`p-3 rounded-lg border-2 transition-all ${
                    compressionMode === "target"
                      ? "border-purple-500 bg-purple-50 dark:bg-purple-900/30"
                      : "border-gray-200 dark:border-gray-600 hover:border-purple-300"
                  }`}
                >
                  <div className="text-sm font-medium text-gray-900 dark:text-white">Target Size</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">Set size limit</div>
                </button>
              </div>

              {/* Quality Slider */}
              {compressionMode === "quality" && (
                <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                  <div className="flex justify-between mb-2">
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Image Quality</label>
                    <span className="text-sm font-bold text-purple-600 dark:text-purple-400">{quality}%</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="95"
                    value={quality}
                    onChange={(e) => setQuality(parseInt(e.target.value))}
                    className="w-full h-2 bg-gray-200 dark:bg-gray-600 rounded-lg appearance-none cursor-pointer accent-purple-600"
                  />
                  <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mt-1">
                    <span>Smaller file</span>
                    <span>Better quality</span>
                  </div>
                </div>
              )}

              {/* Target Size Input */}
              {compressionMode === "target" && (
                <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300 block mb-2">
                    Target File Size (MB)
                  </label>
                  <div className="flex items-center space-x-2">
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      max={(file.size / 1024 / 1024 * 0.95).toFixed(1)}
                      value={targetSizeMB}
                      onChange={(e) => setTargetSizeMB(e.target.value)}
                      placeholder={`e.g., ${(file.size / 1024 / 1024 * 0.3).toFixed(1)}`}
                      className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                    />
                    <span className="text-sm text-gray-500 dark:text-gray-400">MB</span>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                    Current: {(file.size / 1024 / 1024).toFixed(2)} MB • Enter your desired max size
                  </p>
                  {/* Quick presets */}
                  <div className="flex flex-wrap gap-2 mt-3">
                    {[
                      { label: "50%", value: (file.size / 1024 / 1024 * 0.5).toFixed(1) },
                      { label: "2 MB", value: "2" },
                      { label: "1 MB", value: "1" },
                      { label: "500 KB", value: "0.5" },
                    ].filter(p => parseFloat(p.value) < file.size / 1024 / 1024).map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setTargetSizeMB(preset.value)}
                        className="px-3 py-1 text-xs font-medium bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300 rounded-full hover:bg-purple-200 dark:hover:bg-purple-900 transition-colors"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Compression Result */}
          {result && (
            <div className="mb-6 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-green-800 dark:text-green-400 mb-3 flex items-center">
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Compression Results
              </h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-gray-600 dark:text-gray-400">Original:</span>
                  <span className="ml-2 font-medium text-gray-900 dark:text-white">
                    {(result.originalSize / 1024 / 1024).toFixed(2)} MB
                  </span>
                </div>
                <div>
                  <span className="text-gray-600 dark:text-gray-400">Compressed:</span>
                  <span className="ml-2 font-medium text-green-600 dark:text-green-400">
                    {(result.compressedSize / 1024 / 1024).toFixed(2)} MB
                  </span>
                </div>
                <div>
                  <span className="text-gray-600 dark:text-gray-400">Reduction:</span>
                  <span className="ml-2 font-bold text-purple-600 dark:text-purple-400">
                    {result.reduction}%
                  </span>
                </div>
                <div>
                  <span className="text-gray-600 dark:text-gray-400">Quality:</span>
                  <span className="ml-2 font-medium text-gray-900 dark:text-white">
                    {result.finalQuality}%
                  </span>
                </div>
              </div>
              {compressionMode === "target" && !result.targetAchieved && (
                <p className="mt-3 text-xs text-amber-600 dark:text-amber-400">
                  ⚠️ Target size couldn't be fully achieved. This is the best compression possible without significant quality loss.
                </p>
              )}
            </div>
          )}

          {isCompressing && (
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Processing...</span>
                <span className="text-sm text-gray-500 dark:text-gray-400">{progress}%</span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                <div className="bg-purple-600 h-2 rounded-full transition-all duration-300" style={{ width: `${progress}%` }}></div>
              </div>
            </div>
          )}

          <button onClick={handleCompress} disabled={isCompressing || !file} className="w-full bg-gradient-to-r from-purple-600 to-indigo-700 hover:from-purple-700 hover:to-indigo-800 disabled:from-gray-400 disabled:to-gray-500 text-white font-bold py-4 px-6 rounded-lg transition-all duration-300 ease-in-out transform hover:scale-[1.02] disabled:hover:scale-100 disabled:cursor-not-allowed shadow-lg hover:shadow-xl">
            {isCompressing ? 'Compressing...' : 'Compress PDF'}
          </button>

          {message && (
            <div className={`mt-6 p-4 rounded-lg ${message.includes("Error") ? "bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800" : "bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800"}`}>
              <p className={`text-center font-medium ${message.includes("Error") ? "text-red-800 dark:text-red-400" : "text-green-800 dark:text-green-400"}`}>{message}</p>
            </div>
          )}
        </div>
      </main>

      <footer className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">
        <p>PDF Workspace — Fast, secure, and easy to use</p>
      </footer>
    </div>
  )
}
