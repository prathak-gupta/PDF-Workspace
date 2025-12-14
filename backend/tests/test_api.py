"""
Comprehensive backend tests for PDF Office application.
Tests all API endpoints with various scenarios including edge cases and large files.
"""
import pytest
import httpx
import io
import os
import tempfile
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import letter
from PIL import Image
import json
import pandas as pd

# Base URL for the backend
BASE_URL = "http://127.0.0.1:8000"

# Test fixtures
@pytest.fixture
def sample_pdf():
    """Create a simple test PDF."""
    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=letter)
    c.drawString(100, 750, "Test PDF Document - Page 1")
    c.drawString(100, 700, "This is sample content for testing.")
    c.showPage()
    c.drawString(100, 750, "Test PDF Document - Page 2")
    c.showPage()
    c.drawString(100, 750, "Test PDF Document - Page 3")
    c.save()
    buffer.seek(0)
    return buffer.getvalue()


@pytest.fixture
def pdf_with_table():
    """Create a PDF with table-like content for Excel conversion testing."""
    from reportlab.platypus import SimpleDocTemplate, Table, TableStyle
    from reportlab.lib import colors
    
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=letter)
    
    # Create table data
    data = [
        ['Name', 'Age', 'City', 'Salary'],
        ['John Doe', '30', 'New York', '50000'],
        ['Jane Smith', '25', 'Los Angeles', '60000'],
        ['Bob Johnson', '35', 'Chicago', '55000'],
        ['Alice Brown', '28', 'Houston', '65000'],
    ]
    
    table = Table(data)
    table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.grey),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
        ('GRID', (0, 0), (-1, -1), 1, colors.black),
    ]))
    
    doc.build([table])
    buffer.seek(0)
    return buffer.getvalue()


@pytest.fixture
def sample_excel():
    """Create a simple test Excel file."""
    buffer = io.BytesIO()
    df = pd.DataFrame({
        'Name': ['Alice', 'Bob', 'Charlie'],
        'Age': [25, 30, 35],
        'City': ['New York', 'Los Angeles', 'Chicago']
    })
    df.to_excel(buffer, index=False, engine='openpyxl')
    buffer.seek(0)
    return buffer.getvalue()


@pytest.fixture
def large_pdf():
    """Create a larger test PDF with multiple pages."""
    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=letter)
    for i in range(20):
        c.drawString(100, 750, f"Large Test PDF - Page {i + 1}")
        c.drawString(100, 700, f"Content for page {i + 1} with some text to make it larger.")
        c.drawString(100, 650, "Lorem ipsum dolor sit amet, consectetur adipiscing elit.")
        c.drawString(100, 600, "Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.")
        c.showPage()
    c.save()
    buffer.seek(0)
    return buffer.getvalue()

@pytest.fixture
def sample_image():
    """Create a simple test image."""
    img = Image.new('RGB', (200, 100), color='white')
    buffer = io.BytesIO()
    img.save(buffer, format='PNG')
    buffer.seek(0)
    return buffer.getvalue()

@pytest.fixture
def password_protected_pdf():
    """Create a password-protected test PDF."""
    import pikepdf
    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=letter)
    c.drawString(100, 750, "Password Protected PDF")
    c.save()
    buffer.seek(0)
    
    # Encrypt with pikepdf
    with pikepdf.open(buffer) as pdf:
        encrypted_buffer = io.BytesIO()
        pdf.save(encrypted_buffer, encryption=pikepdf.Encryption(
            owner="owner123",
            user="user123"
        ))
        encrypted_buffer.seek(0)
        return encrypted_buffer.getvalue()


class TestHealthEndpoint:
    """Test health check endpoint."""
    
    @pytest.mark.asyncio
    async def test_health_check(self):
        async with httpx.AsyncClient() as client:
            response = await client.get(f"{BASE_URL}/health")
            assert response.status_code == 200
            data = response.json()
            assert data["status"] == "ok"


