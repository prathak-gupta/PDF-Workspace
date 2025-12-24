"use client"

import React, { useState, useEffect } from "react"
import { ThemeToggle } from "../../components/theme-toggle"

export default function ExcelToPdfPage() {
  const [file, setFile] = useState(null)
  const [isConverting, setIsConverting] = useState(false)
  const [message, setMessage] = useState("")
  const [progress, setProgress] = useState(0)
  const [serverProcessing, setServerProcessing] = useState(false)
  const [dragActive, setDragActive] = useState(false)
  const [result, setResult] = useState(null)

  const handleFileChange = (e) => setFile(e.target.files?.[0] ?? null)

  const handleDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    const dt = e.dataTransfer
    if (dt && dt.files && dt.files.length) {
      const dropped = Array.from(dt.files).find((f) => f.name.toLowerCase().match(/\.xlsx?$|\.ods$|\.csv$|\.xlsm$|\.xls$/))
      if (dropped) setFile(dropped)
    }
  }

  const handleDragOver = (e) => { e.preventDefault(); e.stopPropagation() }
  const handleDragEnter = (e) => { e.preventDefault(); e.stopPropagation(); setDragActive(true) }
  const handleDragLeave = (e) => { e.preventDefault(); e.stopPropagation(); setDragActive(false) }

  const handleConvert = async () => {
    if (!file) { setMessage("Please select an Excel file to convert."); return }

    setIsConverting(true)
    setMessage("")
    setResult(null)
    setProgress(5)

    let progressInterval = null
    let currentProgress = 5
    const startProgressSimulation = () => {
      progressInterval = setInterval(() => {
        currentProgress += Math.random() * 4
        if (currentProgress > 85) currentProgress = 85
        setProgress(Math.round(currentProgress))
      }, 400)
    }

    try {
      const formData = new FormData()
      formData.append("file", file)

      // Use XMLHttpRequest for accurate progress of both upload and download
      setProgress(20)
      startProgressSimulation()
      const xhr = new XMLHttpRequest()
      xhr.open('POST', 'http://139.59.8.58/api/convert/excel', true)
      xhr.responseType = 'blob'
      xhr.timeout = 120000 // 2 minutes

      // Upload progress: 0%..50%
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable) {
          const pct = Math.round((ev.loaded / ev.total) * 50)
          setProgress(pct)
        }
      }

      // When upload completes, we're in server conversion phase (50-60%)
      xhr.upload.onloadend = () => {
        setProgress(55)
        setServerProcessing(true)
      }

      // Download progress: 60%..100%
      xhr.onprogress = (ev) => {
        if (ev.lengthComputable) {
          const pct = 60 + Math.round((ev.loaded / ev.total) * 40)
          setProgress(pct)
          // Once download progress starts, clear serverProcessing flag
          setServerProcessing(false)
        }
      }

      xhr.onload = () => {
        try {
          if (xhr.status === 200) {
            const execMode = xhr.getResponseHeader('X-Exec-Mode') || 'thread'
            const processTime = xhr.getResponseHeader('X-Process-Time') || '0'
            const converter = xhr.getResponseHeader('X-Converter') || 'unknown'
            const blob = xhr.response
            const blobSize = blob.size
            const originalSize = (file.size || 0)
            const reduction = originalSize ? ((1 - blobSize / originalSize) * 100).toFixed(1) : '0'

            setResult({ originalSize, pdfSize: blobSize, reduction, execMode, processTime, converter })

            const url = window.URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = `${file.name.replace(/\.[^.]+$/, '')}.pdf`
            document.body.appendChild(a)
            a.click()
            window.URL.revokeObjectURL(url)
            document.body.removeChild(a)

            if (progressInterval) clearInterval(progressInterval)
            setServerProcessing(false)
            setIsConverting(false)
            setProgress(100)
            setMessage('Conversion completed. Download started.')
          } else {
            xhr.getResponseHeader && xhr.response && setMessage(`Error: ${xhr.status}`)
            setProgress(0)
            setServerProcessing(false)
            if (progressInterval) clearInterval(progressInterval)
            setIsConverting(false)
          }
        } catch (err) {
          setMessage(`Error: ${err.message}`)
          setProgress(0)
          setServerProcessing(false)
          if (progressInterval) clearInterval(progressInterval)
          setIsConverting(false)
        }
      }

      xhr.onerror = () => {
        setMessage('Error: Network error')
        setProgress(0)
        setServerProcessing(false)
        if (progressInterval) clearInterval(progressInterval)
        setIsConverting(false)
      }
      xhr.ontimeout = () => {
        setMessage('Error: request timed out')
        setProgress(0)
        setServerProcessing(false)
        if (progressInterval) clearInterval(progressInterval)
        setIsConverting(false)
      }

      // Send
      xhr.send(formData)
    } catch (err) {
      setMessage(`Error: ${err.message}`)
      setProgress(0)
      setServerProcessing(false)
      if (progressInterval) clearInterval(progressInterval)
      setIsConverting(false)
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
    <div className="min-h-screen bg-gradient-to-br from-teal-50 via-cyan-50 to-blue-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 transition-all duration-500">
      <header className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg shadow-lg border-b border-gray-200/50 dark:border-gray-700/50 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-4">
            <a href="/" className="flex items-center space-x-2 text-gray-600 dark:text-gray-300 hover:text-teal-600 dark:hover:text-teal-400 transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
              <span className="font-medium">Back</span>
            </a>
            <div className="h-6 w-px bg-gray-300 dark:bg-gray-600"></div>
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-gradient-to-r from-teal-600 to-cyan-600 rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 4V2a1 1 0 011-1h8a1 1 0 011 1v2m-9 0h10m-9 0V1m10 3V1m0 3l1 1v16a2 2 0 01-2 2H6a2 2 0 01-2-2V5l1-1z" /></svg>
              </div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">PDF Workspace - Excel → PDF</h1>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-12">
        <div className="text-center mb-8">
          <p className="text-gray-600 dark:text-gray-400 text-lg">Convert Excel spreadsheets to PDF quickly and reliably</p>
        </div>

        <div className="max-w-2xl mx-auto bg-white dark:bg-gray-800 rounded-xl shadow-xl p-8 border border-gray-100 dark:border-gray-700">
          <div className="flex items-center mb-6">
            <div className="w-12 h-12 bg-teal-100 dark:bg-teal-900 rounded-lg flex items-center justify-center mr-4">
              <svg className="w-6 h-6 text-teal-600 dark:text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v8m4-4H8" /></svg>
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Convert Excel to PDF</h2>
              <p className="text-gray-600 dark:text-gray-400">Upload an Excel spreadsheet and download a PDF version.</p>
            </div>
          </div>

          <div className={`border-2 border-dashed ${dragActive ? 'border-teal-400 dark:border-teal-500 bg-teal-50/50' : 'border-gray-300 dark:border-gray-600'} rounded-lg p-8 text-center transition-colors mb-6`} onDrop={handleDrop} onDragOver={handleDragOver} onDragEnter={handleDragEnter} onDragLeave={handleDragLeave}>
            <input type="file" accept=".xls,.xlsx,.ods,.csv,.xlsm" onChange={handleFileChange} id="excel-file-upload" className="hidden" />
            <label htmlFor="excel-file-upload" className="cursor-pointer">
              <svg className="w-12 h-12 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7h18M3 12h18M3 17h18" /></svg>
              <p className="text-lg font-medium text-gray-900 dark:text-white mb-2">Drop an Excel file here or click to browse</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">Upload a .xls, .xlsx, .ods, or .csv to convert to PDF</p>
            </label>
          </div>

          {file && (
            <div className="mb-6">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Selected file</h3>
              <div className="flex items-center justify-between bg-gray-50 dark:bg-gray-700 rounded-lg p-3">
                <div className="flex items-center">
                  <svg className="w-5 h-5 text-blue-500 mr-3" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M2 4.5A1.5 1.5 0 013.5 3h4.086a1.5 1.5 0 011.06.44L11 4.91a1.5 1.5 0 001.06.44H16.5A1.5 1.5 0 0118 7v6a1.5 1.5 0 01-1.5 1.5H3.5A1.5 1.5 0 012 13V4.5z" clipRule="evenodd" /></svg>
                  <span className="text-sm font-medium text-gray-900 dark:text-white truncate">{file.name}</span>
                </div>
                <span className="text-xs text-gray-500 dark:text-gray-400">{(file.size / 1024 / 1024).toFixed(2)} MB</span>
              </div>
            </div>
          )}

          {isConverting && (
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Processing...</span>
                  {serverProcessing && (
                    <span className="inline-flex items-center text-xs text-gray-500 dark:text-gray-400">
                      <svg className="animate-spin h-4 w-4 text-gray-600 mr-1" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path></svg>
                      <span>Server-side conversion...</span>
                    </span>
                  )}
                </div>
                <span className="text-sm text-gray-500 dark:text-gray-400">{progress}%</span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                <div className="bg-teal-600 h-2 rounded-full transition-all duration-300" style={{ width: `${progress}%` }}></div>
              </div>
            </div>
          )}

          <button onClick={handleConvert} disabled={isConverting || !file} className="w-full bg-gradient-to-r from-teal-600 to-cyan-700 hover:from-teal-700 hover:to-cyan-800 disabled:from-gray-400 disabled:to-gray-500 text-white font-bold py-4 px-6 rounded-lg transition-all duration-300 ease-in-out transform hover:scale-[1.02] disabled:hover:scale-100 disabled:cursor-not-allowed shadow-lg hover:shadow-xl">
            {isConverting ? 'Converting...' : 'Convert to PDF'}
          </button>

          {message && (
            <div className={`mt-6 p-4 rounded-lg ${message.includes("Error") ? "bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800" : "bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800"}`}>
              <p className={`text-center font-medium ${message.includes("Error") ? "text-red-800 dark:text-red-400" : "text-green-800 dark:text-green-400"}`}>{message}</p>
            </div>
          )}

          {result && (
            <div className="mb-6 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-green-800 dark:text-green-400 mb-3 flex items-center">
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                Conversion Results
              </h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-gray-600 dark:text-gray-400">Original:</span>
                  <span className="ml-2 font-medium text-gray-900 dark:text-white">{(result.originalSize/1024/1024).toFixed(2)} MB</span>
                </div>
                <div>
                  <span className="text-gray-600 dark:text-gray-400">PDF:</span>
                  <span className="ml-2 font-medium text-green-600 dark:text-green-400">{(result.pdfSize/1024/1024).toFixed(2)} MB</span>
                </div>
                <div>
                  <span className="text-gray-600 dark:text-gray-400">Reduction:</span>
                  <span className="ml-2 font-bold text-purple-600 dark:text-purple-400">{result.reduction}%</span>
                </div>
                <div>
                  <span className="text-gray-600 dark:text-gray-400">Process Time:</span>
                  <span className="ml-2 font-medium text-gray-900 dark:text-white">{result.processTime}s</span>
                </div>
                <div>
                  <span className="text-gray-600 dark:text-gray-400">Converter:</span>
                  <span className="ml-2 font-medium text-gray-900 dark:text-white">{result.converter}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">PDF Workspace — Fast, secure, and easy to use</footer>
    </div>
  )
}
