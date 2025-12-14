from fastapi import FastAPI, UploadFile, File, HTTPException, Form
from typing import Optional
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from pypdf import PdfWriter, PdfReader
import pikepdf
from PIL import Image
import os
import tempfile
import subprocess
import shutil
from io import BytesIO
import zipfile
import logging
import warnings
import asyncio
import time
import pandas as pd
import gc

app = FastAPI()

# Configuration for large file handling
MAX_FILE_SIZE_MB = 700  # Maximum file size in MB
MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024
LARGE_FILE_THRESHOLD_MB = 50  # Use temp files for files larger than this
LARGE_FILE_THRESHOLD_BYTES = LARGE_FILE_THRESHOLD_MB * 1024 * 1024
CHUNK_SIZE = 1024 * 1024  # 1MB chunks for streaming

# Semaphore to limit concurrent CPU-bound PDF operations to number of CPUs
_pdf_worker_limit = max(1, (os.cpu_count() or 2))
pdf_semaphore = asyncio.Semaphore(_pdf_worker_limit)

# Configure basic logging
logging.basicConfig(level=logging.INFO, format='[%(asctime)s] %(levelname)s - %(message)s')

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Exec-Mode", "X-Process-Time", "X-Converter", "X-Original-Size", 
                   "X-Compressed-Size", "X-Reduction-Percent", "X-Image-Quality",
                   "X-Target-Size-KB", "X-Target-Achieved", "X-Compression-Skipped",
                   "X-Original-Filename", "Content-Disposition"]
)

# Simple request logging middleware
@app.middleware("http")
async def log_requests(request, call_next):
    logging.info(f"Incoming request: {request.method} {request.url.path} from {request.client.host}")
    try:
        response = await call_next(request)
    except Exception as e:
        logging.exception(f"Error handling request {request.method} {request.url.path}: {e}")
        raise
    logging.info(f"Responded {response.status_code} to {request.method} {request.url.path}")
    return response


async def read_file_to_tempfile(file: UploadFile, max_size: int = MAX_FILE_SIZE_BYTES) -> tuple[str, int]:
    """
    Read uploaded file to a temporary file efficiently for large files.
    Returns (temp_file_path, file_size).
    Uses chunked reading to avoid loading entire file into memory.
    """
    file_size = 0
    temp_fd, temp_path = tempfile.mkstemp(suffix=os.path.splitext(file.filename or '.tmp')[1])
    try:
        with os.fdopen(temp_fd, 'wb') as temp_file:
            while True:
                chunk = await file.read(CHUNK_SIZE)
                if not chunk:
                    break
                file_size += len(chunk)
                if file_size > max_size:
                    os.unlink(temp_path)
                    raise HTTPException(
                        status_code=413, 
                        detail=f"File too large. Maximum size is {MAX_FILE_SIZE_MB}MB"
                    )
                temp_file.write(chunk)
        return temp_path, file_size
    except HTTPException:
        raise
    except Exception as e:
        if os.path.exists(temp_path):
            os.unlink(temp_path)
        raise HTTPException(status_code=500, detail=f"Error reading uploaded file: {e}")


def cleanup_tempfile(path: str):
    """Safely clean up a temporary file."""
    try:
        if path and os.path.exists(path):
            os.unlink(path)
    except Exception as e:
        logging.warning(f"Failed to cleanup temp file {path}: {e}")


def _detect_converters() -> dict:
    """Detect which conversion tools are available on the server and return a dict."""
    import shutil
    res = {
        'tabula': False,
        'camelot': False,
        'libreoffice': False,
        'ghostscript': False,
        'java': False,
        'win32com': False,
        'pdfplumber': False,
    }
    try:
        import tabula
        res['tabula'] = True
        res['java'] = shutil.which('java') is not None
    except Exception:
        res['tabula'] = False
    try:
        import camelot
        res['camelot'] = True
        res['ghostscript'] = shutil.which('gs') is not None or shutil.which('ghostscript') is not None
    except Exception:
        res['camelot'] = False
    soffice_bin = shutil.which('soffice') or shutil.which('libreoffice')
    res['libreoffice'] = bool(soffice_bin)
    try:
        import win32com
        res['win32com'] = True
    except Exception:
        res['win32com'] = False
    try:
        import pdfplumber
        res['pdfplumber'] = True
    except Exception:
        res['pdfplumber'] = False
    try:
        from PIL import Image
        res['pillow'] = True
    except Exception:
        res['pillow'] = False
    try:
        from pypdf import PdfReader
        res['pypdf'] = True
    except Exception:
        res['pypdf'] = False
    return res


def _parts_from_bytes(contents: bytes, mode: str, every_n: Optional[int], ranges: Optional[str]) -> list:
    """Split PDF bytes into parts based on mode."""
    reader = PdfReader(BytesIO(contents))
    total_pages = len(reader.pages)
    parts = []
    
    if mode == "single":
        # Split into individual pages
        for i in range(total_pages):
            writer = PdfWriter()
            writer.add_page(reader.pages[i])
            buf = BytesIO()
            writer.write(buf)
            buf.seek(0)
            parts.append((f"page_{i+1}.pdf", buf.read(), 1))
    elif mode == "every_n" and every_n:
        # Split every N pages
        for start in range(0, total_pages, every_n):
            end = min(start + every_n, total_pages)
            writer = PdfWriter()
            for i in range(start, end):
                writer.add_page(reader.pages[i])
            buf = BytesIO()
            writer.write(buf)
            buf.seek(0)
            parts.append((f"pages_{start+1}-{end}.pdf", buf.read(), end - start))
    elif mode == "ranges" and ranges:
        # Split by custom ranges like "1-3,5,7-10"
        for part_idx, range_str in enumerate(ranges.split(',')):
            range_str = range_str.strip()
            if '-' in range_str:
                start_str, end_str = range_str.split('-')
                start = int(start_str) - 1
                end = int(end_str)
            else:
                start = int(range_str) - 1
                end = start + 1
            writer = PdfWriter()
            for i in range(start, min(end, total_pages)):
                writer.add_page(reader.pages[i])
            buf = BytesIO()
            writer.write(buf)
            buf.seek(0)
            parts.append((f"part_{part_idx+1}.pdf", buf.read(), min(end, total_pages) - start))
    
    return parts


def _compress_bytes(contents: bytes, quality: int, dpi: int = 150) -> str:
    """Compress PDF with given image quality and DPI. Returns path to compressed file.
    
    Fast approach: Uses pikepdf to recompress JPEG images in-place.
    """
    with tempfile.NamedTemporaryFile(suffix='.pdf', delete=False) as tmp_in:
        tmp_in.write(contents)
        tmp_in_path = tmp_in.name
    
    out_path = tempfile.mktemp(suffix='.pdf')
    
    try:
        with pikepdf.open(tmp_in_path) as pdf:
            # Process images in the PDF
            for page in pdf.pages:
                if '/Resources' in page and '/XObject' in page['/Resources']:
                    xobjects = page['/Resources']['/XObject']
                    for key in list(xobjects.keys()):
                        try:
                            xobj = xobjects[key]
                            if xobj.get('/Subtype') == '/Image':
                                width = int(xobj.get('/Width', 0))
                                height = int(xobj.get('/Height', 0))
                                
                                if width > 0 and height > 0:
                                    # Try to extract and recompress the image
                                    try:
                                        # Use pikepdf's PdfImage for safe extraction
                                        pdfimage = pikepdf.PdfImage(xobj)
                                        pil_image = pdfimage.as_pil_image()
                                        
                                        # Calculate new size based on quality
                                        scale = max(0.3, quality / 100.0)
                                        new_w = max(50, int(width * scale))
                                        new_h = max(50, int(height * scale))
                                        
                                        if new_w < width or new_h < height:
                                            pil_image = pil_image.resize((new_w, new_h), Image.Resampling.LANCZOS)
                                        
                                        # Convert to RGB if needed
                                        if pil_image.mode in ('RGBA', 'P', 'LA'):
                                            background = Image.new('RGB', pil_image.size, (255, 255, 255))
                                            if pil_image.mode == 'P':
                                                pil_image = pil_image.convert('RGBA')
                                            background.paste(pil_image, mask=pil_image.split()[-1] if pil_image.mode in ('RGBA', 'LA') else None)
                                            pil_image = background
                                        elif pil_image.mode not in ('RGB', 'L'):
                                            pil_image = pil_image.convert('RGB')
                                        
                                        # Compress to JPEG
                                        img_buffer = BytesIO()
                                        pil_image.save(img_buffer, format='JPEG', quality=quality, optimize=True)
                                        img_buffer.seek(0)
                                        new_data = img_buffer.read()
                                        
                                        # Replace image data
                                        xobj.write(new_data, filter=pikepdf.Name('/DCTDecode'))
                                        xobj['/Width'] = new_w if new_w < width else width
                                        xobj['/Height'] = new_h if new_h < height else height
                                        xobj['/ColorSpace'] = pikepdf.Name('/DeviceRGB') if pil_image.mode == 'RGB' else pikepdf.Name('/DeviceGray')
                                        xobj['/BitsPerComponent'] = 8
                                        
                                    except Exception as img_err:
                                        logging.debug(f"Could not process image: {img_err}")
                                        pass
                        except Exception:
                            pass
            
            # Remove metadata
            if '/Metadata' in pdf.Root:
                del pdf.Root['/Metadata']
            
            pdf.save(out_path, linearize=True, compress_streams=True)
            
    except Exception as e:
        logging.warning(f"Compression failed, copying original: {e}")
        import shutil
        shutil.copy(tmp_in_path, out_path)
    finally:
        try:
            os.unlink(tmp_in_path)
        except Exception:
            pass
    
    return out_path


def _compress_to_target_size(contents: bytes, target_size_kb: int, min_quality: int = 10) -> tuple:
    """Compress PDF to reach a target file size - FAST version with fewer iterations."""
    target_bytes = target_size_kb * 1024
    original_size = len(contents)
    
    # If already under target, return original
    if original_size <= target_bytes:
        out_path = tempfile.mktemp(suffix='.pdf')
        with open(out_path, 'wb') as f:
            f.write(contents)
        return (out_path, 100, True)
    
    # Estimate starting quality based on how much we need to compress
    compression_ratio = target_bytes / original_size
    estimated_quality = max(min_quality, min(80, int(compression_ratio * 100)))
    
    # Try just 3-4 quality levels for speed
    quality_levels = [
        max(estimated_quality, 60),
        max(estimated_quality - 20, 40),
        max(estimated_quality - 40, 20),
        min_quality
    ]
    # Remove duplicates and sort descending
    quality_levels = sorted(list(set(quality_levels)), reverse=True)
    
    best_path = None
    best_quality = 100
    best_size = original_size
    
    for quality in quality_levels:
        path = _compress_bytes(contents, quality)
        size = os.path.getsize(path)
        
        logging.info(f"Compression: quality={quality}, size={size/1024:.1f}KB, target={target_size_kb}KB")
        
        # Clean up previous
        if best_path and best_path != path:
            try:
                os.unlink(best_path)
            except:
                pass
        
        best_path = path
        best_quality = quality
        best_size = size
        
        if size <= target_bytes:
            return (path, quality, True)
    
    return (best_path, best_quality, best_size <= target_bytes)


def _word_to_pdf_bytes(contents: bytes, filename: str) -> tuple:
    """Convert Word document to PDF. Returns (output_path, converter_used)."""
    import shutil
    
    with tempfile.NamedTemporaryFile(suffix=os.path.splitext(filename)[1], delete=False) as tmp_in:
        tmp_in.write(contents)
        tmp_in_path = tmp_in.name
    
    out_dir = tempfile.mkdtemp()
    out_path = os.path.join(out_dir, os.path.splitext(os.path.basename(filename))[0] + '.pdf')
    
    # Try LibreOffice first
    soffice = shutil.which('soffice') or shutil.which('libreoffice')
    if soffice:
        try:
            subprocess.run([
                soffice, '--headless', '--convert-to', 'pdf',
                '--outdir', out_dir, tmp_in_path
            ], check=True, timeout=120)
            converted = os.path.join(out_dir, os.path.splitext(os.path.basename(tmp_in_path))[0] + '.pdf')
            if os.path.exists(converted):
                os.rename(converted, out_path)
                os.unlink(tmp_in_path)
                return (out_path, 'libreoffice')
        except Exception:
            pass
    
    # Fallback to docx2pdf on Windows (for local development)
    try:
        import docx2pdf
        docx2pdf.convert(tmp_in_path, out_path)
        os.unlink(tmp_in_path)
        return (out_path, 'docx2pdf')
    except ImportError:
        os.unlink(tmp_in_path)
        raise ValueError("Word to PDF conversion failed: LibreOffice not found. Install LibreOffice or docx2pdf (Windows only).")
    except Exception as e:
        os.unlink(tmp_in_path)
        raise ValueError(f"Word to PDF conversion failed: {e}")