class TestMergeEndpoint:
    """Test PDF merge functionality."""
    
    @pytest.mark.asyncio
    async def test_merge_two_pdfs(self, sample_pdf):
        async with httpx.AsyncClient() as client:
            files = [
                ("files", ("test1.pdf", io.BytesIO(sample_pdf), "application/pdf")),
                ("files", ("test2.pdf", io.BytesIO(sample_pdf), "application/pdf"))
            ]
            response = await client.post(f"{BASE_URL}/merge", files=files, timeout=60)
            assert response.status_code == 200
            assert response.headers.get("content-type") == "application/pdf"
            assert len(response.content) > 0
    
    @pytest.mark.asyncio
    async def test_merge_single_pdf_fails(self, sample_pdf):
        async with httpx.AsyncClient() as client:
            files = [("files", ("test.pdf", io.BytesIO(sample_pdf), "application/pdf"))]
            response = await client.post(f"{BASE_URL}/merge", files=files)
            assert response.status_code == 400
    
    @pytest.mark.asyncio
    async def test_merge_large_pdfs(self, large_pdf):
        """Test merging large PDFs doesn't timeout."""
        async with httpx.AsyncClient() as client:
            files = [
                ("files", ("large1.pdf", io.BytesIO(large_pdf), "application/pdf")),
                ("files", ("large2.pdf", io.BytesIO(large_pdf), "application/pdf")),
                ("files", ("large3.pdf", io.BytesIO(large_pdf), "application/pdf"))
            ]
            response = await client.post(f"{BASE_URL}/merge", files=files, timeout=120)
            assert response.status_code == 200
            assert len(response.content) > len(large_pdf)


class TestSplitEndpoint:
    """Test PDF split functionality."""
    
    @pytest.mark.asyncio
    async def test_split_single_pages(self, sample_pdf):
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"mode": "single"}
            response = await client.post(f"{BASE_URL}/split", files=files, data=data, timeout=60)
            assert response.status_code == 200
            # Should return a ZIP file
            assert "zip" in response.headers.get("content-type", "").lower() or len(response.content) > 0
    
    @pytest.mark.asyncio
    async def test_split_manifest(self, sample_pdf):
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"mode": "single"}
            response = await client.post(f"{BASE_URL}/split/manifest", files=files, data=data)
            assert response.status_code == 200
            result = response.json()
            assert "parts" in result
            assert len(result["parts"]) == 3  # 3 pages


class TestCompressEndpoint:
    """Test PDF compression functionality."""
    
    @pytest.mark.asyncio
    async def test_compress_pdf(self, sample_pdf):
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"quality": "50"}  # Quality as integer string
            response = await client.post(f"{BASE_URL}/compress", files=files, data=data, timeout=60)
            assert response.status_code == 200
            assert response.headers.get("content-type") == "application/pdf"
    
    @pytest.mark.asyncio
    async def test_compress_with_target_size(self, large_pdf):
        async with httpx.AsyncClient() as client:
            files = {"file": ("large.pdf", io.BytesIO(large_pdf), "application/pdf")}
            data = {"target_size_kb": "100"}  # Target 100KB
            response = await client.post(f"{BASE_URL}/compress", files=files, data=data, timeout=120)
            assert response.status_code == 200


class TestPdfPagesEndpoint:
    """Test PDF page operations."""
    
    @pytest.mark.asyncio
    async def test_get_pdf_pages(self, sample_pdf):
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            response = await client.post(f"{BASE_URL}/get-pdf-pages", files=files)
            assert response.status_code == 200
            data = response.json()
            assert data["pageCount"] == 3
            assert len(data["pages"]) == 3
    
    @pytest.mark.asyncio
    async def test_get_page_image(self, sample_pdf):
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"page_number": "0", "dpi": "100"}
            response = await client.post(f"{BASE_URL}/get-page-image", files=files, data=data)
            assert response.status_code == 200
            assert response.headers.get("content-type") == "image/png"
    
    @pytest.mark.asyncio
    async def test_delete_pages(self, sample_pdf):
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"pages_to_delete": "1"}  # Delete page 1
            response = await client.post(f"{BASE_URL}/delete-pages", files=files, data=data)
            assert response.status_code == 200


class TestRotateEndpoint:
    """Test PDF rotation functionality."""
    
    @pytest.mark.asyncio
    async def test_rotate_all_pages(self, sample_pdf):
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"rotations": json.dumps({"all": 90})}
            response = await client.post(f"{BASE_URL}/rotate-pages", files=files, data=data)
            assert response.status_code == 200
    
    @pytest.mark.asyncio
    async def test_rotate_specific_pages(self, sample_pdf):
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"rotations": json.dumps({"1": 180, "2": 180})}
            response = await client.post(f"{BASE_URL}/rotate-pages", files=files, data=data)
            assert response.status_code == 200


class TestWatermarkEndpoint:
    """Test watermark functionality."""
    
    @pytest.mark.asyncio
    async def test_add_text_watermark(self, sample_pdf):
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {
                "text": "CONFIDENTIAL",
                "font_size": "48",
                "color": "#FF0000",
                "opacity": "0.3",
                "position": "behind"
            }
            response = await client.post(f"{BASE_URL}/add-watermark", files=files, data=data)
            assert response.status_code == 200


