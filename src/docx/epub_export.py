"""An accessible e-book (EPUB 3) from the DOCX a reader would download.

pandoc, already here for equations, does the conversion. Three things are
added because a listener needs them: printed page numbers become real page
markers with a page list ("go to page 343"), the book opens at a titled
heading, and it says what it is in its accessibility metadata.
"""
from __future__ import annotations

import re
import shutil
import tempfile
import zipfile
from html import escape
from pathlib import Path
from typing import List, Optional, Tuple

# Heading 6 is Roarly's printed page number (remediation checklist).
_FILTER = r"""
function Pandoc(doc)
  local out, waiting, count = pandoc.List(), pandoc.List(), 0
  local function flush() out:extend(waiting); waiting = pandoc.List() end
  for _, block in ipairs(doc.blocks) do
    if block.t == 'Header' and block.level == 6 then
      count = count + 1
      local label = pandoc.utils.stringify(block):gsub('[<>&"]', '')
      waiting:insert(pandoc.RawBlock('html',
        '<div epub:type="pagebreak" role="doc-pagebreak" id="page-' .. count .. '" aria-label="' .. label .. '"></div>'))
    else
      if block.t == 'Header' then
        -- After the heading, so a page never starts a chapter of its own.
        block = block:walk { Strong = function(s) return s.content end }
        out:insert(block); flush()
      else
        if #out == 0 then out:insert(pandoc.Header(1, doc.meta.title or 'Document')) end
        flush(); out:insert(block)
      end
    end
  end
  flush()
  doc.blocks = out
  return doc
end
"""
_PAGE = re.compile(r'<div epub:type="pagebreak" role="doc-pagebreak" id="(page-\d+)" aria-label="([^"]*)"')


def docx_to_epub(
    docx_path: Path,
    epub_path: Path,
    title: str,
    language: Optional[str] = None,
    author: Optional[str] = None,
) -> Path:
    """Convert into ``epub_path`` (replaced atomically)."""
    import pypandoc

    epub_path = Path(epub_path)
    epub_path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="roarly-epub-") as scratch:
        work = Path(scratch)
        (work / "pages.lua").write_text(_FILTER, encoding="utf8")
        # A plain name: pandoc must not read a document's file name as options.
        shutil.copyfile(docx_path, work / "document.docx")
        arguments = [
            f"--lua-filter={work / 'pages.lua'}", "--mathml", "--toc-depth=3", "--split-level=1",
            f"--metadata=title:{title}", f"--metadata=lang:{language or 'en'}",
        ]
        if author:
            arguments.append(f"--metadata=author:{author}")
        pypandoc.convert_file(
            str(work / "document.docx"), "epub3", format="docx", outputfile=str(work / "raw.epub"), extra_args=arguments
        )
        _add_page_list(work / "raw.epub", work / "book.epub")
        partial = epub_path.with_name(epub_path.name + ".tmp")
        shutil.copyfile(work / "book.epub", partial)
        partial.replace(epub_path)
    return epub_path


def _add_page_list(source: Path, target: Path) -> None:
    with zipfile.ZipFile(source) as book, zipfile.ZipFile(target, "w") as out:
        pages: List[Tuple[str, str]] = []
        images = False
        for name in sorted(book.namelist()):
            if name.startswith("EPUB/text/"):
                for anchor, label in _PAGE.findall(book.read(name).decode("utf8")):
                    pages.append((f"text/{Path(name).name}#{anchor}", label))
            images |= name.startswith("EPUB/media/")
        items = "".join(f'<li><a href="{escape(href)}">{label}</a></li>' for href, label in pages)
        for entry in book.infolist():
            data = book.read(entry)
            if entry.filename == "EPUB/nav.xhtml" and pages:
                data = data.replace(
                    b"</body>",
                    f'<nav epub:type="page-list" role="doc-pagelist" hidden="hidden"><h2>Pages</h2><ol>{items}</ol></nav></body>'.encode("utf8"),
                )
            elif entry.filename == "EPUB/content.opf":
                extra = ""
                if pages:
                    extra += '<meta property="schema:accessibilityFeature">pageBreakMarkers</meta>'
                    extra += '<meta property="schema:accessibilityFeature">pageNavigation</meta>'
                if images:
                    extra += '<meta property="schema:accessMode">visual</meta>'
                data = data.replace(b"</metadata>", extra.encode("utf8") + b"</metadata>")
            # The order and the uncompressed "mimetype" first entry are part of the format.
            out.writestr(entry, data)