def _pdf_to_word_bytes(contents: bytes, filename: str) -> tuple:
    """Convert PDF to Word document. Returns (output_path, converter_used)."""
    with tempfile.NamedTemporaryFile(suffix='.pdf', delete=False) as tmp_in:
        tmp_in.write(contents)
        tmp_in_path = tmp_in.name
    
    out_path = tempfile.mktemp(suffix='.docx')
    
    # Try pdf2docx
    try:
        from pdf2docx import Converter
        cv = Converter(tmp_in_path)
        cv.convert(out_path)
        cv.close()
        os.unlink(tmp_in_path)
        return (out_path, 'pdf2docx')
    except Exception as e:
        os.unlink(tmp_in_path)
        raise ValueError(f"PDF to Word conversion failed: {e}")


def _excel_to_pdf_bytes(contents: bytes, filename: str) -> tuple:
    """Convert Excel to PDF. Returns (output_path, converter_used).
    
    Uses multiple conversion methods:
    1. LibreOffice - Best quality, preserves formatting
    2. win32com (Windows only) - Good quality with Excel
    3. Pandas + ReportLab fallback - Basic table rendering
    """
    import shutil
    
    ext = os.path.splitext(filename)[1]
    with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp_in:
        tmp_in.write(contents)
        tmp_in_path = tmp_in.name
    
    out_dir = tempfile.mkdtemp()
    out_path = os.path.join(out_dir, os.path.splitext(os.path.basename(filename))[0] + '.pdf')
    
    # Try LibreOffice first
    soffice = shutil.which('soffice') or shutil.which('libreoffice')
    if soffice:
        try:
            subprocess.run([
                soffice, '--headless', '--convert-to', 'pdf',
                '--outdir', out_dir, tmp_in_path
            ], check=True, timeout=120)
            converted = os.path.join(out_dir, os.path.splitext(os.path.basename(tmp_in_path))[0] + '.pdf')
            if os.path.exists(converted):
                os.rename(converted, out_path)
                os.unlink(tmp_in_path)
                return (out_path, 'libreoffice')
        except Exception as e:
            logging.warning(f"LibreOffice conversion failed: {e}")
    
    # Fallback to win32com on Windows
    try:
        import win32com.client
        excel = win32com.client.Dispatch("Excel.Application")
        excel.Visible = False
        excel.DisplayAlerts = False
        wb = excel.Workbooks.Open(os.path.abspath(tmp_in_path))
        wb.ExportAsFixedFormat(0, os.path.abspath(out_path))  # 0 = PDF
        wb.Close(False)
        excel.Quit()
        os.unlink(tmp_in_path)
        return (out_path, 'win32com')
    except ImportError:
        logging.info("win32com not available, trying pandas fallback")
    except Exception as e:
        logging.warning(f"win32com conversion failed: {e}")
    
    # Fallback using pandas + reportlab for basic table rendering
    try:
        from reportlab.lib.pagesizes import letter, landscape
        from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
        from reportlab.lib.styles import getSampleStyleSheet
        from reportlab.lib import colors
        
        # Read Excel file with pandas
        xls = pd.ExcelFile(tmp_in_path)
        
        # Create PDF document
        doc = SimpleDocTemplate(out_path, pagesize=landscape(letter),
                               leftMargin=30, rightMargin=30, topMargin=30, bottomMargin=30)
        elements = []
        styles = getSampleStyleSheet()
        
        for sheet_name in xls.sheet_names:
            df = pd.read_excel(xls, sheet_name=sheet_name)
            
            # Add sheet title
            elements.append(Paragraph(f"Sheet: {sheet_name}", styles['Heading2']))
            elements.append(Spacer(1, 12))
            
            if not df.empty:
                # Convert DataFrame to table data
                table_data = [df.columns.tolist()] + df.fillna('').astype(str).values.tolist()
                
                # Truncate cells if too long
                for row_idx, row in enumerate(table_data):
                    for col_idx, cell in enumerate(row):
                        if len(str(cell)) > 50:
                            table_data[row_idx][col_idx] = str(cell)[:47] + '...'
                
                # Create table
                table = Table(table_data, repeatRows=1)
                table.setStyle(TableStyle([
                    ('BACKGROUND', (0, 0), (-1, 0), colors.grey),
                    ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
                    ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
                    ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                    ('FONTSIZE', (0, 0), (-1, 0), 10),
                    ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
                    ('BACKGROUND', (0, 1), (-1, -1), colors.white),
                    ('TEXTCOLOR', (0, 1), (-1, -1), colors.black),
                    ('FONTNAME', (0, 1), (-1, -1), 'Helvetica'),
                    ('FONTSIZE', (0, 1), (-1, -1), 8),
                    ('GRID', (0, 0), (-1, -1), 1, colors.black),
                    ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                ]))
                elements.append(table)
            else:
                elements.append(Paragraph("(Empty sheet)", styles['Normal']))
            
            elements.append(Spacer(1, 24))
        
        doc.build(elements)
        os.unlink(tmp_in_path)
        return (out_path, 'reportlab')
        
    except Exception as e:
        logging.error(f"Reportlab fallback failed: {e}")
        os.unlink(tmp_in_path)
        raise ValueError(f"Excel to PDF conversion failed. No converter available: {e}")

import tempfile
import os
import shutil
import logging
import warnings
import pandas as pd
import re