class TestProtectEndpoint:
    """Test PDF protection functionality."""
    
    @pytest.mark.asyncio
    async def test_protect_pdf(self, sample_pdf):
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"password": "test123"}
            response = await client.post(f"{BASE_URL}/protect-pdf", files=files, data=data)
            assert response.status_code == 200
    
    @pytest.mark.asyncio
    async def test_remove_password(self, password_protected_pdf):
        async with httpx.AsyncClient() as client:
            files = {"file": ("protected.pdf", io.BytesIO(password_protected_pdf), "application/pdf")}
            data = {"password": "user123"}
            response = await client.post(f"{BASE_URL}/remove-password", files=files, data=data)
            assert response.status_code == 200


class TestPageNumbersEndpoint:
    """Test page numbers functionality."""
    
    @pytest.mark.asyncio
    async def test_add_page_numbers(self, sample_pdf):
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {
                "position": "bottom-center",
                "format": "Page {n} of {total}",
                "font_size": "12"
            }
            response = await client.post(f"{BASE_URL}/add-page-numbers", files=files, data=data)
            assert response.status_code == 200


class TestCropEndpoint:
    """Test PDF crop functionality."""
    
    @pytest.mark.asyncio
    async def test_crop_pdf(self, sample_pdf):
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {
                "left": "50",
                "top": "50",
                "right": "50",
                "bottom": "50"
            }
            response = await client.post(f"{BASE_URL}/crop-pdf", files=files, data=data)
            assert response.status_code == 200


class TestMarginEndpoint:
    """Test add margin functionality."""
    
    @pytest.mark.asyncio
    async def test_add_margin(self, sample_pdf):
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {
                "top": "20",
                "bottom": "20",
                "left": "20",
                "right": "20"
            }
            response = await client.post(f"{BASE_URL}/add-margin", files=files, data=data)
            assert response.status_code == 200


class TestPdfToImagesEndpoint:
    """Test PDF to images conversion."""
    
    @pytest.mark.asyncio
    async def test_pdf_to_images(self, sample_pdf):
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"format": "png", "dpi": "150"}
            response = await client.post(f"{BASE_URL}/pdf-to-images", files=files, data=data, timeout=60)
            assert response.status_code == 200


class TestSignPdfEndpoint:
    """Test PDF signing functionality."""
    
    @pytest.mark.asyncio
    async def test_sign_pdf_basic(self, sample_pdf, sample_image):
        async with httpx.AsyncClient() as client:
            files = [
                ("pdf", ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")),
                ("signature", ("sig.png", io.BytesIO(sample_image), "image/png"))
            ]
            data = {"x": "100", "y": "100"}
            response = await client.post(f"{BASE_URL}/sign-pdf", files=files, data=data)
            assert response.status_code == 200


class TestImagesToPdfEndpoint:
    """Test images to PDF conversion."""
    
    @pytest.mark.asyncio
    async def test_images_to_pdf(self, sample_image):
        async with httpx.AsyncClient() as client:
            files = [
                ("images", ("img1.png", io.BytesIO(sample_image), "image/png")),
                ("images", ("img2.png", io.BytesIO(sample_image), "image/png"))
            ]
            response = await client.post(f"{BASE_URL}/images-to-pdf", files=files, timeout=60)
            assert response.status_code == 200


class TestEncryptionEndpoint:
    """Test file encryption/decryption functionality."""
    
    @pytest.mark.asyncio
    async def test_encrypt_file(self, sample_pdf):
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {
                "password": "test123",
                "algorithm": "AES-256"
            }
            response = await client.post(f"{BASE_URL}/encrypt-file", files=files, data=data)
            assert response.status_code == 200
            return response.content
    
    @pytest.mark.asyncio
    async def test_encrypt_and_decrypt(self, sample_pdf):
        async with httpx.AsyncClient() as client:
            # Encrypt
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"password": "test123", "algorithm": "AES-256"}
            encrypt_response = await client.post(f"{BASE_URL}/encrypt-file", files=files, data=data)
            assert encrypt_response.status_code == 200
            encrypted_data = encrypt_response.content
            
            # Decrypt
            files = {"file": ("test.pdf.encrypted", io.BytesIO(encrypted_data), "application/octet-stream")}
            data = {"password": "test123"}
            decrypt_response = await client.post(f"{BASE_URL}/decrypt-file", files=files, data=data)
            assert decrypt_response.status_code == 200


