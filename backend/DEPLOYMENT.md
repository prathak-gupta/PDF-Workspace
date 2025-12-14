# Deployment Guide for DigitalOcean (Ubuntu)

## Changes Made for Ubuntu Compatibility

✅ **Primary converter**: LibreOffice (works on Ubuntu and Windows)
✅ **Windows fallback**: docx2pdf and pywin32 (for local development only)

**Important**: On Ubuntu deployment, LibreOffice will be used. The Windows-specific fallbacks won't be installed on Ubuntu since they're platform-specific dependencies.

## Prerequisites for Ubuntu Server

Install LibreOffice on your Ubuntu server:

```bash
sudo apt-get update
sudo apt-get install -y libreoffice
```

## Installation Steps

1. Clone your repository:
```bash
git clone <your-repo-url>
cd backend
```

2. Create virtual environment:
```bash
python3 -m venv venv
source venv/bin/activate
```

3. Install dependencies:
```bash
pip install -r requirements.txt
```

4. Run the application:
```bash
uvicorn main:app --host 0.0.0.0 --port 8000
```

## Verify LibreOffice Installation

Check if LibreOffice is available:
```bash
which soffice
# or
which libreoffice
```

## Supported Conversions on Ubuntu

✅ Word to PDF (via LibreOffice)
✅ Excel to PDF (via LibreOffice)
✅ PDF to Word (via pdf2docx)
✅ PDF to Excel (via pdfplumber/tabula)
✅ All other PDF operations

## Local Windows Development

For local development on Windows, the app will automatically use:
- **docx2pdf** for Word to PDF (if LibreOffice not installed)
- **pywin32** for Excel to PDF (if LibreOffice not installed)

These dependencies are platform-specific and won't be installed on Ubuntu.

## Notes

- **Production (Ubuntu)**: Requires LibreOffice installation
- **Development (Windows)**: Works with either LibreOffice OR docx2pdf/pywin32
- The application prioritizes LibreOffice on all platforms
- Clear error messages guide installation if converters are missing