def _pdf_to_excel_bytes(contents: bytes, filename: str) -> tuple:
    """Convert PDF to Excel with improved accuracy. Returns (output_path, converter_used).
    
    This function uses multiple extraction methods:
    1. pdfplumber - Best for clean tables with clear borders
    2. tabula-py - Good for tables without explicit borders
    3. camelot - Accurate but requires Ghostscript
    4. Text extraction fallback - For PDFs without tables
    """
    with tempfile.NamedTemporaryFile(suffix='.pdf', delete=False) as tmp_in:
        tmp_in.write(contents)
        tmp_in_path = tmp_in.name
    
    out_path = tempfile.mktemp(suffix='.xlsx')
    all_tables = []
    converter_used = 'none'
    
    # Try pdfplumber first (most reliable for bordered tables)
    try:
        import pdfplumber
        all_rows = []
        headers = None
        
        with pdfplumber.open(tmp_in_path) as pdf:
            for page_num, page in enumerate(pdf.pages):
                # Try strict line detection first
                tables = page.extract_tables({
                    "vertical_strategy": "lines_strict",
                    "horizontal_strategy": "lines_strict",
                    "min_words_vertical": 1,
                    "text_tolerance": 3,
                })
                
                # Fallback to text-based detection if no tables found
                if not tables:
                    tables = page.extract_tables({
                        "vertical_strategy": "text",
                        "horizontal_strategy": "text",
                        "text_x_tolerance": 3,
                        "text_y_tolerance": 3,
                    })
                
                for table_idx, table in enumerate(tables):
                    if not table or len(table) == 0:
                        continue
                    
                    # Clean up table data
                    cleaned_rows = []
                    for row_idx, row in enumerate(table):
                        if not row:
                            continue
                        
                        cleaned_row = []
                        for cell in row:
                            if cell is None:
                                cleaned_row.append('')
                            else:
                                cell_text = ' '.join(str(cell).split())
                                
                                # Skip splitting logic for first row (likely headers)
                                # Only split data rows
                                if row_idx == 0:
                                    cleaned_row.append(cell_text)
                                    continue
                                
                                # Try to split merged cells (e.g., "1Dulce" -> "1", "Dulce")
                                # Look for patterns like number+text or text+number without space
                                if cell_text and len(cell_text) > 1:
                                    # Pattern: starts with digit(s) followed by letter (e.g., "1Dulce")
                                    match = re.match(r'^(\d+)([A-Za-z].*)$', cell_text)
                                    if match:
                                        # Split into separate cells
                                        cleaned_row.append(match.group(1))
                                        cleaned_row.append(match.group(2))
                                        continue
                                    
                                    # Pattern: Age+Date merged (e.g., "3215/10/2017" -> "32" + "15/10/2017")
                                    # Look for 2-3 digits followed by date pattern
                                    match = re.match(r'^(\d{2,3})(\d{2}/\d{2}/\d{4})$', cell_text)
                                    if match:
                                        cleaned_row.append(match.group(1))
                                        cleaned_row.append(match.group(2))
                                        continue
                                    
                                    # Pattern: ends with digit(s) preceded by letter (e.g., "Age32")
                                    match = re.match(r'^([A-Za-z].*?)(\d+)$', cell_text)
                                    if match:
                                        # Check if this looks like merged age/date (number at end)
                                        text_part = match.group(1)
                                        num_part = match.group(2)
                                        # Only split if number part looks like age (1-3 digits) or date component
                                        if len(num_part) <= 3 or len(num_part) >= 8:
                                            cleaned_row.append(text_part)
                                            cleaned_row.append(num_part)
                                            continue
                                
                                cleaned_row.append(cell_text)
                        
                        # Skip completely empty rows
                        if any(cell for cell in cleaned_row):
                            cleaned_rows.append(cleaned_row)
                    
                    if not cleaned_rows:
                        continue
                    
                    # Normalize column count BEFORE using as headers
                    max_cols = max(len(r) for r in cleaned_rows)
                    for r in cleaned_rows:
                        while len(r) < max_cols:
                            r.append('')
                    
                    # Handle headers on first page/table
                    if page_num == 0 and table_idx == 0 and len(cleaned_rows) > 1:
                        first_row = cleaned_rows[0]
                        # Check if first row looks like headers
                        is_header = True
                        non_empty = [cell for cell in first_row if cell.strip()]
                        if non_empty:
                            for cell in non_empty:
                                cell_str = str(cell).strip()
                                if len(cell_str) > 100:
                                    is_header = False
                                    break
                                clean = cell_str.replace('.', '').replace(',', '').replace('-', '').replace('$', '').strip()
                                if clean and clean.replace('%', '').isdigit():
                                    is_header = False
                                    break
                        
                        if is_header:
                            # Process first row as headers and split ONLY truly merged headers
                            split_headers = []
                            
                            # Common multi-word column names that should NOT be split
                            keep_together = [
                                'first name', 'last name', 'full name', 'middle name',
                                'phone number', 'email address', 'street address',
                                'zip code', 'postal code', 'birth date', 'hire date',
                                'start date', 'end date', 'order date', 'ship date',
                                'social security', 'employee id', 'customer id',
                                'product name', 'company name', 'account number'
                            ]
                            
                            for col_idx, cell in enumerate(cleaned_rows[0]):
                                cell_str = str(cell).strip()
                                cell_lower = cell_str.lower()
                                
                                # Check if this is a known multi-word column that should stay together
                                if cell_lower in keep_together:
                                    split_headers.append(cell_str)
                                else:
                                    words = cell_str.split()
                                    
                                    # Only split if we have exactly 2 words, both capitalized, 
                                    # and NOT a common paired term
                                    if len(words) == 2 and words[0] and words[1]:
                                        first_cap = words[0][0].isupper() if words[0] else False
                                        second_cap = words[1][0].isupper() if words[1] else False
                                        
                                        # Check if this looks like merged unrelated columns
                                        # (e.g., "Country Age" but not "First Name")
                                        if first_cap and second_cap and len(words[0]) < 20 and len(words[1]) < 20:
                                            # Additional check: if words are unrelated concepts, split them
                                            # Don't split if second word is "Name", "Number", "Date", "Code", "Address"
                                            suffix_words = ['name', 'number', 'date', 'code', 'address', 'id']
                                            if words[1].lower() not in suffix_words:
                                                split_headers.append(words[0])
                                                split_headers.append(words[1])
                                            else:
                                                split_headers.append(cell_str)
                                        else:
                                            split_headers.append(cell_str)
                                    else:
                                        split_headers.append(cell_str)
                            
                            headers = split_headers
                            all_rows.extend(cleaned_rows[1:])
                        else:
                            all_rows.extend(cleaned_rows)
                    else:
                        # Skip duplicate headers on subsequent pages
                        start_idx = 0
                        if headers and len(cleaned_rows) > 0 and len(cleaned_rows[0]) == len(headers):
                            matches = sum(1 for a, b in zip(cleaned_rows[0], headers) 
                                        if str(a).strip().lower() == str(b).strip().lower())
                            if len(headers) > 0 and matches / len(headers) >= 0.8:
                                start_idx = 1
                        all_rows.extend(cleaned_rows[start_idx:])
        
        # Create single combined DataFrame - FIX COLUMN MISMATCH
        if all_rows:
            # Check if we need to split merged columns by analyzing patterns
            if headers and len(headers) > 0:
                # Analyze first few data rows to detect merged patterns
                sample_size = min(5, len(all_rows))
                
                # Check each header/column for merge patterns
                columns_to_split = []
                for col_idx in range(len(headers)):
                    merge_pattern_count = 0
                    for row in all_rows[:sample_size]:
                        if col_idx < len(row) and row[col_idx]:
                            cell = str(row[col_idx])
                            # Check if cell has number+text pattern (e.g., "1Dulce")
                            if re.match(r'^\d+[A-Za-z]', cell):
                                merge_pattern_count += 1
                            # Check if cell has text+number pattern (e.g., "Age32" or "Country25")
                            elif re.match(r'^[A-Za-z]+\d+', cell):
                                merge_pattern_count += 1
                            # Check if cell has Age+Date pattern (e.g., "3215/10/2017")
                            elif re.match(r'^\d{2,3}\d{2}/\d{2}/\d{4}$', cell):
                                merge_pattern_count += 1
                    
                    # If most samples show merge pattern, mark for splitting
                    if merge_pattern_count >= sample_size * 0.6:
                        columns_to_split.append(col_idx)
                
                # If we detected merged columns, try to split them
                if columns_to_split:
                    new_headers = []
                    new_rows = []
                    
                    # Process headers first to add missing column names
                    for col_idx, header_cell in enumerate(headers):
                        if col_idx in columns_to_split:
                            # Check what type of split is needed by looking at data
                            sample_cell = None
                            for row in all_rows[:3]:
                                if col_idx < len(row) and row[col_idx]:
                                    sample_cell = str(row[col_idx])
                                    break
                            
                            if sample_cell:
                                # If starts with number (e.g., "1Dulce"), add "No" before current header
                                if re.match(r'^\d+[A-Za-z]', sample_cell):
                                    new_headers.append('No')
                                    new_headers.append(header_cell)
                                # If Age+Date pattern (e.g., "3215/10/2017"), split Date column
                                elif re.match(r'^\d{2,3}\d{2}/\d{2}/\d{4}$', sample_cell):
                                    new_headers.append('Age')
                                    new_headers.append(header_cell)  # Keep original as Date
                                # If ends with number (e.g., "Age32"), add column after current header
                                elif re.match(r'^[A-Za-z]+\d+', sample_cell):
                                    new_headers.append(header_cell)
                                    # Try to infer what the next column should be
                                    if 'country' in header_cell.lower():
                                        new_headers.append('Age')
                                    elif 'age' in header_cell.lower():
                                        new_headers.append('Date')
                                    else:
                                        new_headers.append('Value')
                                else:
                                    new_headers.append(header_cell)
                                    new_headers.append('Extra')
                            else:
                                new_headers.append(header_cell)
                        else:
                            new_headers.append(header_cell)
                    
                    # Process data rows
                    for row in all_rows:
                        new_row = []
                        for col_idx, cell in enumerate(row):
                            if col_idx in columns_to_split and cell:
                                cell_str = str(cell)
                                # Pattern 1: Number + Text (e.g., "1Dulce")
                                match = re.match(r'^(\d+)([A-Za-z].*)$', cell_str)
                                if match:
                                    new_row.append(match.group(1))
                                    new_row.append(match.group(2))
                                # Pattern 2: Age + Date (e.g., "3215/10/2017")
                                elif re.match(r'^(\d{2,3})(\d{2}/\d{2}/\d{4})$', cell_str):
                                    match = re.match(r'^(\d{2,3})(\d{2}/\d{2}/\d{4})$', cell_str)
                                    new_row.append(match.group(1))
                                    new_row.append(match.group(2))
                                # Pattern 3: Text + Number (e.g., "Age32" or "Country25")
                                elif re.match(r'^([A-Za-z].*?)(\d+)$', cell_str):
                                    match = re.match(r'^([A-Za-z].*?)(\d+)$', cell_str)
                                    new_row.append(match.group(1))
                                    new_row.append(match.group(2))
                                else:
                                    new_row.append(cell)
                                    new_row.append('')
                            elif col_idx in columns_to_split:
                                new_row.append('')
                                new_row.append('')
                            else:
                                new_row.append(cell)
                        
                        new_rows.append(new_row)
                    
                    # Update headers and rows
                    headers = new_headers
                    all_rows = new_rows
            
            # Ensure ALL rows have the same number of columns
            if headers and all_rows:
                # Check if data rows have more columns than headers
                max_data_cols = max(len(r) for r in all_rows) if all_rows else 0
                header_cols = len(headers)
                
                # If data has more columns, add empty headers at the beginning
                if max_data_cols > header_cols:
                    num_missing = max_data_cols - header_cols
                    # Add empty headers at the start (for index/row number columns)
                    headers = [''] * num_missing + list(headers)
                    logging.info(f"Added {num_missing} empty header(s) at start. New header count: {len(headers)}")
                
                expected_cols = len(headers)
            elif headers:
                expected_cols = len(headers)
            else:
                expected_cols = max(len(r) for r in all_rows) if all_rows else 0
            
            # Normalize all rows to expected column count
            for row in all_rows:
                while len(row) < expected_cols:
                    row.append('')
                if len(row) > expected_cols:
                    row[:] = row[:expected_cols]
            
            # Now create DataFrame safely
            if headers:
                while len(headers) < expected_cols:
                    headers.append(f'Column_{len(headers)+1}')
                if len(headers) > expected_cols:
                    headers = headers[:expected_cols]
                
                df = pd.DataFrame(all_rows, columns=headers)
            else:
                df = pd.DataFrame(all_rows, columns=[f'Column_{i+1}' for i in range(expected_cols)])
            
            # Clean DataFrame efficiently
            if not df.empty:
                df = df.fillna('').astype(str)
                mask = df.apply(lambda x: x.str.strip()).ne('').any(axis=1)
                df = df[mask]
                
                if not df.empty:
                    mask = df.apply(lambda x: x.str.strip()).ne('').any(axis=0)
                    df = df.loc[:, mask]
                    df = df.reset_index(drop=True)
                    
                    if not df.empty:
                        all_tables.append((df, 'Sheet1'))
                        converter_used = 'pdfplumber'
    except Exception as e:
        logging.warning(f"pdfplumber extraction failed: {e}")
    
    # Try tabula-py if pdfplumber didn't find tables
    if not all_tables:
        try:
            if shutil.which('java'):
                import tabula
                
                try:
                    dfs = tabula.read_pdf(tmp_in_path, pages='all', multiple_tables=True, lattice=True, silent=True)
                    if dfs:
                        for i, df in enumerate(dfs):
                            if df is not None and not df.empty:
                                df = df.fillna('').astype(str)
                                mask = df.ne('').any(axis=1)
                                df = df[mask]
                                if not df.empty:
                                    mask = df.ne('').any(axis=0)
                                    df = df.loc[:, mask].reset_index(drop=True)
                                    if not df.empty:
                                        all_tables.append((df, f'Table_{i+1}'))
                        if all_tables:
                            converter_used = 'tabula'
                except Exception:
                    pass
                
                if not all_tables:
                    try:
                        dfs = tabula.read_pdf(tmp_in_path, pages='all', multiple_tables=True, stream=True, guess=True, silent=True)
                        if dfs:
                            for i, df in enumerate(dfs):
                                if df is not None and not df.empty:
                                    df = df.fillna('').astype(str)
                                    mask = df.ne('').any(axis=1)
                                    df = df[mask]
                                    if not df.empty:
                                        mask = df.ne('').any(axis=0)
                                        df = df.loc[:, mask].reset_index(drop=True)
                                        if not df.empty:
                                            all_tables.append((df, f'Table_{i+1}'))
                            if all_tables:
                                converter_used = 'tabula'
                    except Exception:
                        pass
        except Exception as e:
            logging.warning(f"tabula extraction failed: {e}")
    
    # Try camelot if still no tables
    if not all_tables:
        try:
            import camelot
            with warnings.catch_warnings():
                warnings.simplefilter("ignore")
                try:
                    tables = camelot.read_pdf(tmp_in_path, pages='1-3', flavor='lattice')
                    if tables:
                        for i, t in enumerate(tables):
                            if t.df is not None and t.df.shape[0] > 0:
                                df = t.df.fillna('').astype(str)
                                mask = df.ne('').any(axis=1)
                                df = df[mask]
                                if not df.empty:
                                    mask = df.ne('').any(axis=0)
                                    df = df.loc[:, mask].reset_index(drop=True)
                                    if not df.empty:
                                        all_tables.append((df, f'Table_{i+1}'))
                        if all_tables:
                            converter_used = 'camelot'
                except Exception:
                    pass
        except Exception as e:
            logging.warning(f"camelot extraction failed: {e}")
    
    # Fallback: Extract text
    if not all_tables:
        try:
            import pdfplumber
            text_data = []
            with pdfplumber.open(tmp_in_path) as pdf:
                for page in pdf.pages[:10]:
                    text = page.extract_text()
                    if not text:
                        continue
                    lines = text.split('\n')
                    for line in lines:
                        line = line.strip()
                        if not line:
                            continue
                        if '\t' in line:
                            parts = line.split('\t')
                        elif '  ' in line:
                            parts = re.split(r'\s{2,}', line)
                        else:
                            parts = [line]
                        parts = [p.strip() for p in parts]
                        if any(p for p in parts):
                            text_data.append(parts)
                    if len(text_data) > 100:
                        break
            
            if text_data:
                max_cols = max(len(row) for row in text_data)
                for row in text_data:
                    while len(row) < max_cols:
                        row.append('')
                    if len(row) > max_cols:
                        row[:] = row[:max_cols]
                df = pd.DataFrame(text_data, columns=[f'Column_{i+1}' for i in range(max_cols)])
                if not df.empty:
                    df = df.fillna('').astype(str)
                    mask = df.ne('').any(axis=1)
                    df = df[mask]
                    if not df.empty:
                        mask = df.ne('').any(axis=0)
                        df = df.loc[:, mask].reset_index(drop=True)
                        if not df.empty:
                            all_tables.append((df, 'ExtractedText'))
                            converter_used = 'text_extraction'
        except Exception as e:
            logging.warning(f"Text extraction fallback failed: {e}")
    
    # Clean up
    try:
        os.unlink(tmp_in_path)
    except Exception:
        pass
    
    if not all_tables:
        raise ValueError("No tables or structured data found in PDF.")
    
    # Write to Excel
    with pd.ExcelWriter(out_path, engine='openpyxl') as writer:
        sheet_names_used = set()
        for i, (df, suggested_name) in enumerate(all_tables):
            sheet_name = suggested_name if suggested_name else f'Table_{i+1}'
            sheet_name = ''.join(c for c in sheet_name if c.isalnum() or c in '_- ')[:31]
            if not sheet_name:
                sheet_name = f'Table_{i+1}'
            original_name = sheet_name
            counter = 1
            while sheet_name in sheet_names_used:
                suffix = f'_{counter}'
                sheet_name = original_name[:31-len(suffix)] + suffix
                counter += 1
            sheet_names_used.add(sheet_name)
            df.to_excel(writer, sheet_name=sheet_name, index=False)
            if df.shape[1] <= 20:
                try:
                    worksheet = writer.sheets[sheet_name]
                    for column in worksheet.columns:
                        max_length = 0
                        column_letter = column[0].column_letter
                        for cell in list(column)[:100]:
                            try:
                                cell_len = len(str(cell.value))
                                if cell_len > max_length:
                                    max_length = cell_len
                            except:
                                pass
                        adjusted_width = min(max_length + 2, 50)
                        worksheet.column_dimensions[column_letter].width = adjusted_width
                except Exception:
                    pass
    
    return (out_path, converter_used)
    
def _images_to_pdf_bytes(image_files: list) -> str:
    """Convert list of image file paths to PDF. Returns output_path."""
    images = []
    for img_path in image_files:
        img = Image.open(img_path)
        # Convert to RGB if necessary
        if img.mode != 'RGB':
            img = img.convert('RGB')
        images.append(img)
    
    if not images:
        raise ValueError("No valid images provided")
    
    out_path = tempfile.mktemp(suffix='.pdf')
    images[0].save(out_path, save_all=True, append_images=images[1:])
    
    return out_path


def _sign_pdf_bytes(pdf_path: str, signature_path: str, x: int, y: int) -> str:
    """Add signature image to PDF at specified position using pikepdf. Returns output_path."""
    # Open the PDF with pikepdf
    pdf = pikepdf.open(pdf_path)
    
    # Open and prepare the signature image
    sig_img = Image.open(signature_path)
    if sig_img.mode == 'RGBA':
        # Convert RGBA to RGB with white background for PDF compatibility
        background = Image.new('RGB', sig_img.size, (255, 255, 255))
        background.paste(sig_img, mask=sig_img.split()[3])
        sig_img = background
    elif sig_img.mode != 'RGB':
        sig_img = sig_img.convert('RGB')
    
    # Resize signature to reasonable size
    sig_width, sig_height = 150, 75
    sig_img = sig_img.resize((sig_width, sig_height), Image.Resampling.LANCZOS)
    
    # Save signature as temporary JPEG for embedding
    sig_temp = tempfile.mktemp(suffix='.jpg')
    sig_img.save(sig_temp, 'JPEG', quality=95)
    
    # Get the last page
    last_page = pdf.pages[-1]
    page_height = float(last_page.mediabox[3])
    
    # Convert y coordinate (from top) to PDF coordinate (from bottom)
    pdf_y = page_height - y - sig_height
    
    # Create a new PDF with just the signature image using reportlab
    from reportlab.pdfgen import canvas as rl_canvas
    from reportlab.lib.units import inch
    
    sig_pdf_temp = tempfile.mktemp(suffix='.pdf')
    c = rl_canvas.Canvas(sig_pdf_temp, pagesize=(float(last_page.mediabox[2]), page_height))
    c.drawImage(sig_temp, x, pdf_y, width=sig_width, height=sig_height)
    c.save()
    
    # Open the signature PDF and merge it with the last page
    sig_pdf = pikepdf.open(sig_pdf_temp)
    sig_page = sig_pdf.pages[0]
    
    # Merge the signature onto the last page
    last_page.add_overlay(sig_page)
    
    out_path = tempfile.mktemp(suffix='.pdf')
    pdf.save(out_path)
    
    # Cleanup temp files
    try:
        os.unlink(sig_temp)
        os.unlink(sig_pdf_temp)
    except:
        pass
    
    return out_path