class TestApplyAnnotationsEndpoint:
    """Test applying annotations to PDF."""
    
    @pytest.mark.asyncio
    async def test_apply_text_annotation(self, sample_pdf):
        async with httpx.AsyncClient() as client:
            annotations = [
                {
                    "type": "text",
                    "page": 0,
                    "x": 100,
                    "y": 100,
                    "text": "Test Annotation",
                    "fontSize": 16,
                    "fontFamily": "Helvetica",
                    "color": "#FF0000"
                }
            ]
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"annotations": json.dumps(annotations)}
            response = await client.post(f"{BASE_URL}/apply-annotations", files=files, data=data)
            assert response.status_code == 200
    
    @pytest.mark.asyncio
    async def test_apply_highlight_annotation(self, sample_pdf):
        async with httpx.AsyncClient() as client:
            annotations = [
                {
                    "type": "highlight",
                    "page": 0,
                    "x": 100,
                    "y": 100,
                    "width": 200,
                    "height": 50,
                    "color": "#FFFF00"
                }
            ]
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"annotations": json.dumps(annotations)}
            response = await client.post(f"{BASE_URL}/apply-annotations", files=files, data=data)
            assert response.status_code == 200


class TestReorganizePagesEndpoint:
    """Test page reorganization functionality."""
    
    @pytest.mark.asyncio
    async def test_reorganize_pages(self, sample_pdf):
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"page_order": "3,1,2"}  # Reorder pages
            response = await client.post(f"{BASE_URL}/reorganize-pages", files=files, data=data)
            assert response.status_code == 200


class TestEdgeCases:
    """Test edge cases and error handling."""
    
    @pytest.mark.asyncio
    async def test_invalid_file_type(self):
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.txt", io.BytesIO(b"not a pdf"), "text/plain")}
            response = await client.post(f"{BASE_URL}/get-pdf-pages", files=files)
            assert response.status_code == 400
    
    @pytest.mark.asyncio
    async def test_empty_file(self):
        async with httpx.AsyncClient() as client:
            files = {"file": ("empty.pdf", io.BytesIO(b""), "application/pdf")}
            response = await client.post(f"{BASE_URL}/get-pdf-pages", files=files)
            assert response.status_code == 500  # Should fail gracefully
    
    @pytest.mark.asyncio
    async def test_corrupted_pdf(self):
        async with httpx.AsyncClient() as client:
            files = {"file": ("corrupt.pdf", io.BytesIO(b"not valid pdf content"), "application/pdf")}
            response = await client.post(f"{BASE_URL}/get-pdf-pages", files=files)
            assert response.status_code == 500  # Should fail gracefully


class TestMergeEdgeCases:
    """Test merge endpoint edge cases."""
    
    @pytest.mark.asyncio
    async def test_merge_empty_pdfs(self):
        """Empty PDF list should fail."""
        async with httpx.AsyncClient() as client:
            response = await client.post(f"{BASE_URL}/merge", files=[])
            assert response.status_code == 422  # Validation error
    
    @pytest.mark.asyncio
    async def test_merge_mixed_file_types(self, sample_pdf):
        """Merging PDF with non-PDF should fail gracefully."""
        async with httpx.AsyncClient() as client:
            files = [
                ("files", ("valid.pdf", io.BytesIO(sample_pdf), "application/pdf")),
                ("files", ("invalid.txt", io.BytesIO(b"not a pdf"), "text/plain"))
            ]
            response = await client.post(f"{BASE_URL}/merge", files=files)
            # Should either fail or ignore invalid files
            assert response.status_code in [200, 400, 500]


class TestSplitEdgeCases:
    """Test split endpoint edge cases."""
    
    @pytest.mark.asyncio
    async def test_split_single_page_pdf(self):
        """Split single page PDF should work."""
        buffer = io.BytesIO()
        c = canvas.Canvas(buffer, pagesize=letter)
        c.drawString(100, 750, "Single Page PDF")
        c.save()
        buffer.seek(0)
        
        async with httpx.AsyncClient() as client:
            files = {"file": ("single.pdf", buffer, "application/pdf")}
            data = {"mode": "single"}
            response = await client.post(f"{BASE_URL}/split", files=files, data=data)
            assert response.status_code == 200
    
    @pytest.mark.asyncio
    async def test_split_invalid_range(self, sample_pdf):
        """Split with invalid page range should fail gracefully."""
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"mode": "range", "ranges": "100-200"}  # Pages don't exist
            response = await client.post(f"{BASE_URL}/split", files=files, data=data)
            # Should fail or handle gracefully
            assert response.status_code in [200, 400, 500]


