"""
Pytest configuration and shared fixtures for backend tests.
"""
import pytest
import io
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import letter
from PIL import Image


@pytest.fixture(scope="session")
def sample_pdf():
    """Create a simple test PDF - shared across all tests in session."""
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


@pytest.fixture(scope="session")
def large_pdf():
    """Create a larger test PDF with multiple pages - shared across session."""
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


@pytest.fixture(scope="session")
def sample_image():
    """Create a simple test image - shared across session."""
    img = Image.new('RGB', (200, 100), color='white')
    buffer = io.BytesIO()
    img.save(buffer, format='PNG')
    buffer.seek(0)
    return buffer.getvalue()


@pytest.fixture(scope="session")
def password_protected_pdf():
    """Create a password-protected test PDF - shared across session."""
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


# Configure pytest-asyncio
def pytest_configure(config):
    config.addinivalue_line(
        "markers", "asyncio: mark test as async"
    )