@app.get("/health")
async def health():
    """Health check endpoint."""
    return {"status": "ok"}


@app.post("/get-pdf-pages")
async def get_pdf_pages(file: UploadFile = File(...)):
    """Get page count and thumbnails for a PDF file."""
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Uploaded file must be a PDF")
    
    try:
        import fitz  # PyMuPDF
        import base64
        
        contents = await file.read()
        
        # Open PDF
        doc = fitz.open(stream=contents, filetype="pdf")
        page_count = len(doc)
        
        # Generate thumbnails for each page
        pages = []
        for i in range(page_count):
            page = doc[i]
            # Render at low resolution for thumbnails
            mat = fitz.Matrix(0.3, 0.3)  # 30% scale
            pix = page.get_pixmap(matrix=mat, alpha=False)
            
            # Convert to JPEG
            img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
            img_buffer = BytesIO()
            img.save(img_buffer, format='JPEG', quality=70)
            img_buffer.seek(0)
            
            # Base64 encode
            b64_data = base64.b64encode(img_buffer.read()).decode('utf-8')
            pages.append({
                "pageNumber": i + 1,
                "thumbnail": f"data:image/jpeg;base64,{b64_data}",
                "width": page.rect.width,
                "height": page.rect.height
            })
        
        doc.close()
        
        return {"pageCount": page_count, "pages": pages}
        
    except Exception as e:
        logging.exception(f"Error getting PDF pages: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to process PDF: {str(e)}")


@app.post("/get-page-image")
async def get_page_image(
    file: UploadFile = File(...),
    page_number: int = Form(0),
    dpi: int = Form(150)
):
    """Get a high-resolution image of a specific PDF page for editing."""
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Uploaded file must be a PDF")
    
    try:
        import fitz  # PyMuPDF
        
        contents = await file.read()
        doc = fitz.open(stream=contents, filetype="pdf")
        
        if page_number < 0 or page_number >= len(doc):
            raise HTTPException(status_code=400, detail="Invalid page number")
        
        page = doc[page_number]
        
        # Calculate zoom factor based on DPI (default PDF is 72 DPI)
        zoom = dpi / 72
        mat = fitz.Matrix(zoom, zoom)
        pix = page.get_pixmap(matrix=mat, alpha=False)
        
        # Convert to PNG
        img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
        img_buffer = BytesIO()
        img.save(img_buffer, format='PNG')
        img_buffer.seek(0)
        
        doc.close()
        
        return StreamingResponse(
            img_buffer,
            media_type="image/png",
            headers={"Content-Disposition": f"inline; filename=page_{page_number + 1}.png"}
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logging.exception(f"Error getting page image: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get page image: {str(e)}")


@app.post("/apply-annotations")
async def apply_annotations(
    file: UploadFile = File(...),
    annotations: str = Form(...)
):
    """Apply annotations (text, highlights, drawings) to a PDF."""
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Uploaded file must be a PDF")
    
    try:
        import fitz  # PyMuPDF
        import json
        
        annotation_list = json.loads(annotations)
        contents = await file.read()
        doc = fitz.open(stream=contents, filetype="pdf")
        
        # DPI factor: the frontend renders at 150 DPI, PDF default is 72 DPI
        dpi_factor = 72 / 150
        
        for annotation in annotation_list:
            page_num = annotation.get("page", 0)
            if page_num < 0 or page_num >= len(doc):
                continue
                
            page = doc[page_num]
            ann_type = annotation.get("type")
            
            if ann_type == "text":
                # Add text annotation
                x = annotation.get("x", 0) * dpi_factor
                y = annotation.get("y", 0) * dpi_factor
                text = annotation.get("text", "")
                font_size = annotation.get("fontSize", 12) * dpi_factor
                color_hex = annotation.get("color", "#000000")
                
                # Convert hex color to RGB tuple
                color = tuple(int(color_hex[i:i+2], 16) / 255 for i in (1, 3, 5))
                
                # Get font name
                font_family = annotation.get("fontFamily", "Helvetica")
                font_map = {
                    "Helvetica": "helv",
                    "Times-Roman": "tiro",
                    "Courier": "cour"
                }
                font_name = font_map.get(font_family, "helv")
                
                # Insert text using shape
                shape = page.new_shape()
                shape.insert_text(
                    fitz.Point(x, y),
                    text,
                    fontsize=font_size,
                    fontname=font_name,
                    color=color
                )
                shape.commit()
                
            elif ann_type == "highlight":
                # Add highlight rectangle
                x = annotation.get("x", 0) * dpi_factor
                y = annotation.get("y", 0) * dpi_factor
                width = annotation.get("width", 0) * dpi_factor
                height = annotation.get("height", 0) * dpi_factor
                color_hex = annotation.get("color", "#ffff00")
                
                color = tuple(int(color_hex[i:i+2], 16) / 255 for i in (1, 3, 5))
                
                rect = fitz.Rect(x, y, x + width, y + height)
                shape = page.new_shape()
                shape.draw_rect(rect)
                shape.finish(color=color, fill=color, fill_opacity=0.4)
                shape.commit()
                
            elif ann_type == "draw":
                # Add freehand drawing
                path = annotation.get("path", [])
                if len(path) < 2:
                    continue
                    
                color_hex = annotation.get("color", "#000000")
                line_width = annotation.get("lineWidth", 2) * dpi_factor
                
                color = tuple(int(color_hex[i:i+2], 16) / 255 for i in (1, 3, 5))
                
                shape = page.new_shape()
                
                # Scale path points
                scaled_path = [{"x": p["x"] * dpi_factor, "y": p["y"] * dpi_factor} for p in path]
                
                # Draw the path
                shape.draw_line(
                    fitz.Point(scaled_path[0]["x"], scaled_path[0]["y"]),
                    fitz.Point(scaled_path[1]["x"], scaled_path[1]["y"])
                )
                
                for i in range(2, len(scaled_path)):
                    shape.draw_line(
                        fitz.Point(scaled_path[i-1]["x"], scaled_path[i-1]["y"]),
                        fitz.Point(scaled_path[i]["x"], scaled_path[i]["y"])
                    )
                
                shape.finish(color=color, width=line_width, lineCap=1, lineJoin=1)
                shape.commit()
        
        # Save to buffer
        output_buffer = BytesIO()
        doc.save(output_buffer)
        doc.close()
        output_buffer.seek(0)
        
        return StreamingResponse(
            output_buffer,
            media_type="application/pdf",
            headers={"Content-Disposition": "attachment; filename=edited.pdf"}
        )
        
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="Invalid annotations JSON")
    except Exception as e:
        logging.exception(f"Error applying annotations: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to apply annotations: {str(e)}")


@app.post("/delete-pages")
async def delete_pages(
    file: UploadFile = File(...),
    pages_to_delete: str = Form(...)
):
    """Delete specified pages from a PDF and return the new PDF."""
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Uploaded file must be a PDF")
    
    try:
        contents = await file.read()
        
        # Parse pages to delete (1-indexed, comma separated)
        delete_set = set()
        for part in pages_to_delete.split(','):
            part = part.strip()
            if '-' in part:
                start, end = part.split('-')
                for p in range(int(start), int(end) + 1):
                    delete_set.add(p)
            else:
                delete_set.add(int(part))
        
        # Read original PDF
        reader = PdfReader(BytesIO(contents))
        total_pages = len(reader.pages)
        
        if len(delete_set) >= total_pages:
            raise HTTPException(status_code=400, detail="Cannot delete all pages from PDF")
        
        # Create new PDF without deleted pages
        writer = PdfWriter()
        for i in range(total_pages):
            if (i + 1) not in delete_set:  # Pages are 1-indexed
                writer.add_page(reader.pages[i])
        
        # Write output
        output = BytesIO()
        writer.write(output)
        output.seek(0)
        
        filename = f"modified_{file.filename}"
        headers = {"Content-Disposition": f"attachment; filename={filename}"}
        return StreamingResponse(output, media_type="application/pdf", headers=headers)
        
    except HTTPException:
        raise
    except Exception as e:
        logging.exception(f"Error deleting pages: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to delete pages: {str(e)}")


@app.post("/ocr-pdf")
async def ocr_pdf(
    file: UploadFile = File(...),
    page_number: int = Form(1)
):
    """Extract text from a PDF page using OCR."""
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Uploaded file must be a PDF")
    
    try:
        import fitz  # PyMuPDF
        
        contents = await file.read()
        doc = fitz.open(stream=contents, filetype="pdf")
        
        if page_number < 1 or page_number > len(doc):
            raise HTTPException(status_code=400, detail=f"Page number must be between 1 and {len(doc)}")
        
        page = doc[page_number - 1]
        
        # First try to extract text directly (for text-based PDFs)
        text = page.get_text()
        
        # If no text found, try OCR
        if not text.strip():
            try:
                import pytesseract
                
                # Render page to image
                mat = fitz.Matrix(2, 2)  # 2x scale for better OCR
                pix = page.get_pixmap(matrix=mat, alpha=False)
                img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
                
                # Run OCR
                text = pytesseract.image_to_string(img)
            except ImportError:
                text = "[OCR not available - Tesseract not installed]"
            except Exception as ocr_err:
                logging.warning(f"OCR failed: {ocr_err}")
                text = f"[OCR failed: {str(ocr_err)}]"
        
        doc.close()
        
        return {"text": text, "pageNumber": page_number}
        
    except HTTPException:
        raise
    except Exception as e:
        logging.exception(f"Error extracting text: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to extract text: {str(e)}")


@app.post("/edit-pdf")
async def edit_pdf(
    file: UploadFile = File(...),
    edits: str = Form(...)
):
    """Apply text edits to a PDF. Edits is a JSON string with format:
    [{"page": 1, "oldText": "old", "newText": "new"}, ...]
    
    Note: This works best for text-based PDFs. For scanned PDFs, 
    the text overlay approach is used.
    """
    import json
    
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Uploaded file must be a PDF")
    
    try:
        import fitz  # PyMuPDF
        
        contents = await file.read()
        edit_list = json.loads(edits)
        
        doc = fitz.open(stream=contents, filetype="pdf")
        
        for edit in edit_list:
            page_num = edit.get('page', 1) - 1
            old_text = edit.get('oldText', '')
            new_text = edit.get('newText', '')
            
            if 0 <= page_num < len(doc):
                page = doc[page_num]
                
                # Search for the text
                text_instances = page.search_for(old_text)
                
                for inst in text_instances:
                    # Add white rectangle to cover old text
                    page.draw_rect(inst, color=(1, 1, 1), fill=(1, 1, 1))
                    
                    # Add new text
                    # Calculate font size based on rect height
                    font_size = min(12, inst.height * 0.8)
                    page.insert_text(
                        (inst.x0, inst.y0 + inst.height * 0.8),
                        new_text,
                        fontsize=font_size,
                        color=(0, 0, 0)
                    )
        
        # Save to bytes
        output = BytesIO()
        doc.save(output, garbage=4, deflate=True)
        doc.close()
        output.seek(0)
        
        filename = f"edited_{file.filename}"
        headers = {"Content-Disposition": f"attachment; filename={filename}"}
        return StreamingResponse(output, media_type="application/pdf", headers=headers)
        
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="Invalid edits JSON format")
    except HTTPException:
        raise
    except Exception as e:
        logging.exception(f"Error editing PDF: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to edit PDF: {str(e)}")


@app.post("/add-text-to-pdf")
async def add_text_to_pdf(
    file: UploadFile = File(...),
    page_number: int = Form(1),
    text: str = Form(...),
    x: float = Form(100),
    y: float = Form(100),
    font_size: int = Form(12),
    color: str = Form("#000000")
):
    """Add text to a specific position on a PDF page."""
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Uploaded file must be a PDF")
    
    try:
        import fitz  # PyMuPDF
        
        contents = await file.read()
        doc = fitz.open(stream=contents, filetype="pdf")
        
        if page_number < 1 or page_number > len(doc):
            raise HTTPException(status_code=400, detail=f"Page number must be between 1 and {len(doc)}")
        
        page = doc[page_number - 1]
        
        # Parse color
        color_hex = color.lstrip('#')
        r = int(color_hex[0:2], 16) / 255
        g = int(color_hex[2:4], 16) / 255
        b = int(color_hex[4:6], 16) / 255
        
        # Add text
        page.insert_text(
            (x, y),
            text,
            fontsize=font_size,
            color=(r, g, b)
        )
        
        # Save to bytes
        output = BytesIO()
        doc.save(output, garbage=4, deflate=True)
        doc.close()
        output.seek(0)
        
        filename = f"edited_{file.filename}"
        headers = {"Content-Disposition": f"attachment; filename={filename}"}
        return StreamingResponse(output, media_type="application/pdf", headers=headers)
        
    except HTTPException:
        raise
    except Exception as e:
        logging.exception(f"Error adding text: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to add text: {str(e)}")