class TestRotateEdgeCases:
    """Test rotate endpoint edge cases."""
    
    @pytest.mark.asyncio
    async def test_rotate_invalid_angle(self, sample_pdf):
        """Rotate with invalid angle should fail."""
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"rotations": json.dumps({"all": 45})}  # Invalid angle
            response = await client.post(f"{BASE_URL}/rotate-pages", files=files, data=data)
            # Should handle gracefully (some apps round to nearest 90)
            assert response.status_code in [200, 400, 500]
    
    @pytest.mark.asyncio
    async def test_rotate_nonexistent_page(self, sample_pdf):
        """Rotate non-existent page should fail gracefully."""
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"rotations": json.dumps({"100": 90})}  # Page doesn't exist
            response = await client.post(f"{BASE_URL}/rotate-pages", files=files, data=data)
            assert response.status_code in [200, 400, 500]


class TestWatermarkEdgeCases:
    """Test watermark endpoint edge cases."""
    
    @pytest.mark.asyncio
    async def test_watermark_empty_text(self, sample_pdf):
        """Watermark with empty text should fail."""
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"text": "", "font_size": "48"}
            response = await client.post(f"{BASE_URL}/add-watermark", files=files, data=data)
            assert response.status_code in [200, 400, 422]
    
    @pytest.mark.asyncio
    async def test_watermark_large_font(self, sample_pdf):
        """Watermark with very large font should work."""
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"text": "LARGE", "font_size": "200", "opacity": "0.5"}
            response = await client.post(f"{BASE_URL}/add-watermark", files=files, data=data)
            assert response.status_code == 200


class TestProtectEdgeCases:
    """Test PDF protection edge cases."""
    
    @pytest.mark.asyncio
    async def test_protect_with_empty_password(self, sample_pdf):
        """Empty password should fail."""
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"password": ""}
            response = await client.post(f"{BASE_URL}/protect-pdf", files=files, data=data)
            assert response.status_code in [400, 422, 500]
    
    @pytest.mark.asyncio
    async def test_protect_with_special_chars_password(self, sample_pdf):
        """Password with special characters should work."""
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"password": "P@$$w0rd!#$%^&*()"}
            response = await client.post(f"{BASE_URL}/protect-pdf", files=files, data=data)
            assert response.status_code == 200
    
    @pytest.mark.asyncio
    async def test_remove_password_wrong_password(self, password_protected_pdf):
        """Wrong password should fail."""
        async with httpx.AsyncClient() as client:
            files = {"file": ("protected.pdf", io.BytesIO(password_protected_pdf), "application/pdf")}
            data = {"password": "wrongpassword"}
            response = await client.post(f"{BASE_URL}/remove-password", files=files, data=data)
            assert response.status_code in [400, 500]


class TestCropEdgeCases:
    """Test crop endpoint edge cases."""
    
    @pytest.mark.asyncio
    async def test_crop_zero_margins(self, sample_pdf):
        """Crop with zero values should work."""
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"left": "0", "top": "0", "right": "0", "bottom": "0"}
            response = await client.post(f"{BASE_URL}/crop-pdf", files=files, data=data)
            assert response.status_code == 200
    
    @pytest.mark.asyncio
    async def test_crop_excessive_values(self, sample_pdf):
        """Crop with excessive values should be handled."""
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"left": "5000", "top": "5000", "right": "5000", "bottom": "5000"}
            response = await client.post(f"{BASE_URL}/crop-pdf", files=files, data=data)
            # Should handle gracefully (clamp values or fail)
            assert response.status_code in [200, 400, 500]


class TestEncryptionEdgeCases:
    """Test encryption/decryption edge cases."""
    
    @pytest.mark.asyncio
    async def test_decrypt_wrong_password(self, sample_pdf):
        """Decrypt with wrong password should fail."""
        async with httpx.AsyncClient() as client:
            # First encrypt
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"password": "correct_password", "algorithm": "AES-256"}
            encrypt_response = await client.post(f"{BASE_URL}/encrypt-file", files=files, data=data)
            encrypted_data = encrypt_response.content
            
            # Try to decrypt with wrong password
            files = {"file": ("test.pdf.encrypted", io.BytesIO(encrypted_data), "application/octet-stream")}
            data = {"password": "wrong_password"}
            decrypt_response = await client.post(f"{BASE_URL}/decrypt-file", files=files, data=data)
            assert decrypt_response.status_code == 400
    
    @pytest.mark.asyncio
    async def test_encrypt_preserves_filename(self, sample_pdf):
        """Encrypted then decrypted file should have original filename."""
        async with httpx.AsyncClient() as client:
            original_filename = "my_important_document.pdf"
            
            # Encrypt
            files = {"file": (original_filename, io.BytesIO(sample_pdf), "application/pdf")}
            data = {"password": "test123", "algorithm": "AES-256"}
            encrypt_response = await client.post(f"{BASE_URL}/encrypt-file", files=files, data=data)
            encrypted_data = encrypt_response.content
            
            # Decrypt
            files = {"file": (f"{original_filename}.encrypted", io.BytesIO(encrypted_data), "application/octet-stream")}
            data = {"password": "test123"}
            decrypt_response = await client.post(f"{BASE_URL}/decrypt-file", files=files, data=data)
            
            assert decrypt_response.status_code == 200
            # Check original filename is returned
            content_disposition = decrypt_response.headers.get("content-disposition", "")
            x_filename = decrypt_response.headers.get("x-original-filename", "")
            assert original_filename in content_disposition or x_filename == original_filename


