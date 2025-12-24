"use client"

import React, { useEffect, useState } from "react"
import { ThemeToggle } from "../../components/theme-toggle"

export default function PdfToWordPage() {
  const [file, setFile] = useState(null)
  const [isConverting, setIsConverting] = useState(false)
  const [message, setMessage] = useState("")
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState(null)
  const [dragActive, setDragActive] = useState(false)

  const handleFileChange = (e) => setFile(e.target.files?.[0] ?? null)
  const [serverProcessing, setServerProcessing] = useState(false)
  const handleDrop = (e) => { e.preventDefault(); e.stopPropagation(); setDragActive(false); const dt = e.dataTransfer; if (dt && dt.files && dt.files.length) setFile(Array.from(dt.files).find(f => f.name.toLowerCase().endsWith('.pdf'))) }
  const handleDragOver = (e) => { e.preventDefault(); e.stopPropagation() }
  const handleDragEnter = (e) => { e.preventDefault(); e.stopPropagation(); setDragActive(true) }
  const handleDragLeave = (e) => { e.preventDefault(); e.stopPropagation(); setDragActive(false) }

  const handleConvert = async () => {
    if (!file) { setMessage('Please select a PDF file'); return }
    let progressInterval = null
    let currentProgress = 5
    const startProgress = () => {
      console.debug('[pdf->word] startProgress()')
      progressInterval = setInterval(() => {
        currentProgress += Math.random() * 4
        if (currentProgress > 85) currentProgress = 85
        setProgress(Math.round(currentProgress))
      }, 400)
    }

    setIsConverting(true); setMessage(''); setResult(null); setProgress(5)
    console.debug('[pdf->word] start convert', file?.name, file?.size)
    startProgress()

    try {
    const formData = new FormData(); formData.append('file', file)
    setProgress(20)
    // Use XMLHttpRequest for accurate upload/download progress
    const xhr = new XMLHttpRequest()
    xhr.open('POST', 'http://139.59.8.58/api/convert/pdf', true)
    xhr.responseType = 'blob'
    xhr.timeout = 120000

    // Upload progress 0..50
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) {
        const pct = Math.round((ev.loaded / ev.total) * 50)
        setProgress(pct)
        console.debug('[pdf->word] upload progress', ev.loaded, ev.total, pct)
      }
    }
    xhr.upload.onloadend = () => { setProgress(55); setServerProcessing(true) }

    // Download progress 60..100
    xhr.onprogress = (ev) => {
      if (ev.lengthComputable) {
        const pct = 60 + Math.round((ev.loaded / ev.total) * 40)
        setProgress(pct)
      }
    }

    xhr.onload = () => {
      try {
        if (xhr.status === 200) {
          const blob = xhr.response
          const fileSize = blob.size
          const execMode = xhr.getResponseHeader('X-Exec-Mode') || 'thread'
          const processTime = xhr.getResponseHeader('X-Process-Time') || '0'
          const converter = xhr.getResponseHeader('X-Converter') || 'unknown'
          const name = file.name.replace(/\.pdf$/i, '') + '.docx'
          setResult({ pdfSize: file.size, docxSize: fileSize, execMode, processTime, converter })

          setProgress(100); setMessage('Conversion complete, download started.'); setServerProcessing(false)
          const url = window.URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url; a.download = name; document.body.appendChild(a); a.click(); window.URL.revokeObjectURL(url); document.body.removeChild(a)
          if (progressInterval) clearInterval(progressInterval)
          setIsConverting(false)
          setTimeout(() => setProgress(0), 2000)
        } else {
          setMessage(`Error: ${xhr.status}`)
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
    xhr.send(formData)
    } catch (err) {
      setMessage(`Error: ${err.message}`)
      setProgress(0)
      setServerProcessing(false)
      if (progressInterval) clearInterval(progressInterval)
      setIsConverting(false)
    }
  }

  useEffect(() => { let mounted = true; (async () => { try { await fetch('http://139.59.8.58/api/health') } catch (e) {} })(); return () => { mounted = false } }, [])

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-amber-50 to-yellow-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 transition-all duration-500">
      <header className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg shadow-lg border-b border-gray-200/50 dark:border-gray-700/50 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-4">
            <a href="/" className="flex items-center space-x-2 text-gray-600 dark:text-gray-300 hover:text-orange-600 dark:hover:text-orange-400 transition-colors"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg><span className="font-medium">Back</span></a>
            <div className="h-6 w-px bg-gray-300 dark:bg-gray-600" />
            <div className="flex items-center space-x-3"><div className="w-8 h-8 bg-gradient-to-r from-orange-600 to-amber-600 rounded-lg flex items-center justify-center"><svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v8m4-4H8" /></svg></div><h1 className="text-xl font-bold text-gray-900 dark:text-white">PDF Workspace - PDF → Word</h1></div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-12">
        <div className="text-center mb-8"><p className="text-gray-600 dark:text-gray-400 text-lg">Convert a PDF to Word (docx). This is best-effort; scanned PDFs without OCR may become images in the DOCX.</p></div>

        <div className="max-w-2xl mx-auto bg-white dark:bg-gray-800 rounded-xl shadow-xl p-8 border border-gray-100 dark:border-gray-700">
          <div className="flex items-center mb-6"><div className="w-12 h-12 bg-orange-100 dark:bg-orange-900 rounded-lg flex items-center justify-center mr-4"><svg className="w-6 h-6 text-orange-600 dark:text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7h18M3 12h18M3 17h18" /></svg></div><div><h2 className="text-2xl font-bold text-gray-900 dark:text-white">Convert PDF to Word</h2><p className="text-gray-600 dark:text-gray-400">Upload a PDF and receive a Word document (best-effort conversion).</p></div></div>

          <div className={`border-2 border-dashed ${dragActive ? 'border-orange-400 dark:border-orange-500 bg-orange-50/50' : 'border-gray-300 dark:border-gray-600'} rounded-lg p-8 text-center transition-colors mb-6`} onDrop={handleDrop} onDragOver={handleDragOver} onDragEnter={handleDragEnter} onDragLeave={handleDragLeave}>
            <input type="file" accept=".pdf" onChange={handleFileChange} id="pdf-file-upload" className="hidden" />
            <label htmlFor="pdf-file-upload" className="cursor-pointer"><svg className="w-12 h-12 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7h18M3 12h18M3 17h18" /></svg><p className="text-lg font-medium text-gray-900 dark:text-white mb-2">Drop a PDF here or click to browse</p><p className="text-sm text-gray-500 dark:text-gray-400">PDF will be converted into a DOCX file.</p></label>
          </div>

          {file && <div className="mb-6"><h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Selected file</h3><div className="flex items-center justify-between bg-gray-50 dark:bg-gray-700 rounded-lg p-3"><div className="flex items-center"><svg className="w-5 h-5 text-orange-500 mr-3" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M2 4.5A1.5 1.5 0 013.5 3h4.086a1.5 1.5 0 011.06.44L11 4.91a1.5 1.5 0 001.06.44H16.5A1.5 1.5 0 0118 7v6a1.5 1.5 0 01-1.5 1.5H3.5A1.5 1.5 0 012 13V4.5z" clipRule="evenodd" /></svg><span className="text-sm font-medium text-gray-900 dark:text-white truncate">{file.name}</span></div><span className="text-xs text-gray-500 dark:text-gray-400">{(file.size/1024/1024).toFixed(2)} MB</span></div></div>}

          {isConverting && <div className="mb-6"><div className="flex items-center justify-between mb-2"><div className="flex items-center gap-2"><span className="text-sm font-medium text-gray-700 dark:text-gray-300">Processing...</span>{serverProcessing && (<span className="inline-flex items-center text-xs text-gray-500 dark:text-gray-400"><svg className="animate-spin h-4 w-4 text-gray-600 mr-1" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path></svg><span>Server-side conversion...</span></span>)}</div><span className="text-sm text-gray-500 dark:text-gray-400">{progress}%</span></div><div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2"><div className="bg-orange-600 h-2 rounded-full transition-all duration-300" style={{ width: `${progress}%` }}></div></div></div>}

          <button onClick={handleConvert} disabled={!file || isConverting} className="w-full bg-gradient-to-r from-orange-600 to-amber-700 text-white py-3 rounded-lg font-bold">{isConverting ? 'Converting...' : 'Convert to Word'}</button>

          {message && <div className={`mt-6 p-4 rounded-lg ${message.includes('Error') ? 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800' : 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800'}`}><p className={`text-center font-medium ${message.includes('Error') ? 'text-red-800 dark:text-red-400' : 'text-green-800 dark:text-green-400'}`}>{message}</p></div>}

          {result && <div className="mb-6 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4"><h3 className="text-sm font-semibold text-green-800 dark:text-green-400 mb-3">Conversion Results</h3><div className="grid grid-cols-2 gap-4 text-sm"><div><span className="text-gray-600 dark:text-gray-400">PDF Size:</span><span className="ml-2 font-medium text-gray-900 dark:text-white">{(result.pdfSize / 1024 / 1024).toFixed(2)} MB</span></div><div><span className="text-gray-600 dark:text-gray-400">DOCX Size:</span><span className="ml-2 font-medium text-green-600 dark:text-green-400">{(result.docxSize / 1024 / 1024).toFixed(2)} MB</span></div><div><span className="text-gray-600 dark:text-gray-400">Reduction:</span><span className="ml-2 font-bold text-purple-600 dark:text-purple-400">{result.reduction}%</span></div><div><span className="text-gray-600 dark:text-gray-400">Converter:</span><span className="ml-2 font-medium text-gray-900 dark:text-white">{result.converter}</span></div></div></div>}
        </div>
      </main>

      <footer className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">PDF Workspace — Fast, secure, and easy to use</footer>
    </div>
  )
}