@app.post("/reorganize-pages")
async def reorganize_pages(
    file: UploadFile = File(...),
    page_order: str = Form(...)
):
    """Reorganize PDF pages according to specified order.
    page_order is a comma-separated list of page numbers (1-indexed).
    Example: "3,1,2,5,4" to reorder pages.
    """
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Uploaded file must be a PDF")
    
    try:
        contents = await file.read()
        
        # Parse page order
        new_order = [int(p.strip()) for p in page_order.split(',')]
        
        reader = PdfReader(BytesIO(contents))
        total_pages = len(reader.pages)
        
        # Validate page numbers
        for p in new_order:
            if p < 1 or p > total_pages:
                raise HTTPException(status_code=400, detail=f"Invalid page number: {p}")
        
        # Create new PDF with reorganized pages
        writer = PdfWriter()
        for page_num in new_order:
            writer.add_page(reader.pages[page_num - 1])
        
        output = BytesIO()
        writer.write(output)
        output.seek(0)
        
        filename = f"reorganized_{file.filename}"
        headers = {"Content-Disposition": f"attachment; filename={filename}"}
        return StreamingResponse(output, media_type="application/pdf", headers=headers)
        
    except HTTPException:
        raise
    except Exception as e:
        logging.exception(f"Error reorganizing pages: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to reorganize pages: {str(e)}")


@app.post("/rotate-pages")
async def rotate_pages(
    file: UploadFile = File(...),
    rotations: str = Form(...)
):
    """Rotate specific PDF pages.
    rotations is a JSON string: {"1": 90, "3": 180, "all": 270}
    Angles: 90, 180, 270 (clockwise)
    """
    import json
    
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Uploaded file must be a PDF")
    
    try:
        contents = await file.read()
        rotation_dict = json.loads(rotations)
        
        reader = PdfReader(BytesIO(contents))
        writer = PdfWriter()
        
        all_rotation = rotation_dict.get('all', 0)
        
        for i, page in enumerate(reader.pages):
            page_num = str(i + 1)
            rotation = rotation_dict.get(page_num, all_rotation)
            if rotation:
                page.rotate(int(rotation))
            writer.add_page(page)
        
        output = BytesIO()
        writer.write(output)
        output.seek(0)
        
        filename = f"rotated_{file.filename}"
        headers = {"Content-Disposition": f"attachment; filename={filename}"}
        return StreamingResponse(output, media_type="application/pdf", headers=headers)
        
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="Invalid rotations JSON format")
    except HTTPException:
        raise
    except Exception as e:
        logging.exception(f"Error rotating pages: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to rotate pages: {str(e)}")


@app.post("/add-watermark")
async def add_watermark(
    file: UploadFile = File(...),
    text: str = Form(...),
    opacity: float = Form(0.3),
    font_size: int = Form(50),
    angle: int = Form(45),
    color: str = Form("#808080"),
    pages: str = Form("all"),
    position: str = Form("behind")
):
    """Add text watermark to PDF pages with proper opacity and positioning."""
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Uploaded file must be a PDF")
    
    try:
        import fitz  # PyMuPDF
        
        contents = await file.read()
        doc = fitz.open(stream=contents, filetype="pdf")
        
        # Parse color and apply opacity directly to the color values
        color_hex = color.lstrip('#')
        r = int(color_hex[0:2], 16) / 255
        g = int(color_hex[2:4], 16) / 255
        b = int(color_hex[4:6], 16) / 255
        
        # Determine which pages to watermark
        if pages == "all":
            page_indices = list(range(len(doc)))
        else:
            page_indices = [int(p.strip()) - 1 for p in pages.split(',')]
        
        for idx in page_indices:
            if 0 <= idx < len(doc):
                page = doc[idx]
                rect = page.rect
                
                # Calculate center position
                center_x = rect.width / 2
                center_y = rect.height / 2
                
                # Determine overlay mode
                overlay_mode = position != "behind"
                
                # Create rotation matrix for diagonal watermark
                import math
                angle_rad = math.radians(angle)
                
                # Use simple text insertion with morph for rotation
                # Calculate text position (centered)
                text_width = fitz.get_text_length(text, fontname="helv", fontsize=font_size)
                text_x = center_x - text_width / 2
                text_y = center_y
                
                # Create transformation matrix for rotation around center
                center = fitz.Point(center_x, center_y)
                mat = fitz.Matrix(1, 0, 0, 1, 0, 0).prerotate(angle)
                
                # Insert text with rotation using morph parameter
                page.insert_text(
                    fitz.Point(text_x, text_y),
                    text,
                    fontsize=font_size,
                    fontname="helv",
                    color=(r, g, b),
                    overlay=overlay_mode,
                    morph=(center, mat),
                    fill_opacity=opacity
                )
        
        output = BytesIO()
        doc.save(output, garbage=4, deflate=True)
        doc.close()
        output.seek(0)
        
        filename = f"watermarked_{file.filename}"
        headers = {"Content-Disposition": f"attachment; filename={filename}"}
        return StreamingResponse(output, media_type="application/pdf", headers=headers)
        
    except HTTPException:
        raise
    except Exception as e:
        logging.exception(f"Error adding watermark: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to add watermark: {str(e)}")


@app.post("/protect-pdf")
async def protect_pdf(
    file: UploadFile = File(...),
    password: str = Form(...)
):
    """Password protect a PDF file."""
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Uploaded file must be a PDF")
    
    if not password or len(password) < 1:
        raise HTTPException(status_code=400, detail="Password is required")
    
    try:
        contents = await file.read()
        
        reader = PdfReader(BytesIO(contents))
        writer = PdfWriter()
        
        for page in reader.pages:
            writer.add_page(page)
        
        # Encrypt with password
        writer.encrypt(password)
        
        output = BytesIO()
        writer.write(output)
        output.seek(0)
        
        filename = f"protected_{file.filename}"
        headers = {"Content-Disposition": f"attachment; filename={filename}"}
        return StreamingResponse(output, media_type="application/pdf", headers=headers)
        
    except HTTPException:
        raise
    except Exception as e:
        logging.exception(f"Error protecting PDF: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to protect PDF: {str(e)}")


@app.post("/remove-password")
async def remove_password(
    file: UploadFile = File(...),
    password: str = Form(...)
):
    """Remove password protection from a PDF file."""
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Uploaded file must be a PDF")
    
    try:
        contents = await file.read()
        
        reader = PdfReader(BytesIO(contents))
        
        if reader.is_encrypted:
            try:
                reader.decrypt(password)
            except Exception:
                raise HTTPException(status_code=400, detail="Incorrect password")
        
        writer = PdfWriter()
        for page in reader.pages:
            writer.add_page(page)
        
        output = BytesIO()
        writer.write(output)
        output.seek(0)
        
        filename = f"unlocked_{file.filename}"
        headers = {"Content-Disposition": f"attachment; filename={filename}"}
        return StreamingResponse(output, media_type="application/pdf", headers=headers)
        
    except HTTPException:
        raise
    except Exception as e:
        logging.exception(f"Error removing password: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to remove password: {str(e)}")


@app.post("/add-page-numbers")
async def add_page_numbers(
    file: UploadFile = File(...),
    position: str = Form("bottom-center"),
    start_number: int = Form(1),
    font_size: int = Form(12),
    color: str = Form("#000000"),
    format_template: str = Form("Page {n}")
):
    """Add page numbers to a PDF file."""
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Uploaded file must be a PDF")
    
    try:
        import fitz
        
        contents = await file.read()
        doc = fitz.open(stream=contents, filetype="pdf")
        
        # Parse color
        color_hex = color.lstrip('#')
        r = int(color_hex[0:2], 16) / 255
        g = int(color_hex[2:4], 16) / 255
        b = int(color_hex[4:6], 16) / 255
        
        total_pages = len(doc)
        
        for idx, page in enumerate(doc):
            rect = page.rect
            page_num = start_number + idx
            
            # Format the page number text
            text = format_template.replace("{n}", str(page_num)).replace("{total}", str(total_pages))
            
            # Calculate position
            margin = 30
            if position == "bottom-center":
                x = rect.width / 2
                y = rect.height - margin
            elif position == "bottom-left":
                x = margin
                y = rect.height - margin
            elif position == "bottom-right":
                x = rect.width - margin
                y = rect.height - margin
            elif position == "top-center":
                x = rect.width / 2
                y = margin + font_size
            elif position == "top-left":
                x = margin
                y = margin + font_size
            elif position == "top-right":
                x = rect.width - margin
                y = margin + font_size
            else:
                x = rect.width / 2
                y = rect.height - margin
            
            # Adjust x for text width approximation
            text_width = len(text) * font_size * 0.4
            if "center" in position:
                x -= text_width / 2
            elif "right" in position:
                x -= text_width
            
            page.insert_text(
                fitz.Point(x, y),
                text,
                fontsize=font_size,
                color=(r, g, b)
            )
        
        output = BytesIO()
        doc.save(output, garbage=4, deflate=True)
        doc.close()
        output.seek(0)
        
        filename = f"numbered_{file.filename}"
        headers = {"Content-Disposition": f"attachment; filename={filename}"}
        return StreamingResponse(output, media_type="application/pdf", headers=headers)
        
    except HTTPException:
        raise
    except Exception as e:
        logging.exception(f"Error adding page numbers: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to add page numbers: {str(e)}")


@app.post("/pdf-to-images")
async def pdf_to_images(
    file: UploadFile = File(...),
    image_format: str = Form("png"),
    dpi: int = Form(150)
):
    """Convert PDF pages to images."""
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Uploaded file must be a PDF")
    
    try:
        import fitz
        import zipfile
        
        contents = await file.read()
        doc = fitz.open(stream=contents, filetype="pdf")
        
        # Create a zip file with all images
        zip_buffer = BytesIO()
        
        with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zip_file:
            for idx, page in enumerate(doc):
                # Render page to image
                mat = fitz.Matrix(dpi / 72, dpi / 72)
                pix = page.get_pixmap(matrix=mat)
                
                # Convert to image bytes
                if image_format.lower() == "png":
                    img_bytes = pix.tobytes("png")
                    ext = "png"
                elif image_format.lower() == "jpeg" or image_format.lower() == "jpg":
                    img_bytes = pix.tobytes("jpeg")
                    ext = "jpg"
                else:
                    img_bytes = pix.tobytes("png")
                    ext = "png"
                
                # Add to zip
                zip_file.writestr(f"page_{idx + 1}.{ext}", img_bytes)
        
        doc.close()
        zip_buffer.seek(0)
        
        base_name = file.filename.rsplit('.', 1)[0]
        filename = f"{base_name}_images.zip"
        headers = {"Content-Disposition": f"attachment; filename={filename}"}
        return StreamingResponse(zip_buffer, media_type="application/zip", headers=headers)
        
    except HTTPException:
        raise
    except Exception as e:
        logging.exception(f"Error converting PDF to images: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to convert PDF to images: {str(e)}")


@app.post("/crop-pdf")
async def crop_pdf(
    file: UploadFile = File(...),
    left: float = Form(0),
    top: float = Form(0),
    right: float = Form(0),
    bottom: float = Form(0),
    pages: str = Form("all")
):
    """Crop PDF pages by specified margins."""
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Uploaded file must be a PDF")
    
    try:
        import fitz
        
        contents = await file.read()
        doc = fitz.open(stream=contents, filetype="pdf")
        
        # Determine which pages to crop
        if pages == "all":
            page_indices = list(range(len(doc)))
        else:
            page_indices = [int(p.strip()) - 1 for p in pages.split(',')]
        
        for idx in page_indices:
            if 0 <= idx < len(doc):
                page = doc[idx]
                # Use MediaBox as base reference
                media_box = page.mediabox
                
                # Calculate new cropped rectangle within MediaBox bounds
                new_x0 = media_box.x0 + left
                new_y0 = media_box.y0 + top
                new_x1 = media_box.x1 - right
                new_y1 = media_box.y1 - bottom
                
                # Ensure the crop box is valid (positive dimensions and within MediaBox)
                if new_x1 <= new_x0 or new_y1 <= new_y0:
                    raise HTTPException(
                        status_code=400, 
                        detail=f"Invalid crop dimensions for page {idx+1}. The crop area must have positive width and height."
                    )
                
                # Clamp to MediaBox boundaries
                new_x0 = max(media_box.x0, min(new_x0, media_box.x1))
                new_y0 = max(media_box.y0, min(new_y0, media_box.y1))
                new_x1 = max(media_box.x0, min(new_x1, media_box.x1))
                new_y1 = max(media_box.y0, min(new_y1, media_box.y1))
                
                # Final validation
                if new_x1 <= new_x0 or new_y1 <= new_y0:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Crop margins too large for page {idx+1}."
                    )
                
                new_rect = fitz.Rect(new_x0, new_y0, new_x1, new_y1)
                page.set_cropbox(new_rect)
        
        output = BytesIO()
        doc.save(output, garbage=4, deflate=True)
        doc.close()
        output.seek(0)
        
        filename = f"cropped_{file.filename}"
        headers = {"Content-Disposition": f"attachment; filename={filename}"}
        return StreamingResponse(output, media_type="application/pdf", headers=headers)
        
    except HTTPException:
        raise
    except Exception as e:
        logging.exception(f"Error cropping PDF: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to crop PDF: {str(e)}")