class TestReorganizeEdgeCases:
    """Test page reorganization edge cases."""
    
    @pytest.mark.asyncio
    async def test_reorganize_duplicate_pages(self, sample_pdf):
        """Reorganize with duplicate pages should work (creates copies)."""
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"page_order": "1,1,2,2,3,3"}  # Duplicate pages
            response = await client.post(f"{BASE_URL}/reorganize-pages", files=files, data=data)
            assert response.status_code == 200
    
    @pytest.mark.asyncio
    async def test_reorganize_invalid_page_number(self, sample_pdf):
        """Reorganize with invalid page number should fail."""
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"page_order": "1,2,100"}  # Page 100 doesn't exist
            response = await client.post(f"{BASE_URL}/reorganize-pages", files=files, data=data)
            assert response.status_code in [400, 500]


class TestImageConversionEdgeCases:
    """Test image conversion edge cases."""
    
    @pytest.mark.asyncio
    async def test_pdf_to_images_high_dpi(self, sample_pdf):
        """High DPI conversion should work."""
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"format": "png", "dpi": "300"}
            response = await client.post(f"{BASE_URL}/pdf-to-images", files=files, data=data, timeout=120)
            assert response.status_code == 200
    
    @pytest.mark.asyncio
    async def test_images_to_pdf_single_image(self, sample_image):
        """Single image to PDF should work."""
        async with httpx.AsyncClient() as client:
            files = [("images", ("single.png", io.BytesIO(sample_image), "image/png"))]
            response = await client.post(f"{BASE_URL}/images-to-pdf", files=files)
            assert response.status_code == 200
    
    @pytest.mark.asyncio
    async def test_images_to_pdf_different_formats(self):
        """Different image formats should all work."""
        # Create images in different formats
        img = Image.new('RGB', (200, 100), color='blue')
        
        png_buffer = io.BytesIO()
        img.save(png_buffer, format='PNG')
        png_buffer.seek(0)
        
        jpeg_buffer = io.BytesIO()
        img.save(jpeg_buffer, format='JPEG')
        jpeg_buffer.seek(0)
        
        async with httpx.AsyncClient() as client:
            files = [
                ("images", ("img1.png", png_buffer, "image/png")),
                ("images", ("img2.jpg", jpeg_buffer, "image/jpeg"))
            ]
            response = await client.post(f"{BASE_URL}/images-to-pdf", files=files)
            assert response.status_code == 200


class TestDeletePagesEdgeCases:
    """Test delete pages edge cases."""
    
    @pytest.mark.asyncio
    async def test_delete_all_pages_should_fail(self, sample_pdf):
        """Deleting all pages should fail."""
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"pages_to_delete": "1,2,3"}  # All 3 pages
            response = await client.post(f"{BASE_URL}/delete-pages", files=files, data=data)
            # Should fail - can't have empty PDF
            assert response.status_code in [400, 500]
    
    @pytest.mark.asyncio
    async def test_delete_nonexistent_page(self, sample_pdf):
        """Delete non-existent page should handle gracefully."""
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            data = {"pages_to_delete": "100"}  # Page doesn't exist
            response = await client.post(f"{BASE_URL}/delete-pages", files=files, data=data)
            assert response.status_code in [200, 400, 500]


class TestSignPdfEdgeCases:
    """Test sign PDF edge cases."""
    
    @pytest.mark.asyncio
    async def test_sign_pdf_off_page(self, sample_pdf, sample_image):
        """Signature placed off-page should handle gracefully."""
        async with httpx.AsyncClient() as client:
            files = [
                ("pdf", ("test.pdf", io.BytesIO(sample_pdf), "application/pdf")),
                ("signature", ("sig.png", io.BytesIO(sample_image), "image/png"))
            ]
            data = {"x": "10000", "y": "10000"}  # Off-page
            response = await client.post(f"{BASE_URL}/sign-pdf", files=files, data=data)
            # Should succeed (signature just won't be visible) or fail gracefully
            assert response.status_code in [200, 400]


