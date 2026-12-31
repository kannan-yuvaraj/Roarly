"""A test is skipped only when the paper it names is really absent."""
from conftest import BENCHMARK_DIR, missing_paper


def test_only_an_absent_paper_counts_as_missing(tmp_path):
    absent = BENCHMARK_DIR / "Not A Real Paper.pdf"
    assert missing_paper(f"PDF file not found: {absent}") == absent.name
    assert missing_paper(f"[Errno 2] No such file or directory: {str(absent)!r}") == absent.name

    papers = tmp_path / "benchmark" / "pdfs"
    papers.mkdir(parents=True)
    (papers / "here.pdf").write_bytes(b"%PDF-1.7")
    (papers / "placeholder.pdf").write_bytes(b"version https://git-lfs.github.com/spec/v1")
    assert missing_paper(f"PDF file not found: {papers / 'here.pdf'}") == ""
    assert missing_paper(f"Failed to open PDF '{papers / 'placeholder.pdf'}'") == "placeholder.pdf"
    assert missing_paper("PDF file not found: C:/somewhere/else.pdf") == ""
    assert missing_paper("assert 3 == 4") == ""