@app.post("/add-margin")
async def add_margin(
    file: UploadFile = File(...),
    left: float = Form(0),
    top: float = Form(0),
    right: float = Form(0),
    bottom: float = Form(0),
    pages: str = Form("all")
):
    """Add margins to PDF pages."""
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Uploaded file must be a PDF")
    
    try:
        import fitz
        
        contents = await file.read()
        src_doc = fitz.open(stream=contents, filetype="pdf")
        
        # Create new document with added margins
        new_doc = fitz.open()
        
        # Determine which pages to add margin
        if pages == "all":
            page_indices = list(range(len(src_doc)))
        else:
            page_indices = [int(p.strip()) - 1 for p in pages.split(',')]
        
        for idx, src_page in enumerate(src_doc):
            src_rect = src_page.rect
            
            if idx in page_indices:
                # Create new page with larger dimensions
                new_width = src_rect.width + left + right
                new_height = src_rect.height + top + bottom
                new_page = new_doc.new_page(width=new_width, height=new_height)
                
                # Insert original page content at offset position
                new_page.show_pdf_page(
                    fitz.Rect(left, top, left + src_rect.width, top + src_rect.height),
                    src_doc,
                    idx
                )
            else:
                # Copy page as is
                new_page = new_doc.new_page(width=src_rect.width, height=src_rect.height)
                new_page.show_pdf_page(src_rect, src_doc, idx)
        
        output = BytesIO()
        new_doc.save(output, garbage=4, deflate=True)
        new_doc.close()
        src_doc.close()
        output.seek(0)
        
        filename = f"margined_{file.filename}"
        headers = {"Content-Disposition": f"attachment; filename={filename}"}
        return StreamingResponse(output, media_type="application/pdf", headers=headers)
        
    except HTTPException:
        raise
    except Exception as e:
        logging.exception(f"Error adding margin: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to add margin: {str(e)}")


@app.post("/html-to-pdf")
async def html_to_pdf(
    html_content: str = Form(...),
    page_size: str = Form("A4"),
    orientation: str = Form("portrait")
):
    """Convert HTML content to PDF."""
    try:
        import fitz
        from html import escape
        import re
        
        # Create PDF document
        doc = fitz.open()
        
        # Page dimensions based on size and orientation
        page_sizes = {
            "A4": (595, 842),
            "Letter": (612, 792),
            "Legal": (612, 1008),
            "A3": (842, 1191),
        }
        
        width, height = page_sizes.get(page_size, (595, 842))
        if orientation == "landscape":
            width, height = height, width
        
        # Define margins
        margin = 50
        content_width = width - 2 * margin
        content_height = height - 2 * margin
        
        # Clean HTML content - extract text and basic formatting
        # Remove script and style tags
        clean_html = re.sub(r'<script[^>]*>.*?</script>', '', html_content, flags=re.DOTALL | re.IGNORECASE)
        clean_html = re.sub(r'<style[^>]*>.*?</style>', '', clean_html, flags=re.DOTALL | re.IGNORECASE)
        
        # Extract text content with basic parsing
        # Convert br tags to newlines
        clean_html = re.sub(r'<br\s*/?>', '\n', clean_html, flags=re.IGNORECASE)
        # Convert p, div, h1-h6 tags to double newlines
        clean_html = re.sub(r'</(p|div|h[1-6])>', '\n\n', clean_html, flags=re.IGNORECASE)
        clean_html = re.sub(r'<(p|div|h[1-6])[^>]*>', '', clean_html, flags=re.IGNORECASE)
        # Remove remaining HTML tags
        clean_html = re.sub(r'<[^>]+>', '', clean_html)
        # Decode HTML entities
        clean_html = clean_html.replace('&nbsp;', ' ')
        clean_html = clean_html.replace('&lt;', '<')
        clean_html = clean_html.replace('&gt;', '>')
        clean_html = clean_html.replace('&amp;', '&')
        clean_html = clean_html.replace('&quot;', '"')
        # Clean up excessive whitespace
        clean_html = re.sub(r'\n{3,}', '\n\n', clean_html)
        clean_html = clean_html.strip()
        
        # Split content into lines and create pages
        lines = clean_html.split('\n')
        
        # Create first page
        page = doc.new_page(width=width, height=height)
        y_position = margin
        line_height = 14
        font_size = 11
        
        for line in lines:
            line = line.strip()
            if not line:
                y_position += line_height
                continue
            
            # Check if we need a new page
            if y_position + line_height > height - margin:
                page = doc.new_page(width=width, height=height)
                y_position = margin
            
            # Word wrap long lines
            words = line.split()
            current_line = ""
            
            for word in words:
                test_line = current_line + (" " if current_line else "") + word
                text_width = fitz.get_text_length(test_line, fontname="helv", fontsize=font_size)
                
                if text_width > content_width:
                    if current_line:
                        # Write current line
                        if y_position + line_height > height - margin:
                            page = doc.new_page(width=width, height=height)
                            y_position = margin
                        page.insert_text(
                            fitz.Point(margin, y_position),
                            current_line,
                            fontsize=font_size,
                            fontname="helv",
                            color=(0, 0, 0)
                        )
                        y_position += line_height
                    current_line = word
                else:
                    current_line = test_line
            
            # Write remaining line
            if current_line:
                if y_position + line_height > height - margin:
                    page = doc.new_page(width=width, height=height)
                    y_position = margin
                page.insert_text(
                    fitz.Point(margin, y_position),
                    current_line,
                    fontsize=font_size,
                    fontname="helv",
                    color=(0, 0, 0)
                )
                y_position += line_height
        
        # Ensure at least one page exists
        if len(doc) == 0:
            doc.new_page(width=width, height=height)
        
        output = BytesIO()
        doc.save(output, garbage=4, deflate=True)
        doc.close()
        output.seek(0)
        
        headers = {"Content-Disposition": "attachment; filename=converted.pdf"}
        return StreamingResponse(output, media_type="application/pdf", headers=headers)
        
    except Exception as e:
        logging.exception(f"Error converting HTML to PDF: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to convert HTML to PDF: {str(e)}")


@app.post("/pdf-to-html")
async def pdf_to_html(file: UploadFile = File(...)):
    """Convert PDF to HTML."""
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Uploaded file must be a PDF")
    
    try:
        import fitz
        
        contents = await file.read()
        doc = fitz.open(stream=contents, filetype="pdf")
        
        html_parts = [
            "<!DOCTYPE html>",
            "<html>",
            "<head>",
            "<meta charset='UTF-8'>",
            f"<title>{file.filename}</title>",
            "<style>",
            "body { font-family: Arial, sans-serif; max-width: 900px; margin: 0 auto; padding: 20px; }",
            ".page { margin-bottom: 30px; padding: 20px; border: 1px solid #ddd; background: #fff; }",
            ".page-header { color: #666; font-size: 12px; margin-bottom: 10px; border-bottom: 1px solid #eee; padding-bottom: 5px; }",
            "img { max-width: 100%; height: auto; }",
            "</style>",
            "</head>",
            "<body>",
        ]
        
        for idx, page in enumerate(doc):
            html_parts.append(f'<div class="page">')
            html_parts.append(f'<div class="page-header">Page {idx + 1}</div>')
            
            # Extract text blocks
            text_dict = page.get_text("dict")
            for block in text_dict.get("blocks", []):
                if block.get("type") == 0:  # Text block
                    for line in block.get("lines", []):
                        text = " ".join([span.get("text", "") for span in line.get("spans", [])])
                        if text.strip():
                            html_parts.append(f"<p>{text}</p>")
            
            html_parts.append("</div>")
        
        html_parts.extend(["</body>", "</html>"])
        doc.close()
        
        html_content = "\n".join(html_parts)
        
        output = BytesIO(html_content.encode('utf-8'))
        output.seek(0)
        
        base_name = file.filename.rsplit('.', 1)[0]
        filename = f"{base_name}.html"
        headers = {"Content-Disposition": f"attachment; filename={filename}"}
        return StreamingResponse(output, media_type="text/html", headers=headers)
        
    except HTTPException:
        raise
    except Exception as e:
        logging.exception(f"Error converting PDF to HTML: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to convert PDF to HTML: {str(e)}")


@app.post("/merge")
async def merge_pdfs(files: list[UploadFile] = File(...)):
    """Merge multiple PDF files into one - optimized for large files using pikepdf."""
    if len(files) < 2:
        raise HTTPException(status_code=400, detail="At least 2 PDF files required")
    
    start_time = time.time()
    temp_files = []
    
    try:
        async with pdf_semaphore:
            # Use pikepdf for faster merging of large files
            output_pdf = pikepdf.Pdf.new()
            total_pages = 0
            total_size = 0
            
            for f in files:
                if not f.filename.lower().endswith('.pdf'):
                    raise HTTPException(status_code=400, detail=f"File {f.filename} is not a PDF")
                
                # For large files, use temp file to avoid memory issues
                file_content = await f.read()
                file_size = len(file_content)
                total_size += file_size
                
                # Check total size limit
                if total_size > MAX_FILE_SIZE_BYTES:
                    raise HTTPException(
                        status_code=413, 
                        detail=f"Total file size exceeds {MAX_FILE_SIZE_MB}MB limit"
                    )
                
                try:
                    if file_size > LARGE_FILE_THRESHOLD_BYTES:
                        # Use temp file for large PDFs
                        temp_fd, temp_path = tempfile.mkstemp(suffix='.pdf')
                        temp_files.append(temp_path)
                        with os.fdopen(temp_fd, 'wb') as temp_file:
                            temp_file.write(file_content)
                        src_pdf = pikepdf.open(temp_path)
                    else:
                        src_pdf = pikepdf.open(BytesIO(file_content))
                    
                    output_pdf.pages.extend(src_pdf.pages)
                    total_pages += len(src_pdf.pages)
                    src_pdf.close()
                    
                    # Clear memory
                    del file_content
                    gc.collect()
                    
                except Exception as e:
                    logging.warning(f"Error processing {f.filename}: {e}")
                    raise HTTPException(status_code=400, detail=f"Error processing {f.filename}: {str(e)}")
            
            # Save to temp file for large outputs
            if total_size > LARGE_FILE_THRESHOLD_BYTES:
                output_fd, output_path = tempfile.mkstemp(suffix='.pdf')
                temp_files.append(output_path)
                os.close(output_fd)
                output_pdf.save(output_path, linearize=True)
                output_pdf.close()
                
                process_time = time.time() - start_time
                logging.info(f"Merged {len(files)} PDFs ({total_pages} pages, {total_size/1024/1024:.1f}MB) in {process_time:.2f}s")
                
                headers = {
                    "Content-Disposition": "attachment; filename=merged.pdf",
                    "X-Process-Time": f"{process_time:.2f}s",
                    "X-Total-Pages": str(total_pages),
                    "X-Total-Size-MB": f"{total_size/1024/1024:.1f}"
                }
                return FileResponse(output_path, media_type="application/pdf", headers=headers)
            else:
                output = BytesIO()
                output_pdf.save(output, linearize=True)
                output_pdf.close()
                output.seek(0)
                
                process_time = time.time() - start_time
                logging.info(f"Merged {len(files)} PDFs ({total_pages} pages) in {process_time:.2f}s")
                
                headers = {
                    "Content-Disposition": "attachment; filename=merged.pdf",
                    "X-Process-Time": f"{process_time:.2f}s",
                    "X-Total-Pages": str(total_pages)
                }
                return StreamingResponse(output, media_type="application/pdf", headers=headers)
    
    except HTTPException:
        raise
    except Exception as e:
        logging.exception(f"Error merging PDFs: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to merge PDFs: {str(e)}")
    finally:
        # Cleanup temp files (except output which FileResponse handles)
        for temp_path in temp_files[:-1] if temp_files else []:
            cleanup_tempfile(temp_path)


@app.post("/split/manifest")
async def split_manifest(
    file: UploadFile = File(...),
    mode: str = Form("single"),
    every_n: Optional[int] = Form(None),
    ranges: Optional[str] = Form(None),
):
    """Get a manifest of parts for a PDF split operation."""
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Uploaded file must be a PDF")
    
    contents = await file.read()
    try:
        async with pdf_semaphore:
            parts = await asyncio.to_thread(_parts_from_bytes, contents, mode, every_n, ranges)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    
    manifest = []
    for name, bts, pages_count in parts:
        manifest.append({"name": name, "size": len(bts), "pages": pages_count})
    
    return {"count": len(manifest), "parts": manifest}