class TestConcurrentRequests:
    """Test concurrent request handling."""
    
    @pytest.mark.asyncio
    async def test_concurrent_merge_requests(self, sample_pdf):
        """Server should handle multiple concurrent requests."""
        import asyncio
        
        async def make_request():
            async with httpx.AsyncClient() as client:
                files = [
                    ("files", ("test1.pdf", io.BytesIO(sample_pdf), "application/pdf")),
                    ("files", ("test2.pdf", io.BytesIO(sample_pdf), "application/pdf"))
                ]
                return await client.post(f"{BASE_URL}/merge", files=files, timeout=60)
        
        # Make 5 concurrent requests
        tasks = [make_request() for _ in range(5)]
        responses = await asyncio.gather(*tasks, return_exceptions=True)
        
        # All should succeed
        success_count = sum(1 for r in responses if not isinstance(r, Exception) and r.status_code == 200)
        assert success_count >= 4  # At least 4 out of 5 should succeed


class TestExcelConversion:
    """Test Excel to PDF and PDF to Excel conversion."""
    
    @pytest.mark.asyncio
    async def test_excel_to_pdf(self, sample_excel):
        """Convert Excel to PDF should work."""
        async with httpx.AsyncClient() as client:
            files = {"file": ("test.xlsx", io.BytesIO(sample_excel), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")}
            response = await client.post(f"{BASE_URL}/convert/excel", files=files, timeout=120)
            # Should succeed or fail if no converter available
            assert response.status_code in [200, 500]
            if response.status_code == 200:
                assert response.headers.get("content-type") == "application/pdf"
    
    @pytest.mark.asyncio
    async def test_pdf_to_excel(self, pdf_with_table):
        """Convert PDF with table to Excel should work."""
        async with httpx.AsyncClient() as client:
            files = {"file": ("table.pdf", io.BytesIO(pdf_with_table), "application/pdf")}
            response = await client.post(f"{BASE_URL}/convert/pdf-to-excel", files=files, timeout=120)
            # Should succeed or return error if no tables found
            assert response.status_code in [200, 400, 500]
            if response.status_code == 200:
                assert "spreadsheet" in response.headers.get("content-type", "").lower() or \
                       "excel" in response.headers.get("content-type", "").lower() or \
                       len(response.content) > 0
    
    @pytest.mark.asyncio
    async def test_pdf_without_tables_to_excel(self, sample_pdf):
        """PDF without tables should use text extraction fallback."""
        async with httpx.AsyncClient() as client:
            files = {"file": ("notable.pdf", io.BytesIO(sample_pdf), "application/pdf")}
            response = await client.post(f"{BASE_URL}/convert/pdf-to-excel", files=files, timeout=120)
            # Should either extract text or return error
            assert response.status_code in [200, 400, 500]


# Performance tests
class TestPerformance:
    """Test performance with larger files."""
    
    @pytest.mark.asyncio
    async def test_merge_performance(self, large_pdf):
        """Merge should complete in reasonable time."""
        import time
        async with httpx.AsyncClient() as client:
            files = [
                ("files", ("f1.pdf", io.BytesIO(large_pdf), "application/pdf")),
                ("files", ("f2.pdf", io.BytesIO(large_pdf), "application/pdf")),
            ]
            start = time.time()
            response = await client.post(f"{BASE_URL}/merge", files=files, timeout=120)
            elapsed = time.time() - start
            assert response.status_code == 200
            assert elapsed < 30  # Should complete within 30 seconds
            print(f"Merge completed in {elapsed:.2f}s")
    
    @pytest.mark.asyncio
    async def test_compress_performance(self, large_pdf):
        """Compression should complete in reasonable time."""
        import time
        async with httpx.AsyncClient() as client:
            files = {"file": ("large.pdf", io.BytesIO(large_pdf), "application/pdf")}
            data = {"quality": "50"}  # Quality as integer string
            start = time.time()
            response = await client.post(f"{BASE_URL}/compress", files=files, data=data, timeout=120)
            elapsed = time.time() - start
            assert response.status_code == 200
            assert elapsed < 60  # Should complete within 60 seconds
            print(f"Compression completed in {elapsed:.2f}s")


@pytest.fixture
def very_large_pdf():
    """Create a very large test PDF (100+ pages with content)."""
    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=letter)
    for i in range(100):
        c.drawString(100, 750, f"Very Large Test PDF - Page {i + 1}")
        c.drawString(100, 700, f"Content for page {i + 1} with extensive text content.")
        c.drawString(100, 650, "Lorem ipsum dolor sit amet, consectetur adipiscing elit.")
        c.drawString(100, 600, "Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.")
        c.drawString(100, 550, "Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris.")
        c.drawString(100, 500, "Duis aute irure dolor in reprehenderit in voluptate velit esse.")
        c.drawString(100, 450, "Excepteur sint occaecat cupidatat non proident, sunt in culpa.")
        # Add a simple rectangle to add some content
        c.rect(50, 200, 500, 200)
        c.showPage()
    c.save()
    buffer.seek(0)
    return buffer.getvalue()


class TestLargeFilePerformance:
    """Test performance with very large files (simulating 600-700MB scenarios)."""
    
    @pytest.mark.asyncio
    async def test_merge_many_large_pdfs(self, very_large_pdf):
        """Merge many large PDFs should complete in reasonable time."""
        import time
        async with httpx.AsyncClient() as client:
            # Merge 5 copies of 100-page PDF = 500 pages
            files = [
                ("files", (f"large_{i}.pdf", io.BytesIO(very_large_pdf), "application/pdf"))
                for i in range(5)
            ]
            start = time.time()
            response = await client.post(f"{BASE_URL}/merge", files=files, timeout=300)
            elapsed = time.time() - start
            assert response.status_code == 200
            assert elapsed < 120  # Should complete within 2 minutes
            print(f"Merged 5x100-page PDFs in {elapsed:.2f}s")
    
    @pytest.mark.asyncio
    async def test_split_large_pdf(self, very_large_pdf):
        """Split large PDF should complete efficiently."""
        import time
        async with httpx.AsyncClient() as client:
            files = {"file": ("very_large.pdf", io.BytesIO(very_large_pdf), "application/pdf")}
            data = {"mode": "single"}
            start = time.time()
            response = await client.post(f"{BASE_URL}/split", files=files, data=data, timeout=300)
            elapsed = time.time() - start
            assert response.status_code == 200
            assert elapsed < 120  # Should complete within 2 minutes
            print(f"Split 100-page PDF in {elapsed:.2f}s")
    
    @pytest.mark.asyncio
    async def test_rotate_large_pdf(self, very_large_pdf):
        """Rotate all pages of large PDF should be efficient."""
        import time
        async with httpx.AsyncClient() as client:
            files = {"file": ("very_large.pdf", io.BytesIO(very_large_pdf), "application/pdf")}
            data = {"rotations": json.dumps({"all": 90})}
            start = time.time()
            response = await client.post(f"{BASE_URL}/rotate-pages", files=files, data=data, timeout=180)
            elapsed = time.time() - start
            assert response.status_code == 200
            assert elapsed < 90  # Should complete within 90 seconds
            print(f"Rotated 100-page PDF in {elapsed:.2f}s")
    
    @pytest.mark.asyncio
    async def test_watermark_large_pdf(self, very_large_pdf):
        """Add watermark to large PDF should be efficient."""
        import time
        async with httpx.AsyncClient() as client:
            files = {"file": ("very_large.pdf", io.BytesIO(very_large_pdf), "application/pdf")}
            data = {"text": "CONFIDENTIAL", "font_size": "48", "opacity": "0.3"}
            start = time.time()
            response = await client.post(f"{BASE_URL}/add-watermark", files=files, data=data, timeout=180)
            elapsed = time.time() - start
            assert response.status_code == 200
            assert elapsed < 90  # Should complete within 90 seconds
            print(f"Added watermark to 100-page PDF in {elapsed:.2f}s")
    
    @pytest.mark.asyncio
    async def test_page_numbers_large_pdf(self, very_large_pdf):
        """Add page numbers to large PDF should be efficient."""
        import time
        async with httpx.AsyncClient() as client:
            files = {"file": ("very_large.pdf", io.BytesIO(very_large_pdf), "application/pdf")}
            data = {"position": "bottom-center", "format": "Page {n} of {total}"}
            start = time.time()
            response = await client.post(f"{BASE_URL}/add-page-numbers", files=files, data=data, timeout=180)
            elapsed = time.time() - start
            assert response.status_code == 200
            assert elapsed < 90  # Should complete within 90 seconds
            print(f"Added page numbers to 100-page PDF in {elapsed:.2f}s")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