@app.post("/split/part")
async def split_part(
    file: UploadFile = File(...),
    part_index: int = Form(...),
    mode: str = Form("single"),
    every_n: Optional[int] = Form(None),
    ranges: Optional[str] = Form(None),
):
    """Return a single PDF part (by 0-based index) according to split options."""
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Uploaded file must be a PDF")
    
    contents = await file.read()
    try:
        async with pdf_semaphore:
            tproc = time.perf_counter()
            parts = await asyncio.to_thread(_parts_from_bytes, contents, mode, every_n, ranges)
            tproc_end = time.perf_counter()
        logging.info(f"split/part: parts generation elapsed {tproc_end-tproc:.3f}s")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    
    if part_index < 0 or part_index >= len(parts):
        raise HTTPException(status_code=400, detail="part_index out of range")
    
    name, bts, pages = parts[part_index]
    headers = {"Content-Disposition": f"attachment; filename={name}"}
    return StreamingResponse(BytesIO(bts), media_type="application/pdf", headers=headers)


@app.post("/split")
async def split(
    file: UploadFile = File(...),
    mode: str = Form("single"),
    every_n: Optional[int] = Form(None),
    ranges: Optional[str] = Form(None),
):
    """Split a PDF file and return a ZIP archive of parts according to requested mode.

    This endpoint matches the frontend which posts to /split and expects an application/zip
    with the individual PDF parts included.
    """
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Uploaded file must be a PDF")

    contents = await file.read()
    try:
        async with pdf_semaphore:
            tproc = time.perf_counter()
            parts = await asyncio.to_thread(_parts_from_bytes, contents, mode, every_n, ranges)
            tproc_end = time.perf_counter()
        logging.info(f"split: parts generation elapsed {tproc_end-tproc:.3f}s")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    if not parts:
        raise HTTPException(status_code=400, detail="No parts generated from the PDF")

    # Build ZIP in-memory
    zip_buffer = BytesIO()
    with zipfile.ZipFile(zip_buffer, mode="w", compression=zipfile.ZIP_DEFLATED) as zp:
        for name, bts, pages_count in parts:
            # ensure we write bytes directly
            zp.writestr(name, bts)
    zip_buffer.seek(0)

    filename = f"split_{os.path.splitext(file.filename)[0]}.zip"
    headers = {
        "Content-Disposition": f"attachment; filename={filename}",
        "X-Exec-Mode": "thread",
        "X-Process-Time": f"{tproc_end-tproc:.3f}"
    }
    return StreamingResponse(zip_buffer, media_type='application/zip', headers=headers)


@app.post("/compress")
async def compress_pdf(
    file: UploadFile = File(...),
    quality: Optional[int] = Form(None),
    target_size_kb: Optional[int] = Form(None)
):
    """Compress a PDF file with image quality reduction."""
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Uploaded file must be a PDF")
    
    try:
        contents = await file.read()
        original_size = len(contents)
        
        # Skip very small files
        if len(contents) <= 50 * 1024:
            headers = {
                "Content-Disposition": f"attachment; filename=compressed_{file.filename}",
                "X-Compression-Skipped": "too_small"
            }
            return StreamingResponse(BytesIO(contents), media_type='application/pdf', headers=headers)
        
        if target_size_kb is not None and target_size_kb > 0:
            async with pdf_semaphore:
                tproc = time.perf_counter()
                compressed_path, final_quality, target_achieved = await asyncio.to_thread(
                    _compress_to_target_size, contents, target_size_kb
                )
                tproc_end = time.perf_counter()
            
            compressed_size = os.path.getsize(compressed_path)
            reduction = round((1 - compressed_size / original_size) * 100, 1)
            
            headers = {
                "Content-Disposition": f"attachment; filename=compressed_{file.filename}",
                "X-Exec-Mode": "thread",
                "X-Process-Time": f"{tproc_end-tproc:.3f}",
                "X-Original-Size": str(original_size),
                "X-Compressed-Size": str(compressed_size),
                "X-Reduction-Percent": str(reduction),
                "X-Image-Quality": str(final_quality),
                "X-Target-Size-KB": str(target_size_kb),
                "X-Target-Achieved": str(target_achieved).lower()
            }
            return FileResponse(compressed_path, media_type='application/pdf', headers=headers)
        
        # Standard quality-based compression
        if quality is None:
            quality = 50
        quality = max(1, min(100, quality))
        
        async with pdf_semaphore:
            tproc = time.perf_counter()
            compressed_path = await asyncio.to_thread(_compress_bytes, contents, quality)
            tproc_end = time.perf_counter()
        
        compressed_size = os.path.getsize(compressed_path)
        reduction = round((1 - compressed_size / original_size) * 100, 1)
        
        headers = {
            "Content-Disposition": f"attachment; filename=compressed_{file.filename}",
            "X-Exec-Mode": "thread",
            "X-Process-Time": f"{tproc_end-tproc:.3f}",
            "X-Original-Size": str(original_size),
            "X-Compressed-Size": str(compressed_size),
            "X-Reduction-Percent": str(reduction),
            "X-Image-Quality": str(quality)
        }
        return FileResponse(compressed_path, media_type='application/pdf', headers=headers)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Compression failed: {e}")


@app.post("/convert/word")
async def convert_word(file: UploadFile = File(...)):
    """Convert Word document to PDF."""
    filename = file.filename or "upload.docx"
    ext = os.path.splitext(filename)[1].lower()
    allowed = ('.doc', '.docx', '.odt', '.rtf', '.docm')
    if ext not in allowed:
        raise HTTPException(status_code=400, detail="Uploaded file must be a Word document")
    
    contents = await file.read()
    try:
        async with pdf_semaphore:
            tproc = time.perf_counter()
            out_path, converter_used = await asyncio.to_thread(_word_to_pdf_bytes, contents, filename)
            tproc_end = time.perf_counter()
        headers = {
            "Content-Disposition": f"attachment; filename={os.path.splitext(filename)[0]}.pdf",
            "X-Exec-Mode": "thread",
            "X-Process-Time": f"{tproc_end-tproc:.3f}",
            "X-Converter": converter_used
        }
        return FileResponse(out_path, media_type='application/pdf', headers=headers)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logging.exception(f"convert_word: conversion failed: {e}")
        raise HTTPException(status_code=500, detail=f"Word to PDF conversion failed: {e}")


@app.post("/convert/pdf")
async def convert_pdf(file: UploadFile = File(...)):
    """Convert PDF to Word document."""
    filename = file.filename or "upload.pdf"
    if not filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Uploaded file must be a PDF")
    
    contents = await file.read()
    try:
        async with pdf_semaphore:
            tproc = time.perf_counter()
            out_path, converter_used = await asyncio.to_thread(_pdf_to_word_bytes, contents, filename)
            tproc_end = time.perf_counter()
        headers = {
            "Content-Disposition": f"attachment; filename={os.path.splitext(filename)[0]}.docx",
            "X-Exec-Mode": "thread",
            "X-Process-Time": f"{tproc_end-tproc:.3f}",
            "X-Converter": converter_used
        }
        return FileResponse(out_path, media_type='application/vnd.openxmlformats-officedocument.wordprocessingml.document', headers=headers)
    except Exception as e:
        logging.exception(f"convert_pdf: conversion failed: {e}")
        raise HTTPException(status_code=500, detail=f"PDF to Word conversion failed: {e}")


@app.post("/convert/excel")
async def convert_excel(file: UploadFile = File(...)):
    """Convert Excel spreadsheet to PDF."""
    filename = file.filename or 'upload.xlsx'
    ext = os.path.splitext(filename)[1].lower()
    allowed = ('.xls', '.xlsx', '.ods', '.csv', '.xlsm')
    if ext not in allowed:
        raise HTTPException(status_code=400, detail='Uploaded file must be an Excel spreadsheet')
    
    contents = await file.read()
    try:
        async with pdf_semaphore:
            tproc = time.perf_counter()
            out_path, converter_used = await asyncio.to_thread(_excel_to_pdf_bytes, contents, filename)
            tproc_end = time.perf_counter()
        headers = {
            "Content-Disposition": f"attachment; filename={os.path.splitext(filename)[0]}.pdf",
            "X-Exec-Mode": "thread",
            "X-Process-Time": f"{tproc_end-tproc:.3f}",
            "X-Converter": converter_used
        }
        return FileResponse(out_path, media_type='application/pdf', headers=headers)
    except Exception as e:
        logging.exception(f"convert_excel: conversion failed: {e}")
        raise HTTPException(status_code=500, detail=f"Excel to PDF conversion failed: {e}")


@app.post("/convert/pdf-to-excel")
async def convert_pdf_to_excel(file: UploadFile = File(...)):
    """Convert PDF to Excel spreadsheet.
    
    Extracts tables from PDF using pdfplumber, tabula-py, or camelot.
    """
    filename = file.filename or 'upload.pdf'
    if not filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail='Uploaded file must be a PDF')
    
    contents = await file.read()
    try:
        async with pdf_semaphore:
            tproc = time.perf_counter()
            out_path, converter_used = await asyncio.to_thread(_pdf_to_excel_bytes, contents, filename)
            tproc_end = time.perf_counter()
        
        logging.info(f"convert_pdf_to_excel: conversion elapsed {tproc_end-tproc:.3f}s converter={converter_used}")
        headers = {
            "Content-Disposition": f"attachment; filename={os.path.splitext(filename)[0]}.xlsx",
            "X-Exec-Mode": "thread",
            "X-Process-Time": f"{tproc_end-tproc:.3f}",
            "X-Converter": converter_used
        }
        return FileResponse(
            out_path, 
            media_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 
            headers=headers
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logging.exception(f"convert_pdf_to_excel: conversion failed: {e}")
        raise HTTPException(status_code=500, detail=f"PDF to Excel conversion failed: {e}")


@app.post("/images-to-pdf")
async def convert_images_to_pdf(images: list[UploadFile] = File(...)):
    """Convert multiple images to a single PDF.
    
    Images are appended in the order they are uploaded.
    """
    if not images or len(images) == 0:
        raise HTTPException(status_code=400, detail='At least one image file is required')
    
    # Validate all files are images
    for img in images:
        if not img.content_type.startswith('image/'):
            raise HTTPException(status_code=400, detail=f'File {img.filename} is not an image')
    
    # Save images to temp files
    temp_images = []
    try:
        for img in images:
            contents = await img.read()
            with tempfile.NamedTemporaryFile(suffix=os.path.splitext(img.filename)[1], delete=False) as tmp:
                tmp.write(contents)
                temp_images.append(tmp.name)
        
        async with pdf_semaphore:
            tproc = time.perf_counter()
            out_path = await asyncio.to_thread(_images_to_pdf_bytes, temp_images)
            tproc_end = time.perf_counter()
        
        logging.info(f"images_to_pdf: conversion elapsed {tproc_end-tproc:.3f}s for {len(images)} images")
        headers = {
            "Content-Disposition": "attachment; filename=images.pdf",
            "X-Exec-Mode": "thread",
            "X-Process-Time": f"{tproc_end-tproc:.3f}",
        }
        return FileResponse(
            out_path, 
            media_type='application/pdf', 
            headers=headers
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logging.exception(f"images_to_pdf: conversion failed: {e}")
        raise HTTPException(status_code=500, detail=f"Images to PDF conversion failed: {e}")
    finally:
        # Clean up temp files
        for tmp in temp_images:
            try:
                os.unlink(tmp)
            except:
                pass


@app.post("/sign-pdf")
async def sign_pdf(
    pdf: UploadFile = File(...),
    signature: UploadFile = File(...),
    x: int = Form(100),
    y: int = Form(100)
):
    """Add a signature image to a PDF at the specified position."""
    if not pdf.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail='PDF file is required')
    if not signature.content_type.startswith('image/'):
        raise HTTPException(status_code=400, detail='Signature must be an image file')
    
    # Save files to temp
    temp_pdf = None
    temp_sig = None
    try:
        pdf_contents = await pdf.read()
        with tempfile.NamedTemporaryFile(suffix='.pdf', delete=False) as tmp:
            tmp.write(pdf_contents)
            temp_pdf = tmp.name
        
        sig_contents = await signature.read()
        with tempfile.NamedTemporaryFile(suffix=os.path.splitext(signature.filename)[1], delete=False) as tmp:
            tmp.write(sig_contents)
            temp_sig = tmp.name
        
        async with pdf_semaphore:
            tproc = time.perf_counter()
            out_path = await asyncio.to_thread(_sign_pdf_bytes, temp_pdf, temp_sig, x, y)
            tproc_end = time.perf_counter()
        
        logging.info(f"sign_pdf: signing elapsed {tproc_end-tproc:.3f}s")
        headers = {
            "Content-Disposition": "attachment; filename=signed.pdf",
            "X-Exec-Mode": "thread",
            "X-Process-Time": f"{tproc_end-tproc:.3f}",
        }
        return FileResponse(
            out_path, 
            media_type='application/pdf', 
            headers=headers
        )
    except Exception as e:
        logging.exception(f"sign_pdf: signing failed: {e}")
        raise HTTPException(status_code=500, detail=f"PDF signing failed: {e}")
    finally:
        # Clean up temp files
        for tmp in [temp_pdf, temp_sig]:
            if tmp:
                try:
                    os.unlink(tmp)
                except:
                    pass


@app.post("/sign-pdf-advanced")
async def sign_pdf_advanced(
    pdf: UploadFile = File(...),
    signature: str = Form(...),  # Base64 data URL or uploaded file
    x: int = Form(100),
    y: int = Form(100),
    width: int = Form(150),
    height: int = Form(75),
    page: int = Form(-1)  # -1 means last page
):
    """Add a signature to a PDF at the specified position with custom size and page selection."""
    if not pdf.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail='PDF file is required')
    
    temp_pdf = None
    temp_sig = None
    temp_sig_pdf = None
    out_path = None
    
    try:
        import base64
        from reportlab.pdfgen import canvas as rl_canvas
        
        # Save PDF to temp file
        pdf_contents = await pdf.read()
        with tempfile.NamedTemporaryFile(suffix='.pdf', delete=False) as tmp:
            tmp.write(pdf_contents)
            temp_pdf = tmp.name
        
        # Process signature - could be base64 data URL or file path
        if signature.startswith('data:'):
            # Extract base64 data from data URL
            header, encoded = signature.split(',', 1)
            sig_data = base64.b64decode(encoded)
            
            # Determine extension from header
            ext = '.png'
            if 'jpeg' in header or 'jpg' in header:
                ext = '.jpg'
            
            with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
                tmp.write(sig_data)
                temp_sig = tmp.name
        else:
            raise HTTPException(status_code=400, detail='Invalid signature format')
        
        async with pdf_semaphore:
            tproc = time.perf_counter()
            
            # Open the PDF
            pdf_doc = pikepdf.open(temp_pdf)
            
            # Determine target page
            target_page_idx = page if page >= 0 else len(pdf_doc.pages) - 1
            if target_page_idx >= len(pdf_doc.pages):
                target_page_idx = len(pdf_doc.pages) - 1
            
            target_page = pdf_doc.pages[target_page_idx]
            page_width = float(target_page.mediabox[2])
            page_height = float(target_page.mediabox[3])
            
            # Open and prepare the signature image
            sig_img = Image.open(temp_sig)
            if sig_img.mode == 'RGBA':
                # Keep transparency for overlay
                background = Image.new('RGBA', sig_img.size, (255, 255, 255, 0))
                background.paste(sig_img, mask=sig_img.split()[3])
                # Convert to RGB with white background for PDF
                rgb_img = Image.new('RGB', sig_img.size, (255, 255, 255))
                rgb_img.paste(sig_img, mask=sig_img.split()[3])
                sig_img = rgb_img
            elif sig_img.mode != 'RGB':
                sig_img = sig_img.convert('RGB')
            
            # Resize to specified dimensions
            sig_img = sig_img.resize((width, height), Image.Resampling.LANCZOS)
            
            # Save as JPEG for embedding
            temp_sig_jpg = tempfile.mktemp(suffix='.jpg')
            sig_img.save(temp_sig_jpg, 'JPEG', quality=95)
            
            # Scale factor from frontend (100 DPI preview) to PDF (72 DPI)
            scale_factor = 72 / 100
            pdf_x = x * scale_factor
            pdf_y = page_height - (y * scale_factor) - (height * scale_factor)
            pdf_width = width * scale_factor
            pdf_height = height * scale_factor
            
            # Create overlay PDF with signature
            temp_sig_pdf = tempfile.mktemp(suffix='.pdf')
            c = rl_canvas.Canvas(temp_sig_pdf, pagesize=(page_width, page_height))
            c.drawImage(temp_sig_jpg, pdf_x, pdf_y, width=pdf_width, height=pdf_height)
            c.save()
            
            # Merge signature overlay
            sig_pdf = pikepdf.open(temp_sig_pdf)
            target_page.add_overlay(sig_pdf.pages[0])
            
            out_path = tempfile.mktemp(suffix='.pdf')
            pdf_doc.save(out_path)
            
            # Cleanup intermediate files
            try:
                os.unlink(temp_sig_jpg)
            except:
                pass
            
            tproc_end = time.perf_counter()
        
        logging.info(f"sign_pdf_advanced: signing elapsed {tproc_end-tproc:.3f}s")
        headers = {
            "Content-Disposition": "attachment; filename=signed.pdf",
            "X-Exec-Mode": "thread",
            "X-Process-Time": f"{tproc_end-tproc:.3f}",
        }
        return FileResponse(
            out_path, 
            media_type='application/pdf', 
            headers=headers
        )
    except HTTPException:
        raise
    except Exception as e:
        logging.exception(f"sign_pdf_advanced: signing failed: {e}")
        raise HTTPException(status_code=500, detail=f"PDF signing failed: {e}")
    finally:
        # Clean up temp files
        for tmp in [temp_pdf, temp_sig, temp_sig_pdf]:
            if tmp:
                try:
                    os.unlink(tmp)
                except:
                    pass


@app.get('/features')
async def features():
    """Return available conversion tools."""
    try:
        caps = _detect_converters()
        return caps
    except Exception as e:
        logging.exception(f"features: detection failed: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to detect capabilities: {e}")


@app.get('/info/converters')
async def info_converters():
    """Return available converters."""
    import shutil
    converters = {}
    converters['libreoffice'] = bool(shutil.which('soffice') or shutil.which('libreoffice'))
    try:
        import tabula
        converters['tabula-py'] = True
    except Exception:
        converters['tabula-py'] = False
    try:
        import camelot
        converters['camelot'] = True
    except Exception:
        converters['camelot'] = False
    try:
        import pdf2docx
        converters['pdf2docx'] = True
    except Exception:
        converters['pdf2docx'] = False
    try:
        import pikepdf
        converters['pikepdf'] = True
    except Exception:
        converters['pikepdf'] = False
    try:
        import pdfplumber
        converters['pdfplumber'] = True
    except Exception:
        converters['pdfplumber'] = False
    try:
        from PIL import Image
        converters['pillow'] = True
    except Exception:
        converters['pillow'] = False
    try:
        from pypdf import PdfReader
        converters['pypdf'] = True
    except Exception:
        converters['pypdf'] = False
    return converters


@app.post("/encrypt-file")
async def encrypt_file(
    file: UploadFile = File(...),
    password: str = Form(...),
    algorithm: str = Form("AES-256")
):
    """Encrypt any file with password protection."""
    try:
        from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
        from cryptography.hazmat.primitives import padding, hashes
        from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
        from cryptography.hazmat.backends import default_backend
        import secrets
        import struct
        
        contents = await file.read()
        
        # Generate salt and derive key
        salt = secrets.token_bytes(16)
        
        # Key derivation
        if algorithm == "AES-256":
            key_length = 32
        elif algorithm == "AES-128":
            key_length = 16
        else:
            key_length = 32
        
        kdf = PBKDF2HMAC(
            algorithm=hashes.SHA256(),
            length=key_length,
            salt=salt,
            iterations=100000,
            backend=default_backend()
        )
        key = kdf.derive(password.encode())
        
        # Generate IV
        iv = secrets.token_bytes(16)
        
        # Pad the data
        padder = padding.PKCS7(128).padder()
        padded_data = padder.update(contents) + padder.finalize()
        
        # Encrypt
        cipher = Cipher(algorithms.AES(key), modes.CBC(iv), backend=default_backend())
        encryptor = cipher.encryptor()
        encrypted_data = encryptor.update(padded_data) + encryptor.finalize()
        
        # Create output: salt(16) + iv(16) + filename_length(4) + filename + encrypted_data
        filename_bytes = file.filename.encode('utf-8')
        filename_length = struct.pack('>I', len(filename_bytes))
        
        output_data = salt + iv + filename_length + filename_bytes + encrypted_data
        
        output = BytesIO(output_data)
        output.seek(0)
        
        encrypted_filename = f"{file.filename}.encrypted"
        headers = {"Content-Disposition": f"attachment; filename={encrypted_filename}"}
        return StreamingResponse(output, media_type="application/octet-stream", headers=headers)
        
    except ImportError:
        raise HTTPException(status_code=500, detail="Cryptography library not installed. Run: pip install cryptography")
    except Exception as e:
        logging.exception(f"Error encrypting file: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to encrypt file: {str(e)}")


@app.post("/decrypt-file")
async def decrypt_file(
    file: UploadFile = File(...),
    password: str = Form(...)
):
    """Decrypt a previously encrypted file."""
    try:
        from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
        from cryptography.hazmat.primitives import padding, hashes
        from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
        from cryptography.hazmat.backends import default_backend
        import struct
        
        contents = await file.read()
        
        # Extract components
        salt = contents[:16]
        iv = contents[16:32]
        filename_length = struct.unpack('>I', contents[32:36])[0]
        original_filename = contents[36:36+filename_length].decode('utf-8')
        encrypted_data = contents[36+filename_length:]
        
        # Derive key (try both key lengths)
        for key_length in [32, 16]:
            try:
                kdf = PBKDF2HMAC(
                    algorithm=hashes.SHA256(),
                    length=key_length,
                    salt=salt,
                    iterations=100000,
                    backend=default_backend()
                )
                key = kdf.derive(password.encode())
                
                # Decrypt
                cipher = Cipher(algorithms.AES(key), modes.CBC(iv), backend=default_backend())
                decryptor = cipher.decryptor()
                padded_data = decryptor.update(encrypted_data) + decryptor.finalize()
                
                # Unpad
                unpadder = padding.PKCS7(128).unpadder()
                decrypted_data = unpadder.update(padded_data) + unpadder.finalize()
                
                output = BytesIO(decrypted_data)
                output.seek(0)
                
                # Properly quote filename for Content-Disposition header
                safe_filename = original_filename.replace('"', '\\"')
                headers = {
                    "Content-Disposition": f'attachment; filename="{safe_filename}"',
                    "X-Original-Filename": safe_filename
                }
                return StreamingResponse(output, media_type="application/octet-stream", headers=headers)
            except Exception:
                continue
        
        raise HTTPException(status_code=400, detail="Incorrect password or corrupted file")
        
    except HTTPException:
        raise
    except ImportError:
        raise HTTPException(status_code=500, detail="Cryptography library not installed. Run: pip install cryptography")
    except Exception as e:
        logging.exception(f"Error decrypting file: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to decrypt file: {str(e)}")


@app.post("/change-font")
async def change_font(
    file: UploadFile = File(...),
    font_name: str = Form("helv"),
    font_size: float = Form(11.0),
    text_color: str = Form("#000000")
):
    """
    Re-render PDF with different font settings.
    This extracts text from each page and re-creates the PDF with new font.
    """
    try:
        import fitz
        
        contents = await file.read()
        pdf = fitz.open(stream=contents, filetype="pdf")
        
        # Parse color
        color_hex = text_color.lstrip('#')
        r = int(color_hex[0:2], 16) / 255.0
        g = int(color_hex[2:4], 16) / 255.0
        b = int(color_hex[4:6], 16) / 255.0
        
        # Font mapping
        font_map = {
            "helv": "helv",
            "times": "tiro",
            "courier": "cour",
            "helvetica-bold": "hebo",
            "times-bold": "tibd",
            "courier-bold": "cobo",
        }
        
        actual_font = font_map.get(font_name.lower(), "helv")
        
        # Create new PDF with modified text
        new_pdf = fitz.open()
        
        for page_num in range(len(pdf)):
            page = pdf[page_num]
            
            # Get page dimensions
            rect = page.rect
            new_page = new_pdf.new_page(width=rect.width, height=rect.height)
            
            # Copy images and drawings first (if any)
            # Get text blocks
            text_dict = page.get_text("dict")
            
            for block in text_dict.get("blocks", []):
                if block.get("type") == 0:  # Text block
                    for line in block.get("lines", []):
                        for span in line.get("spans", []):
                            text = span.get("text", "")
                            if text.strip():
                                origin = fitz.Point(span["origin"][0], span["origin"][1])
                                try:
                                    new_page.insert_text(
                                        origin,
                                        text,
                                        fontname=actual_font,
                                        fontsize=font_size,
                                        color=(r, g, b)
                                    )
                                except:
                                    # Fallback to default font
                                    new_page.insert_text(
                                        origin,
                                        text,
                                        fontsize=font_size,
                                        color=(r, g, b)
                                    )
                elif block.get("type") == 1:  # Image block
                    # Try to preserve images
                    try:
                        bbox = fitz.Rect(block["bbox"])
                        # Get images from original page and insert
                        for img in page.get_images():
                            xref = img[0]
                            base_image = pdf.extract_image(xref)
                            if base_image:
                                img_data = base_image["image"]
                                new_page.insert_image(bbox, stream=img_data)
                                break
                    except:
                        pass
        
        pdf.close()
        
        output = BytesIO()
        new_pdf.save(output)
        new_pdf.close()
        output.seek(0)
        
        return StreamingResponse(
            output,
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename=font_changed_{file.filename}"}
        )
        
    except Exception as e:
        logging.exception(f"Error changing font: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to change font: {str(e)}")


@app.get("/generate-encryption-key")
async def generate_encryption_key(length: int = 32):
    """Generate a secure random encryption key."""
    import secrets
    import string
    
    # Generate a strong random key
    chars = string.ascii_letters + string.digits + "!@#$%^&*"
    key = ''.join(secrets.choice(chars) for _ in range(length))
    
    return {
        "key": key,
        "length": length,
        "strength": "Strong" if length >= 16 else "Moderate"
    }
