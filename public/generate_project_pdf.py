#!/usr/bin/env python3
"""
Apex Redline Garage — Complete Project Documentation PDF Generator
==================================================================
Zero-dependency pure-Python script (uses only the Python standard library)
that generates a richly styled, multi-page PDF explaining every file,
component, data structure, algorithm, C++17 implementation, API route,
Firebase security rule, deployment config, and test in the project.

Usage:
    python3 generate_project_pdf.py
    python3 generate_project_pdf.py --output My_Docs.pdf

Output:
    Apex_Redline_Garage_Documentation.pdf (US Letter, 612 x 792 pt)
"""

from __future__ import annotations

import argparse
import datetime
import os
import sys
from typing import List, Optional, Sequence, Tuple

# ---------------------------------------------------------------------------
# Page Geometry & Brand Palette (Apex Redline Garage)
# ---------------------------------------------------------------------------
PAGE_W = 612.0   # US Letter width in points (8.5 in)
PAGE_H = 792.0   # US Letter height in points (11.0 in)
MARGIN_X = 40.0
CONTENT_W = PAGE_W - 2 * MARGIN_X
TOP_Y = PAGE_H - 52.0
BOTTOM_Y = 46.0

# RGB tuples normalized to [0.0, 1.0]
C_OBSIDIAN = (0.039, 0.039, 0.055)   # #0A0A0E (dark surfaces / cover)
C_INK      = (0.090, 0.098, 0.125)   # #171920 (primary body text on light)
C_MUTED    = (0.340, 0.365, 0.415)   # #575D6A (captions / secondary text)
C_LIGHT_BG = (0.965, 0.969, 0.978)   # #F6F7F9 (subtle card / zebra tint)
C_CODE_BG  = (0.055, 0.059, 0.082)   # #0E0F15 (dark code block canvas)
C_CODE_TXT = (0.910, 0.922, 0.945)   # #E8EBF1 (code text)
C_CODE_CMT = (0.560, 0.610, 0.690)   # #8F9CB0 (comments inside code)
C_CODE_HDR = (0.110, 0.118, 0.155)   # #1C1E27 (code header bar)
C_BORDER   = (0.835, 0.851, 0.882)   # #D5D9E1 (hairlines / table rules)
C_WHITE    = (1.0, 1.0, 1.0)
C_RED      = (0.890, 0.145, 0.110)   # #E3251C (print-tuned Redline accent)
C_RED_NEON = (1.0, 0.165, 0.122)     # #FF2A1F (dark-bg Redline accent)
C_RED_SOFT = (0.992, 0.935, 0.932)   # #FDEEEE (callout tint)
C_AMBER    = (0.840, 0.520, 0.040)   # #D6850A (Thread Theory amber)
C_AMB_SOFT = (0.995, 0.965, 0.905)   # #FEF6E7 (amber callout tint)
C_EMERALD  = (0.075, 0.530, 0.345)   # #138758 (O(1) / verified green)
C_SLATE_LT = (0.720, 0.750, 0.800)   # light slate on dark cover
C_BLUE     = (0.145, 0.390, 0.780)   # #2563C7 (API / cloud accent)
C_BLUE_SFT = (0.925, 0.955, 0.995)   # #ECF3FE (info callout tint)
C_PURPLE   = (0.480, 0.250, 0.780)   # #7A40C7 (Firebase accent)
C_PUR_SFT  = (0.955, 0.935, 0.995)   # #F4EEFE

# ---------------------------------------------------------------------------
# Text Sanitization & Width Estimation (Standard PDF Type1 Helvetica/Courier)
# ---------------------------------------------------------------------------
UNICODE_MAP = {
    "\u2014": "--",     # em dash
    "\u2013": "-",      # en dash
    "\u2018": "'",      # left single quote
    "\u2019": "'",      # right single quote
    "\u201c": '"',      # left double quote
    "\u201d": '"',      # right double quote
    "\u2026": "...",    # ellipsis
    "\u2022": "*",      # bullet
    "\u00b7": "|",      # middle dot
    "\u00d7": "x",      # multiplication sign
    "\u2192": "->",     # right arrow
    "\u2190": "<-",     # left arrow
    "\u2194": "<->",    # bidirectional arrow
    "\u2264": "<=",     # <=
    "\u2265": ">=",     # >=
    "\u2260": "!=",     # !=
    "\u00b2": "^2",     # superscript 2
    "\u00b3": "^3",     # superscript 3
    "\u00b1": "+/-",    # plus-minus
    "\u2500": "-",      # box horizontal
    "\u2502": "|",      # box vertical
    "\u251c": "|--",    # box tee
    "\u2514": "`--",    # box corner
}


def clean_text(text: str) -> str:
    """Convert Unicode typography into safe ASCII/WinAnsi for PDF Type1 fonts."""
    out = []
    for ch in text:
        if ch in UNICODE_MAP:
            out.append(UNICODE_MAP[ch])
        elif ord(ch) < 128:
            out.append(ch)
        else:
            # Strip unsupported non-ASCII symbols cleanly
            out.append("")
    return "".join(out)


def pdf_escape(text: str) -> str:
    """Escape backslashes and parentheses inside PDF string literals."""
    s = clean_text(text)
    return s.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


# Approximate Helvetica average widths (fraction of font size) per character class
def char_width_em(ch: str, font_key: str) -> float:
    if font_key in ("F4", "F5"):  # Courier / Courier-Bold (fixed pitch)
        return 0.60
    bold_boost = 1.055 if font_key == "F2" else 1.0
    if ch in "ilI1.,:;'|!j":
        return 0.27 * bold_boost
    if ch in " ()[]{}-tf/\\":
        return 0.33 * bold_boost
    if ch in "r":
        return 0.36 * bold_boost
    if ch in "mwMW":
        return 0.84 * bold_boost
    if ch in "ABCDEFGHKNOPQRSTUVXYZ":
        return 0.68 * bold_boost
    if ch in "@#%":
        return 0.88 * bold_boost
    if ch.isdigit():
        return 0.56 * bold_boost
    return 0.53 * bold_boost


def text_width(text: str, font_key: str, font_size: float) -> float:
    s = clean_text(text)
    return sum(char_width_em(c, font_key) for c in s) * font_size


def wrap_text(text: str, font_key: str, font_size: float, max_width: float) -> List[str]:
    """Word-wrap text accurately using approximate font glyph widths."""
    s = clean_text(text)
    if not s:
        return [""]
    lines: List[str] = []
    for para in s.split("\n"):
        words = para.split(" ")
        current = ""
        for word in words:
            candidate = word if not current else f"{current} {word}"
            if text_width(candidate, font_key, font_size) <= max_width:
                current = candidate
            else:
                if current:
                    lines.append(current)
                # Handle ultra-long tokens (URLs, file paths) by hard splitting
                if text_width(word, font_key, font_size) > max_width:
                    chunk = ""
                    for ch in word:
                        if text_width(chunk + ch, font_key, font_size) <= max_width:
                            chunk += ch
                        else:
                            if chunk:
                                lines.append(chunk)
                            chunk = ch
                    current = chunk
                else:
                    current = word
        lines.append(current)
    return lines


# ---------------------------------------------------------------------------
# Low-Level Pure-Python PDF 1.4 Document Builder
# ---------------------------------------------------------------------------
class PDFPage:
    """Collects vector graphics and text commands for a single PDF page."""

    def __init__(self, width: float = PAGE_W, height: float = PAGE_H) -> None:
        self.width = width
        self.height = height
        self.ops: List[str] = []

    def _rgb(self, c: Tuple[float, float, float]) -> str:
        return f"{c[0]:.3f} {c[1]:.3f} {c[2]:.3f}"

    def set_fill(self, c: Tuple[float, float, float]) -> None:
        self.ops.append(f"{self._rgb(c)} rg")

    def set_stroke(self, c: Tuple[float, float, float]) -> None:
        self.ops.append(f"{self._rgb(c)} RG")

    def set_line_width(self, w: float) -> None:
        self.ops.append(f"{w:.2f} w")

    def rect(
        self,
        x: float,
        y: float,
        w: float,
        h: float,
        fill: Optional[Tuple[float, float, float]] = None,
        stroke: Optional[Tuple[float, float, float]] = None,
        lw: float = 0.75,
    ) -> None:
        if fill is None and stroke is None:
            return
        self.ops.append("q")
        if fill is not None:
            self.set_fill(fill)
        if stroke is not None:
            self.set_stroke(stroke)
            self.set_line_width(lw)
        self.ops.append(f"{x:.2f} {y:.2f} {w:.2f} {h:.2f} re")
        if fill is not None and stroke is not None:
            self.ops.append("B")
        elif fill is not None:
            self.ops.append("f")
        else:
            self.ops.append("S")
        self.ops.append("Q")

    def rounded_rect(
        self,
        x: float,
        y: float,
        w: float,
        h: float,
        r: float = 5.0,
        fill: Optional[Tuple[float, float, float]] = None,
        stroke: Optional[Tuple[float, float, float]] = None,
        lw: float = 0.75,
    ) -> None:
        """Draw a crisp rounded rectangle using cubic Bezier quarter-circles."""
        r = min(r, w / 2.0, h / 2.0)
        k = 0.5522847498 * r
        self.ops.append("q")
        if fill is not None:
            self.set_fill(fill)
        if stroke is not None:
            self.set_stroke(stroke)
            self.set_line_width(lw)
        p = self.ops
        p.append(f"{x + r:.2f} {y:.2f} m")
        p.append(f"{x + w - r:.2f} {y:.2f} l")
        p.append(f"{x + w - r + k:.2f} {y:.2f} {x + w:.2f} {y + r - k:.2f} {x + w:.2f} {y + r:.2f} c")
        p.append(f"{x + w:.2f} {y + h - r:.2f} l")
        p.append(f"{x + w:.2f} {y + h - r + k:.2f} {x + w - r + k:.2f} {y + h:.2f} {x + w - r:.2f} {y + h:.2f} c")
        p.append(f"{x + r:.2f} {y + h:.2f} l")
        p.append(f"{x + r - k:.2f} {y + h:.2f} {x:.2f} {y + h - r + k:.2f} {x:.2f} {y + h - r:.2f} c")
        p.append(f"{x:.2f} {y + r:.2f} l")
        p.append(f"{x:.2f} {y + r - k:.2f} {x + r - k:.2f} {y:.2f} {x + r:.2f} {y:.2f} c")
        if fill is not None and stroke is not None:
            p.append("B")
        elif fill is not None:
            p.append("f")
        else:
            p.append("S")
        p.append("Q")

    def line(
        self,
        x1: float,
        y1: float,
        x2: float,
        y2: float,
        color: Tuple[float, float, float] = C_BORDER,
        lw: float = 0.75,
        dashed: bool = False,
    ) -> None:
        self.ops.append("q")
        self.set_stroke(color)
        self.set_line_width(lw)
        if dashed:
            self.ops.append("[3 2] 0 d")
        self.ops.append(f"{x1:.2f} {y1:.2f} m {x2:.2f} {y2:.2f} l S")
        self.ops.append("Q")

    def arrow(
        self,
        x1: float,
        y1: float,
        x2: float,
        y2: float,
        color: Tuple[float, float, float] = C_MUTED,
        lw: float = 1.1,
        head_size: float = 4.5,
    ) -> None:
        """Draw a straight directional connector with a filled triangular arrowhead."""
        import math
        self.line(x1, y1, x2, y2, color=color, lw=lw)
        ang = math.atan2(y2 - y1, x2 - x1)
        ax1 = x2 - head_size * math.cos(ang - 0.45)
        ay1 = y2 - head_size * math.sin(ang - 0.45)
        ax2 = x2 - head_size * math.cos(ang + 0.45)
        ay2 = y2 - head_size * math.sin(ang + 0.45)
        self.ops.append("q")
        self.set_fill(color)
        self.ops.append(
            f"{x2:.2f} {y2:.2f} m {ax1:.2f} {ay1:.2f} l {ax2:.2f} {ay2:.2f} l h f"
        )
        self.ops.append("Q")

    def text(
        self,
        x: float,
        y: float,
        content: str,
        font: str = "F1",
        size: float = 9.0,
        color: Tuple[float, float, float] = C_INK,
        align: str = "left",
    ) -> None:
        esc = pdf_escape(content)
        tx = x
        if align == "center":
            tx = x - text_width(content, font, size) / 2.0
        elif align == "right":
            tx = x - text_width(content, font, size)
        self.ops.append("q")
        self.set_fill(color)
        self.ops.append(f"BT /{font} {size:.2f} Tf 1 0 0 1 {tx:.2f} {y:.2f} Tm ({esc}) Tj ET")
        self.ops.append("Q")

    def content_bytes(self) -> bytes:
        return ("\n".join(self.ops) + "\n").encode("latin-1", errors="replace")


class PDFDocument:
    """High-level layout engine supporting flowing prose, tables, diagrams & bookmarks."""

    def __init__(self, title: str, author: str) -> None:
        self.title = title
        self.author = author
        self.pages: List[PDFPage] = []
        self.bookmarks: List[Tuple[str, int]] = []  # (label, 0-based page index)
        self.cur_page: Optional[PDFPage] = None
        self.y: float = TOP_Y
        self.cur_section_label: str = "Overview"

    def new_page(self, dark: bool = False, chrome: bool = True, section_label: Optional[str] = None) -> PDFPage:
        page = PDFPage()
        self.pages.append(page)
        self.cur_page = page
        if section_label is not None:
            self.cur_section_label = section_label
        if dark:
            page.rect(0, 0, PAGE_W, PAGE_H, fill=C_OBSIDIAN)
        else:
            page.rect(0, 0, PAGE_W, PAGE_H, fill=C_WHITE)
        if chrome:
            # Top hairline header
            page.rect(0, PAGE_H - 4.0, PAGE_W, 4.0, fill=C_RED)
            page.text(
                MARGIN_X,
                PAGE_H - 28.0,
                "APEX REDLINE GARAGE",
                font="F2",
                size=7.5,
                color=C_RED,
            )
            page.text(
                MARGIN_X + 106.0,
                PAGE_H - 28.0,
                f"|  {self.cur_section_label}",
                font="F1",
                size=7.5,
                color=C_MUTED,
            )
            page.text(
                PAGE_W - MARGIN_X,
                PAGE_H - 28.0,
                "TECHNICAL ARCHITECTURE & CS-250 REFERENCE",
                font="F1",
                size=7.0,
                color=C_MUTED,
                align="right",
            )
            page.line(MARGIN_X, PAGE_H - 35.0, PAGE_W - MARGIN_X, PAGE_H - 35.0, color=C_BORDER, lw=0.6)
        self.y = TOP_Y
        return page

    def add_bookmark(self, label: str) -> None:
        idx = max(0, len(self.pages) - 1)
        self.bookmarks.append((label, idx))

    def ensure_space(self, height: float) -> None:
        if self.cur_page is None or (self.y - height) < BOTTOM_Y:
            self.new_page(chrome=True)

    def section_banner(self, num: str, title: str, subtitle: str, bookmark: bool = True) -> None:
        self.cur_section_label = f"{num}  {title}"
        if self.cur_page is None or self.y < 140.0:
            self.new_page(chrome=True, section_label=self.cur_section_label)
        p = self.cur_page
        assert p is not None
        if bookmark:
            self.add_bookmark(f"{num} {title}")
        banner_h = 46.0
        top = self.y
        p.rounded_rect(MARGIN_X, top - banner_h, CONTENT_W, banner_h, r=4.0, fill=C_OBSIDIAN)
        p.rect(MARGIN_X, top - banner_h, 5.0, banner_h, fill=C_RED)
        p.text(MARGIN_X + 14.0, top - 16.0, f"SECTION {num}", font="F2", size=7.2, color=C_RED_NEON)
        p.text(MARGIN_X + 14.0, top - 30.5, title, font="F2", size=14.0, color=C_WHITE)
        p.text(MARGIN_X + 14.0, top - 40.5, subtitle, font="F1", size=7.8, color=C_SLATE_LT)
        self.y = top - banner_h - 14.0

    def heading(self, text: str, space_before: float = 8.0) -> None:
        self.ensure_space(space_before + 24.0)
        assert self.cur_page is not None
        self.y -= space_before
        self.cur_page.rect(MARGIN_X, self.y - 2.0, 3.0, 11.5, fill=C_RED)
        self.cur_page.text(MARGIN_X + 8.0, self.y, text, font="F2", size=10.5, color=C_OBSIDIAN)
        self.y -= 14.0

    def paragraph(self, text: str, size: float = 8.4, lead: float = 12.2, color: Tuple[float, float, float] = C_INK, space_after: float = 6.0) -> None:
        lines = wrap_text(text, "F1", size, CONTENT_W)
        for line in lines:
            self.ensure_space(lead + 2.0)
            assert self.cur_page is not None
            self.cur_page.text(MARGIN_X, self.y, line, font="F1", size=size, color=color)
            self.y -= lead
        self.y -= space_after

    def bullets(self, items: Sequence[Tuple[str, str]], size: float = 8.1, lead: float = 11.6, space_after: float = 5.0) -> None:
        for bold_prefix, body in items:
            full = f"{bold_prefix}: {body}" if bold_prefix else body
            lines = wrap_text(full, "F1", size, CONTENT_W - 14.0)
            self.ensure_space(lead * min(len(lines), 2) + 4.0)
            assert self.cur_page is not None
            # Red bullet square
            self.cur_page.rect(MARGIN_X + 2.0, self.y + 1.5, 3.2, 3.2, fill=C_RED)
            first = True
            for line in lines:
                self.ensure_space(lead + 2.0)
                if first and bold_prefix:
                    prefix_txt = f"{bold_prefix}: "
                    pw = text_width(prefix_txt, "F2", size)
                    if line.startswith(clean_text(prefix_txt)):
                        rest = line[len(clean_text(prefix_txt)):]
                        self.cur_page.text(MARGIN_X + 10.5, self.y, prefix_txt, font="F2", size=size, color=C_OBSIDIAN)
                        self.cur_page.text(MARGIN_X + 10.5 + pw, self.y, rest, font="F1", size=size, color=C_INK)
                    else:
                        self.cur_page.text(MARGIN_X + 10.5, self.y, line, font="F1", size=size, color=C_INK)
                else:
                    self.cur_page.text(MARGIN_X + 10.5, self.y, line, font="F1", size=size, color=C_INK)
                first = False
                self.y -= lead
            self.y -= 1.8
        self.y -= space_after

    def callout(
        self,
        title: str,
        body: str,
        accent: Tuple[float, float, float] = C_RED,
        bg: Tuple[float, float, float] = C_RED_SOFT,
    ) -> None:
        lines = wrap_text(body, "F1", 8.0, CONTENT_W - 22.0)
        box_h = 22.0 + len(lines) * 11.2
        self.ensure_space(box_h + 6.0)
        assert self.cur_page is not None
        top = self.y
        self.cur_page.rounded_rect(MARGIN_X, top - box_h, CONTENT_W, box_h, r=3.5, fill=bg, stroke=accent, lw=0.6)
        self.cur_page.rect(MARGIN_X, top - box_h, 3.8, box_h, fill=accent)
        self.cur_page.text(MARGIN_X + 11.0, top - 12.5, title, font="F2", size=8.2, color=accent)
        cy = top - 24.0
        for line in lines:
            self.cur_page.text(MARGIN_X + 11.0, cy, line, font="F1", size=8.0, color=C_INK)
            cy -= 11.2
        self.y = top - box_h - 8.0

    def table(
        self,
        headers: Sequence[str],
        rows: Sequence[Sequence[str]],
        col_widths: Sequence[float],
        font_size: float = 7.3,
        mono_cols: Sequence[int] = (),
        bold_cols: Sequence[int] = (0,),
        row_pad: float = 4.2,
    ) -> None:
        assert abs(sum(col_widths) - CONTENT_W) < 2.0, f"Column widths sum to {sum(col_widths)}, expected {CONTENT_W}"
        header_h = 18.0
        line_h = font_size + 2.7

        def draw_header() -> None:
            assert self.cur_page is not None
            top = self.y
            self.cur_page.rect(MARGIN_X, top - header_h, CONTENT_W, header_h, fill=C_OBSIDIAN)
            self.cur_page.rect(MARGIN_X, top - header_h, CONTENT_W, 1.4, fill=C_RED)
            cx = MARGIN_X
            for i, h in enumerate(headers):
                self.cur_page.text(cx + 5.0, top - 12.0, h, font="F2", size=7.1, color=C_WHITE)
                cx += col_widths[i]
            self.y = top - header_h

        self.ensure_space(header_h + 24.0)
        draw_header()

        for r_idx, row in enumerate(rows):
            wrapped_cells: List[List[str]] = []
            max_lines = 1
            for c_idx, cell in enumerate(row):
                fk = "F4" if c_idx in mono_cols else ("F2" if c_idx in bold_cols else "F1")
                wl = wrap_text(cell, fk, font_size, col_widths[c_idx] - 9.0)
                wrapped_cells.append(wl)
                max_lines = max(max_lines, len(wl))
            rh = max_lines * line_h + row_pad * 2.0
            if (self.y - rh) < BOTTOM_Y:
                self.new_page(chrome=True)
                draw_header()
            assert self.cur_page is not None
            top = self.y
            bg = C_LIGHT_BG if (r_idx % 2 == 1) else C_WHITE
            self.cur_page.rect(MARGIN_X, top - rh, CONTENT_W, rh, fill=bg)
            self.cur_page.line(MARGIN_X, top - rh, MARGIN_X + CONTENT_W, top - rh, color=C_BORDER, lw=0.45)
            cx = MARGIN_X
            for c_idx, wl in enumerate(wrapped_cells):
                fk = "F4" if c_idx in mono_cols else ("F2" if c_idx in bold_cols else "F1")
                col = C_OBSIDIAN if c_idx in bold_cols else C_INK
                cy = top - row_pad - font_size + 0.5
                for line in wl:
                    self.cur_page.text(cx + 5.0, cy, line, font=fk, size=font_size, color=col)
                    cy -= line_h
                cx += col_widths[c_idx]
            self.y = top - rh
        self.y -= 9.0

    def code_block(
        self,
        title: str,
        code: str,
        font_size: float = 6.5,
        line_h: float = 8.4,
        show_line_numbers: bool = True,
    ) -> None:
        raw_lines = code.rstrip("\n").split("\n")
        header_h = 17.0
        chunk_idx = 0
        line_num = 1

        while chunk_idx < len(raw_lines):
            avail = self.y - BOTTOM_Y - header_h - 10.0
            if avail < line_h * 6:
                self.new_page(chrome=True)
                avail = self.y - BOTTOM_Y - header_h - 10.0
            max_lines = max(1, int(avail // line_h))
            chunk = raw_lines[chunk_idx: chunk_idx + max_lines]
            box_h = header_h + len(chunk) * line_h + 10.0
            assert self.cur_page is not None
            top = self.y
            label = title if chunk_idx == 0 else f"{title}  (continued)"
            self.cur_page.rounded_rect(MARGIN_X, top - box_h, CONTENT_W, box_h, r=3.5, fill=C_CODE_BG)
            self.cur_page.rect(MARGIN_X, top - header_h, CONTENT_W, header_h, fill=C_CODE_HDR)
            self.cur_page.rect(MARGIN_X, top - header_h, CONTENT_W, 1.0, fill=C_RED)
            # Window traffic dots
            self.cur_page.rect(MARGIN_X + 8.0, top - 10.5, 4.5, 4.5, fill=C_RED_NEON)
            self.cur_page.rect(MARGIN_X + 16.0, top - 10.5, 4.5, 4.5, fill=C_AMBER)
            self.cur_page.rect(MARGIN_X + 24.0, top - 10.5, 4.5, 4.5, fill=C_EMERALD)
            self.cur_page.text(MARGIN_X + 36.0, top - 11.2, label, font="F2", size=7.0, color=C_WHITE)

            cy = top - header_h - 10.0
            for raw in chunk:
                s = clean_text(raw).expandtabs(4)
                # Gentle hard-clip guard so lines never overflow code box
                if show_line_numbers:
                    num_str = f"{line_num:3d}"
                    self.cur_page.text(MARGIN_X + 7.0, cy, num_str, font="F4", size=font_size - 0.5, color=(0.42, 0.46, 0.54))
                    code_x = MARGIN_X + 26.0
                else:
                    code_x = MARGIN_X + 9.0
                max_chars = int((CONTENT_W - (code_x - MARGIN_X) - 8.0) / (font_size * 0.60))
                if len(s) > max_chars:
                    s = s[:max_chars - 2] + ".."
                stripped = s.lstrip()
                col = C_CODE_CMT if stripped.startswith("//") else C_CODE_TXT
                if stripped.startswith("#include") or stripped.startswith("using "):
                    col = (0.980, 0.680, 0.340)
                self.cur_page.text(code_x, cy, s, font="F4", size=font_size, color=col)
                cy -= line_h
                line_num += 1

            self.y = top - box_h - 8.0
            chunk_idx += len(chunk)

    def _stamp_footers(self) -> None:
        total = len(self.pages)
        for i, page in enumerate(self.pages):
            if i == 0:
                continue  # Keep cover page clean
            page.line(MARGIN_X, 32.0, PAGE_W - MARGIN_X, 32.0, color=C_BORDER, lw=0.55)
            page.text(
                MARGIN_X,
                21.0,
                "Apex Redline Garage  |  Generated by generate_project_pdf.py",
                font="F1",
                size=7.0,
                color=C_MUTED,
            )
            page.text(
                PAGE_W - MARGIN_X,
                21.0,
                f"Page {i + 1} of {total}",
                font="F2",
                size=7.2,
                color=C_OBSIDIAN,
                align="right",
            )

    def serialize(self) -> bytes:
        """Assemble valid PDF 1.4 binary with cross-reference table & bookmarks."""
        self._stamp_footers()

        objects: List[bytes] = []

        def add_obj(body: bytes) -> int:
            objects.append(body)
            return len(objects)  # 1-based PDF object number

        # Reserve IDs:
        # 1: Catalog, 2: Pages, 3..7: Standard Type1 Fonts
        for _ in range(7):
            objects.append(b"")

        font_names = [
            "Helvetica",
            "Helvetica-Bold",
            "Helvetica-Oblique",
            "Courier",
            "Courier-Bold",
        ]
        for idx, fn in enumerate(font_names):
            obj_num = 3 + idx
            objects[obj_num - 1] = (
                f"<< /Type /Font /Subtype /Type1 /BaseFont /{fn} "
                f"/Encoding /WinAnsiEncoding >>"
            ).encode("ascii")

        page_ids: List[int] = []
        for page in self.pages:
            stream = page.content_bytes()
            stream_id = add_obj(
                f"<< /Length {len(stream)} >>\nstream\n".encode("ascii")
                + stream
                + b"endstream"
            )
            page_id = add_obj(
                (
                    f"<< /Type /Page /Parent 2 0 R "
                    f"/MediaBox [0 0 {page.width:.2f} {page.height:.2f}] "
                    f"/Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R /F5 7 0 R >> >> "
                    f"/Contents {stream_id} 0 R >>"
                ).encode("ascii")
            )
            page_ids.append(page_id)

        # Build Outlines (PDF Bookmarks) so users can jump straight to any section
        outlines_ref = ""
        if self.bookmarks:
            outline_ids: List[int] = []
            # Pre-allocate IDs for root outline + each item
            root_outline_id = add_obj(b"")
            for _ in self.bookmarks:
                outline_ids.append(add_obj(b""))
            for i, (label, p_idx) in enumerate(self.bookmarks):
                target_pid = page_ids[min(p_idx, len(page_ids) - 1)]
                prev_part = f" /Prev {outline_ids[i - 1]} 0 R" if i > 0 else ""
                next_part = f" /Next {outline_ids[i + 1]} 0 R" if i + 1 < len(self.bookmarks) else ""
                objects[outline_ids[i] - 1] = (
                    f"<< /Title ({pdf_escape(label)}) /Parent {root_outline_id} 0 R"
                    f"{prev_part}{next_part} "
                    f"/Dest [{target_pid} 0 R /Fit] >>"
                ).encode("ascii")
            objects[root_outline_id - 1] = (
                f"<< /Type /Outlines /First {outline_ids[0]} 0 R "
                f"/Last {outline_ids[-1]} 0 R /Count {len(outline_ids)} >>"
            ).encode("ascii")
            outlines_ref = f" /Outlines {root_outline_id} 0 R /PageMode /UseOutlines"

        # Info Dictionary
        now_pdf = datetime.datetime.now().strftime("D:%Y%m%d%H%M%S")
        info_id = add_obj(
            (
                f"<< /Title ({pdf_escape(self.title)}) "
                f"/Author ({pdf_escape(self.author)}) "
                f"/Subject (Complete Project Architecture, CS-250 DSA & C++17 Reference) "
                f"/Creator (generate_project_pdf.py) "
                f"/CreationDate ({now_pdf}) >>"
            ).encode("ascii")
        )

        # Fill Pages & Catalog
        kids_str = " ".join(f"{pid} 0 R" for pid in page_ids)
        objects[1] = f"<< /Type /Pages /Kids [{kids_str}] /Count {len(page_ids)} >>".encode("ascii")
        objects[0] = f"<< /Type /Catalog /Pages 2 0 R{outlines_ref} >>".encode("ascii")

        # Write binary PDF with accurate xref byte offsets
        buf = bytearray()
        buf.extend(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
        offsets: List[int] = [0]
        for idx, body in enumerate(objects, start=1):
            offsets.append(len(buf))
            buf.extend(f"{idx} 0 obj\n".encode("ascii"))
            buf.extend(body)
            buf.extend(b"\nendobj\n")

        xref_pos = len(buf)
        buf.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
        buf.extend(b"0000000000 65535 f \n")
        for off in offsets[1:]:
            buf.extend(f"{off:010d} 00000 n \n".encode("ascii"))

        buf.extend(
            (
                f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R /Info {info_id} 0 R >>\n"
                f"startxref\n{xref_pos}\n%%EOF\n"
            ).encode("ascii")
        )
        return bytes(buf)


# ---------------------------------------------------------------------------
# Complete Runnable C++17 Add to Cart Source Code (embedded verbatim)
# ---------------------------------------------------------------------------
COMPLETE_CPP_CODE = r"""// Apex Redline Garage — Directly Runnable C++17 Add to Cart + Inventory Demo
// Compile: g++ -std=c++17 -Wall -Wextra -o cart_demo cart_demo.cpp && ./cart_demo
#include <iostream>
#include <string>
using namespace std;

// Lecture 1 (OOP): Product Record with Per-Size Inventory Stock
struct Product {
    string sku;
    string name;
    int priceUsd;
    string sizes[6];
    int stock[6];          // Parallel array: stock[i] = units left for sizes[i]
    int sizeCount;

    int findSizeIndex(const string& target) const {
        for (int i = 0; i < sizeCount; i++) {
            if (sizes[i] == target) return i;
        }
        return -1;
    }

    bool hasSize(const string& target) const { return findSizeIndex(target) != -1; }

    int getStock(const string& target) const {
        int idx = findSizeIndex(target);
        return (idx != -1) ? stock[idx] : 0;
    }

    bool decrementStock(const string& target, int qty = 1) {
        int idx = findSizeIndex(target);
        if (idx == -1 || stock[idx] < qty) return false;
        stock[idx] -= qty;
        return true;
    }

    void restoreStock(const string& target, int qty = 1) {
        int idx = findSizeIndex(target);
        if (idx != -1) stock[idx] += qty;
    }
};

// Display current inventory & stock count for every product and size
void showInventory(Product* catalog[], int count) {
    cout << "\n--- CURRENT INVENTORY ---\n";
    for (int i = 0; i < count; i++) {
        Product* p = catalog[i];
        cout << p->sku << " | " << p->name << " ($" << p->priceUsd << ")\n";
        for (int j = 0; j < p->sizeCount; j++) {
            cout << "   Size " << p->sizes[j] << ": " << p->stock[j] << " in stock";
            if (p->stock[j] == 0) cout << " [OUT OF STOCK]";
            cout << "\n";
        }
    }
}

// Lecture 12 (Hashing): Separate Chaining Hash Table (capacity = 13)
struct HashNode {
    string key;
    Product* value;
    HashNode* next;
    HashNode(const string& k, Product* v, HashNode* n = nullptr)
        : key(k), value(v), next(n) {}
};

class ProductHashTable {
private:
    static const int CAPACITY = 13;
    HashNode* buckets[CAPACITY];

    int hashFn(const string& key) const {
        int sum = 0;
        for (size_t i = 0; i < key.length(); i++) {
            sum += static_cast<int>(key[i]) * static_cast<int>(i + 1);
        }
        return sum % CAPACITY;
    }

public:
    ProductHashTable() {
        for (int i = 0; i < CAPACITY; i++) buckets[i] = nullptr;
    }
    void insert(const string& key, Product* product) {
        int idx = hashFn(key);
        buckets[idx] = new HashNode(key, product, buckets[idx]);
    }
    Product* get(const string& key) const {
        HashNode* curr = buckets[hashFn(key)];
        while (curr != nullptr) {
            if (curr->key == key) return curr->value;
            curr = curr->next;
        }
        return nullptr;
    }
    ~ProductHashTable() {
        for (int i = 0; i < CAPACITY; i++) {
            HashNode* curr = buckets[i];
            while (curr != nullptr) {
                HashNode* next = curr->next;
                delete curr;
                curr = next;
            }
        }
    }
};

// Lectures 4 & 5: Singly Linked List Shopping Cart
struct CartNode {
    Product product;
    string size;
    int quantity;
    CartNode* next;
    CartNode(const Product& p, const string& s, int q, CartNode* n = nullptr)
        : product(p), size(s), quantity(q), next(n) {}
};

class ShoppingCart {
private:
    CartNode* head = nullptr;
    int length = 0;
public:
    void insertAtEnd(const Product& p, const string& size, int qty) {
        CartNode* newNode = new CartNode(p, size, qty, nullptr);
        if (head == nullptr) { head = newNode; length++; return; }
        CartNode* temp = head;
        while (temp->next != nullptr) temp = temp->next;
        temp->next = newNode;
        length++;
    }
    void deleteHead() {
        if (head == nullptr) return;
        CartNode* temp = head;
        head = head->next;
        delete temp;
        length--;
    }
    CartNode* findNode(const string& sku, const string& size) const {
        CartNode* temp = head;
        while (temp != nullptr) {
            if (temp->product.sku == sku && temp->size == size) return temp;
            temp = temp->next;
        }
        return nullptr;
    }
    void addOrIncrement(const Product& p, const string& size) {
        CartNode* existing = findNode(p.sku, size);
        if (existing != nullptr) existing->quantity++;
        else insertAtEnd(p, size, 1);
    }
    void copyFrom(const ShoppingCart& other) {
        clear();
        CartNode* temp = other.head;
        while (temp != nullptr) {
            insertAtEnd(temp->product, temp->size, temp->quantity);
            temp = temp->next;
        }
    }
    void clear() { while (head != nullptr) deleteHead(); }
    CartNode* getHead() const { return head; }
    ~ShoppingCart() { clear(); }
};

// Lecture 6 (Stack): LIFO Undo Stack
struct StackNode {
    ShoppingCart snapshot;
    StackNode* next;
    StackNode(const ShoppingCart& src, StackNode* n) : next(n) {
        snapshot.copyFrom(src);
    }
};

class CartUndoStack {
private:
    StackNode* topNode = nullptr;
public:
    void push(const ShoppingCart& cart) { topNode = new StackNode(cart, topNode); }
    bool popInto(ShoppingCart& cart) {
        if (topNode == nullptr) return false;
        cart.copyFrom(topNode->snapshot);
        StackNode* old = topNode;
        topNode = topNode->next;
        delete old;
        return true;
    }
    ~CartUndoStack() {
        while (topNode != nullptr) {
            StackNode* old = topNode;
            topNode = topNode->next;
            delete old;
        }
    }
};

// Lecture 7 (Recursion): Total Cost | Time: O(n) | Space: O(n) call stack
int calculateTotalCostRecursive(CartNode* node) {
    if (node == nullptr) return 0;
    return (node->product.priceUsd * node->quantity)
         + calculateTotalCostRecursive(node->next);
}

// Add to Cart with Inventory Check + Decrement + Undo Snapshot
void addToCart(ProductHashTable& table, ShoppingCart& cart,
               CartUndoStack& undoStack, const string& sku, const string& size) {
    Product* p = table.get(sku);
    if (p == nullptr) { cout << "Product not found: " << sku << "\n"; return; }
    if (!p->hasSize(size)) { cout << "Invalid size: " << sku << " (" << size << ")\n"; return; }
    if (p->getStock(size) <= 0) {
        cout << "Out of stock: " << p->sku << " (" << size << ") [0 left]\n";
        return;
    }
    undoStack.push(cart);
    p->decrementStock(size, 1);
    cart.addOrIncrement(*p, size);
    cout << "Added " << p->sku << " (" << size << ") | Stock left: "
         << p->getStock(size) << "\n";
}

// Undo last cart action AND restore inventory stock accurately
void undoLastAction(ProductHashTable& table, ShoppingCart& cart,
                    CartUndoStack& undoStack) {
    CartNode* curr = cart.getHead();
    while (curr != nullptr) {
        Product* p = table.get(curr->product.sku);
        if (p != nullptr) p->restoreStock(curr->size, curr->quantity);
        curr = curr->next;
    }
    if (!undoStack.popInto(cart)) {
        curr = cart.getHead();
        while (curr != nullptr) {
            Product* p = table.get(curr->product.sku);
            if (p != nullptr) p->decrementStock(curr->size, curr->quantity);
            curr = curr->next;
        }
        return;
    }
    curr = cart.getHead();
    while (curr != nullptr) {
        Product* p = table.get(curr->product.sku);
        if (p != nullptr) p->decrementStock(curr->size, curr->quantity);
        curr = curr->next;
    }
    cout << "Undid last action (inventory restored).\n";
}

int main() {
    Product p1 = {"SD-101", "Chicago Apex 1 High", 265, {"US 8","US 9","US 10"}, {2, 2, 0}, 3};
    Product p2 = {"TT-201", "Atelier Heavyweight Hoodie", 165, {"S","M","L"}, {1, 3, 2}, 3};
    Product* catalog[2] = {&p1, &p2};

    ProductHashTable table;
    table.insert(p1.sku, &p1);
    table.insert(p2.sku, &p2);

    ShoppingCart cart;
    CartUndoStack undoStack;

    showInventory(catalog, 2);
    cout << "\n";
    addToCart(table, cart, undoStack, "SD-101", "US 9");   // stock 2 -> 1 ($265)
    addToCart(table, cart, undoStack, "SD-101", "US 9");   // stock 1 -> 0 ($530)
    addToCart(table, cart, undoStack, "SD-101", "US 9");   // OUT OF STOCK blocked
    addToCart(table, cart, undoStack, "TT-201", "M");      // stock 3 -> 2 ($695)
    cout << "Total after adds: $" << calculateTotalCostRecursive(cart.getHead()) << "\n";
    showInventory(catalog, 2);

    cout << "\n";
    undoLastAction(table, cart, undoStack);                // Undo hoodie (M stock 2 -> 3)
    cout << "Total after undo: $" << calculateTotalCostRecursive(cart.getHead()) << "\n";
    showInventory(catalog, 2);
    return 0;
}"""


# ---------------------------------------------------------------------------
# Vector Diagram Drawers
# ---------------------------------------------------------------------------
def draw_user_flow_diagram(doc: PDFDocument) -> None:
    """Diagram A: End-to-end interactive user journey across views."""
    h = 148.0
    doc.ensure_space(h + 14.0)
    p = doc.cur_page
    assert p is not None
    top = doc.y
    p.rounded_rect(MARGIN_X, top - h, CONTENT_W, h, r=5.0, fill=C_LIGHT_BG, stroke=C_BORDER, lw=0.7)
    p.text(MARGIN_X + 12.0, top - 14.0, "DIAGRAM A  --  INTERACTIVE USER EXPERIENCE & VIEW STATE FLOW (GarageStage.tsx)", font="F2", size=7.6, color=C_OBSIDIAN)

    # Row 1: 4 main experience nodes
    box_w = 112.0
    box_h = 44.0
    gap = 20.0
    x0 = MARGIN_X + 12.0
    y1 = top - 70.0

    row1 = [
        ("1. INTRO OVERLAY", "Black bg -> Red typing\n-> Netflix zoom reveal", C_OBSIDIAN, C_RED_NEON),
        ("2. GARAGE STAGE", "4 vehicles, turntable\nrotate, flicker, smoke", C_OBSIDIAN, C_WHITE),
        ("3. EXIT VIDEO / GO", "Ferrari 4K exit MP4\nor physics launch", C_RED, C_WHITE),
        ("4. STREET PLAZA", "4 shops: hover zoom\n& hold-layer crossfade", C_OBSIDIAN, C_WHITE),
    ]
    for i, (t1, t2, fill, tc) in enumerate(row1):
        bx = x0 + i * (box_w + gap)
        p.rounded_rect(bx, y1, box_w, box_h, r=4.0, fill=fill, stroke=C_OBSIDIAN, lw=0.6)
        p.text(bx + box_w / 2.0, y1 + 30.0, t1, font="F2", size=6.9, color=tc, align="center")
        sub_lines = t2.split("\n")
        p.text(bx + box_w / 2.0, y1 + 19.0, sub_lines[0], font="F1", size=6.1, color=C_WHITE if fill != C_LIGHT_BG else C_INK, align="center")
        p.text(bx + box_w / 2.0, y1 + 10.5, sub_lines[1], font="F1", size=6.1, color=C_WHITE if fill != C_LIGHT_BG else C_INK, align="center")
        if i < 3:
            p.arrow(bx + box_w + 2.0, y1 + box_h / 2.0, bx + box_w + gap - 2.0, y1 + box_h / 2.0, color=C_RED, lw=1.2)

    # Vertical connector down from Street Plaza to Row 2
    plaza_cx = x0 + 3 * (box_w + gap) + box_w / 2.0
    y2 = top - 134.0
    p.arrow(plaza_cx, y1 - 2.0, plaza_cx, y2 + box_h + 2.0, color=C_AMBER, lw=1.2)

    # Row 2 (right-to-left or logical left-to-right flow)
    row2 = [
        ("8. CART DRAWER", "Undo (Stack), Qty,\nReserve (Queue)", C_WHITE, C_OBSIDIAN, C_RED),
        ("7. SEARCH / C++ TAB", "Linear/Binary search\nMerge/Quick + Big-O", C_WHITE, C_OBSIDIAN, C_BLUE),
        ("6. PRODUCT DETAIL", "2K pedestal view,\nsize picker, Add Bag", C_WHITE, C_OBSIDIAN, C_AMBER),
        ("5. STORE WALL", "Sole District / Thread\nTheory + Portal FX", C_OBSIDIAN, C_WHITE, C_RED),
    ]
    for i, (t1, t2, fill, tc, bd) in enumerate(row2):
        bx = x0 + i * (box_w + gap)
        p.rounded_rect(bx, y2, box_w, box_h, r=4.0, fill=fill, stroke=bd, lw=1.0)
        p.text(bx + box_w / 2.0, y2 + 30.0, t1, font="F2", size=6.7, color=tc, align="center")
        sub_lines = t2.split("\n")
        sc = C_SLATE_LT if fill == C_OBSIDIAN else C_MUTED
        p.text(bx + box_w / 2.0, y2 + 19.0, sub_lines[0], font="F1", size=6.1, color=sc, align="center")
        p.text(bx + box_w / 2.0, y2 + 10.5, sub_lines[1], font="F1", size=6.1, color=sc, align="center")
        if i > 0:
            # Arrows flow right-to-left (5 -> 6 -> 7 -> 8)
            p.arrow(bx - 2.0, y2 + box_h / 2.0, bx - gap + 2.0, y2 + box_h / 2.0, color=C_BLUE, lw=1.2)

    p.text(MARGIN_X + 12.0, top - h + 5.5, "NOTE: Search & Bag buttons are intentionally hidden inside the Garage view and appear only in Street Plaza / Store Wall modes.", font="F3", size=6.1, color=C_MUTED)
    doc.y = top - h - 10.0


def draw_architecture_diagram(doc: PDFDocument) -> None:
    """Diagram B: Full-stack connection between React, API/Fallback, CS-250 Engine & Firebase."""
    h = 198.0
    doc.ensure_space(h + 14.0)
    p = doc.cur_page
    assert p is not None
    top = doc.y
    p.rounded_rect(MARGIN_X, top - h, CONTENT_W, h, r=5.0, fill=C_LIGHT_BG, stroke=C_BORDER, lw=0.7)
    p.text(MARGIN_X + 12.0, top - 14.0, "DIAGRAM B  --  FULL-STACK DATA, API FALLBACK & FIREBASE CLOUD PERSISTENCE", font="F2", size=7.6, color=C_OBSIDIAN)

    # Layer 1: React Client
    lx = MARGIN_X + 14.0
    p.rounded_rect(lx, top - 64.0, 126.0, 38.0, r=4.0, fill=C_OBSIDIAN)
    p.text(lx + 63.0, top - 40.0, "REACT 19 UI LAYER", font="F2", size=7.2, color=C_WHITE, align="center")
    p.text(lx + 63.0, top - 52.0, "GarageStage, Modals, Bag", font="F1", size=6.2, color=C_SLATE_LT, align="center")

    # Layer 2 (Top branch): Unified API Client
    ax = lx + 150.0
    p.rounded_rect(ax, top - 64.0, 146.0, 38.0, r=4.0, fill=C_BLUE_SFT, stroke=C_BLUE, lw=1.0)
    p.text(ax + 73.0, top - 40.0, "storeApiClient.ts", font="F2", size=7.3, color=C_BLUE, align="center")
    p.text(ax + 73.0, top - 52.0, "Checks JSON content-type", font="F1", size=6.2, color=C_INK, align="center")
    p.arrow(lx + 127.0, top - 45.0, ax - 2.0, top - 45.0, color=C_BLUE, lw=1.2)

    # Layer 3A (Top Right): Express / Vercel Serverless
    sx = ax + 172.0
    p.rounded_rect(sx, top - 52.0, 174.0, 29.0, r=3.5, fill=C_WHITE, stroke=C_BLUE, lw=0.85)
    p.text(sx + 87.0, top - 35.5, "server.ts  OR  api/index.ts (Vercel)", font="F2", size=6.7, color=C_OBSIDIAN, align="center")
    p.text(sx + 87.0, top - 45.0, "/api/products, /api/cart/*, /api/orders", font="F4", size=5.7, color=C_MUTED, align="center")
    p.arrow(ax + 147.0, top - 39.0, sx - 2.0, top - 39.0, color=C_BLUE, lw=1.1)

    # Layer 3B (Mid Right): Local Fallback Engine
    p.rounded_rect(sx, top - 89.0, 174.0, 29.0, r=3.5, fill=C_AMB_SOFT, stroke=C_AMBER, lw=0.85)
    p.text(sx + 87.0, top - 72.5, "Local Fallback (Offline / Static Host)", font="F2", size=6.7, color=C_AMBER, align="center")
    p.text(sx + 87.0, top - 82.0, "Same engine + localStorage key v1", font="F1", size=5.9, color=C_INK, align="center")
    p.arrow(ax + 147.0, top - 55.0, sx - 2.0, top - 74.0, color=C_AMBER, lw=1.0)

    # Shared CS-250 Core Box
    cx = sx + 8.0
    p.rounded_rect(cx - 8.0, top - 134.0, 174.0, 34.0, r=4.0, fill=C_RED_SOFT, stroke=C_RED, lw=1.1)
    p.text(cx + 79.0, top - 113.0, "cs250DataStructures.ts", font="F2", size=7.2, color=C_RED, align="center")
    p.text(cx + 79.0, top - 124.5, "Vector | LinkedList | Hash | Stack | Queue | Sort", font="F1", size=5.6, color=C_INK, align="center")
    p.arrow(sx + 87.0, top - 90.0, sx + 87.0, top - 99.0, color=C_RED, lw=1.1)
    p.line(sx + 174.0, top - 37.0, sx + 180.0, top - 37.0, color=C_RED, lw=0.9)
    p.line(sx + 180.0, top - 37.0, sx + 180.0, top - 117.0, color=C_RED, lw=0.9)
    p.arrow(sx + 180.0, top - 117.0, sx + 174.5, top - 117.0, color=C_RED, lw=0.9)

    # Firebase Auth & Cloud Firestore Layer (Bottom branch from React)
    fx = lx + 150.0
    fy = top - 178.0
    p.arrow(lx + 63.0, top - 65.0, lx + 63.0, fy + 19.0, color=C_PURPLE, lw=1.2)
    p.line(lx + 63.0, fy + 19.0, fx - 2.0, fy + 19.0, color=C_PURPLE, lw=1.2)

    p.rounded_rect(lx, fy, 126.0, 36.0, r=4.0, fill=C_PUR_SFT, stroke=C_PURPLE, lw=0.9)
    p.text(lx + 63.0, fy + 23.0, "AuthContext.tsx", font="F2", size=7.1, color=C_PURPLE, align="center")
    p.text(lx + 63.0, fy + 11.5, "Google Sign-In + Profile", font="F1", size=6.0, color=C_INK, align="center")

    p.rounded_rect(fx, fy, 146.0, 36.0, r=4.0, fill=C_PUR_SFT, stroke=C_PURPLE, lw=0.9)
    p.text(fx + 73.0, fy + 23.0, "firestoreStore.ts", font="F2", size=7.1, color=C_PURPLE, align="center")
    p.text(fx + 73.0, fy + 11.5, "Cart batch sync & orders", font="F1", size=6.0, color=C_INK, align="center")

    p.rounded_rect(sx, fy, 174.0, 36.0, r=4.0, fill=C_OBSIDIAN, stroke=C_PURPLE, lw=1.0)
    p.text(sx + 87.0, fy + 23.0, "CLOUD FIRESTORE + RULES", font="F2", size=6.9, color=C_WHITE, align="center")
    p.text(sx + 87.0, fy + 11.5, "users/{uid}/cartItems & orders", font="F4", size=5.7, color=C_SLATE_LT, align="center")

    p.arrow(fx + 147.0, fy + 18.0, sx - 2.0, fy + 18.0, color=C_PURPLE, lw=1.2)

    # Legend label
    p.text(MARGIN_X + 12.0, top - h + 6.5, "BLUE = REST API (JSON)    AMBER = Static Fallback    RED = CS-250 Engine    PURPLE = Firebase Auth & Cloud Firestore", font="F2", size=6.0, color=C_MUTED)
    doc.y = top - h - 10.0


def draw_hashtable_diagram(doc: PDFDocument) -> None:
    """Compact visual of separate chaining inside ProductHashTable(capacity=13)."""
    h = 92.0
    doc.ensure_space(h + 12.0)
    p = doc.cur_page
    assert p is not None
    top = doc.y
    p.rounded_rect(MARGIN_X, top - h, CONTENT_W, h, r=4.0, fill=C_LIGHT_BG, stroke=C_BORDER, lw=0.6)
    p.text(MARGIN_X + 10.0, top - 13.0, "SEPARATE CHAINING HASH TABLE (ProductHashTable, capacity = 13)  --  h(k) = sum(ASCII(k[i]) * (i+1)) mod 13", font="F2", size=6.9, color=C_OBSIDIAN)

    buckets = [
        (0, []),
        (2, ["SD-101 -> Chicago Apex"]),
        (5, ["TT-201 -> Heavy Hoodie", "SD-104 -> Stealth Low"]),
        (9, ["SD-102 -> Shadow Mid"]),
        (12, ["TT-203 -> Weekender"]),
    ]
    row_y = top - 29.0
    for b_idx, chain in buckets:
        p.rounded_rect(MARGIN_X + 12.0, row_y - 4.0, 56.0, 12.5, r=2.0, fill=C_OBSIDIAN)
        p.text(MARGIN_X + 40.0, row_y, f"Bucket [{b_idx}]", font="F4", size=6.0, color=C_WHITE, align="center")
        cx = MARGIN_X + 76.0
        if not chain:
            p.text(cx + 4.0, row_y, "-> null", font="F4", size=6.0, color=C_MUTED)
        else:
            for item in chain:
                p.arrow(cx - 6.0, row_y + 2.2, cx + 6.0, row_y + 2.2, color=C_RED, lw=0.9, head_size=3.5)
                box_w = 132.0
                p.rounded_rect(cx + 8.0, row_y - 4.0, box_w, 12.5, r=2.0, fill=C_WHITE, stroke=C_RED, lw=0.65)
                p.text(cx + 14.0, row_y, item, font="F4", size=5.7, color=C_OBSIDIAN)
                cx += box_w + 18.0
            p.text(cx + 2.0, row_y, "-> null", font="F4", size=5.8, color=C_MUTED)
        row_y -= 14.5
    p.text(MARGIN_X + 10.0, top - h + 4.5, "Illustrative layout: collisions prepend at bucket head in O(1) time. Lookup averages O(1) when load factor stays low.", font="F3", size=5.9, color=C_MUTED)
    doc.y = top - h - 8.0


# ---------------------------------------------------------------------------
# Build Complete Document Content
# ---------------------------------------------------------------------------
def build_documentation() -> PDFDocument:
    doc = PDFDocument(
        title="Apex Redline Garage - Complete Project Documentation",
        author="Apex Redline Garage Engineering",
    )

    # =======================================================================
    # PAGE 1: COVER PAGE
    # =======================================================================
    p = doc.new_page(dark=True, chrome=False, section_label="Cover")
    # Decorative diagonal-inspired racing accents
    p.rect(0, 0, 14.0, PAGE_H, fill=C_RED_NEON)
    p.rect(20.0, 0, 3.0, PAGE_H, fill=(0.45, 0.08, 0.07))
    p.rect(0, PAGE_H - 12.0, PAGE_W, 12.0, fill=(0.08, 0.08, 0.11))

    # Top badge bar
    p.rounded_rect(54.0, PAGE_H - 102.0, 214.0, 22.0, r=3.0, fill=(0.14, 0.04, 0.04), stroke=C_RED_NEON, lw=0.8)
    p.text(66.0, PAGE_H - 94.0, "COMPLETE TECHNICAL DOCUMENTATION  |  v1.0", font="F2", size=7.2, color=C_RED_NEON)

    # Main Title
    p.text(54.0, PAGE_H - 196.0, "APEX REDLINE", font="F2", size=44.0, color=C_WHITE)
    p.text(54.0, PAGE_H - 246.0, "GARAGE", font="F2", size=44.0, color=C_RED_NEON)
    p.rect(54.0, PAGE_H - 266.0, 120.0, 4.0, fill=C_RED_NEON)

    p.text(
        54.0,
        PAGE_H - 298.0,
        "Full-Stack Interactive Showroom, Streetwear Plaza, CS-250 Data",
        font="F1",
        size=13.0,
        color=C_SLATE_LT,
    )
    p.text(
        54.0,
        PAGE_H - 317.0,
        "Structures Engine, C++17 Reference & Firebase Cloud Architecture",
        font="F1",
        size=13.0,
        color=C_SLATE_LT,
    )

    # 4 KPI Cards across cover
    stats = [
        ("4", "VEHICLES", "Ducati, Ferrari,\nJeep & Bell 429"),
        ("10", "STORE SKUs", "Sole District (6)\nThread Theory (4)"),
        ("11", "CS-250 TOPICS", "OOP to Hashing,\nMerge & Quick Sort"),
        ("17", "UNIT TESTS", "4 test suites via\nNode test runner"),
    ]
    cw = 118.0
    cg = 12.0
    sx = 54.0
    sy = PAGE_H - 442.0
    for val, lbl, desc in stats:
        p.rounded_rect(sx, sy, cw, 82.0, r=5.0, fill=(0.075, 0.078, 0.105), stroke=(0.20, 0.22, 0.28), lw=0.7)
        p.rect(sx, sy + 79.0, cw, 3.0, fill=C_RED_NEON)
        p.text(sx + 12.0, sy + 49.0, val, font="F2", size=24.0, color=C_WHITE)
        p.text(sx + 12.0, sy + 35.0, lbl, font="F2", size=6.8, color=C_RED_NEON)
        dlines = desc.split("\n")
        p.text(sx + 12.0, sy + 22.0, dlines[0], font="F1", size=6.8, color=C_SLATE_LT)
        p.text(sx + 12.0, sy + 12.0, dlines[1], font="F1", size=6.8, color=C_SLATE_LT)
        sx += cw + cg

    # Tech stack summary panel
    p.rounded_rect(54.0, 148.0, 508.0, 152.0, r=5.0, fill=(0.065, 0.068, 0.092), stroke=(0.18, 0.20, 0.26), lw=0.7)
    p.text(72.0, 278.0, "TECHNOLOGY STACK AT A GLANCE", font="F2", size=8.0, color=C_RED_NEON)
    stack_pairs = [
        ("Frontend UI", "React 19 + TypeScript + Vite 8 + Tailwind CSS 4 + Lucide Icons"),
        ("Motion & FX", "CSS 3D turntable, SVG stroke-dashoffset ring, HTML5 Canvas smoke, Web Audio API"),
        ("CS-250 Engine", "Pure TypeScript OOP, Vector, Linked List, Hash Table, Stack, Queue, Recursion, Sorts"),
        ("C++17 Reference", "Standalone directly runnable Add to Cart program + Big-O Complexity Panel"),
        ("Backend / API", "Express 4 (dev server.ts) + Vercel Serverless (api/index.ts) + Local Fallback"),
        ("Database & Auth", "Firebase Google Auth + Cloud Firestore (owner-isolated hardened firestore.rules)"),
        ("Verification", "Node.js native test runner (17 tests), TypeScript tsc, Vite build, ESLint Rules"),
    ]
    py = 258.0
    for k, v in stack_pairs:
        p.text(72.0, py, k, font="F2", size=7.8, color=C_WHITE)
        p.text(168.0, py, v, font="F1", size=7.8, color=C_SLATE_LT)
        py -= 16.5

    # Footer metadata on cover
    p.line(54.0, 96.0, 562.0, 96.0, color=(0.22, 0.24, 0.30), lw=0.7)
    p.text(54.0, 74.0, "Project Name:  Apex Redline Garage", font="F2", size=8.2, color=C_WHITE)
    p.text(54.0, 59.0, "Deployment Target:  Vercel (Vite Framework Preset)  |  Output: dist/", font="F1", size=7.6, color=C_SLATE_LT)
    p.text(54.0, 44.0, f"Document Generated:  {datetime.date.today().isoformat()}  |  Zero-Dependency Pure-Python PDF Builder", font="F1", size=7.4, color=(0.55, 0.58, 0.65))

    # =======================================================================
    # PAGE 2: TABLE OF CONTENTS & PROJECT OVERVIEW
    # =======================================================================
    doc.new_page(chrome=True, section_label="Contents & Overview")
    doc.section_banner("01", "Contents & Project Overview", "What Apex Redline Garage is, how it looks, and why every technology was chosen")

    doc.heading("Table of Contents", space_before=2.0)
    toc_rows = [
        ["01", "Contents & Project Overview", "Brand theme, typography, tech stack choices & visual goals"],
        ["02", "Complete File & Folder Structure", "Every repository file, line count, layer & purpose"],
        ["03", "System Architecture & Connections", "Vector flow diagrams: user journey, API fallback & Firebase sync"],
        ["04", "Frontend Core Components", "Entry point, Intro overlay, Smoke canvas, GarageStage & CSS FX"],
        ["05", "Plaza, Store Walls & Interactive Modals", "Street plaza, Netflix portal, product walls, search & cart drawer"],
        ["06", "Utilities, Vehicle Roster & Store Catalog", "All 4 vehicles, all 10 SKUs, physics math & Web Audio synthesis"],
        ["07", "CS-250 Data Structures Engine (Part 1)", "OOP, DynamicVector, Singly Linked List, Stack & Queue"],
        ["08", "CS-250 Algorithms & Big-O Analysis (Part 2)", "Hash Table, Recursion, Merge/Quick Sort, Search & Complexity Table"],
        ["09", "Runnable C++17 Add to Cart Code", "Complete standalone C++17 source, compile flags & sample output"],
        ["10", "Express Server, API & Vercel Deployment", "REST endpoints, esbuild conflict fix, Vite preset & fallback logic"],
        ["11", "Firebase Database, Auth & Security Rules", "Firestore schema, Google Sign-In & 8-pillar rule hardening"],
        ["12", "Testing, Verification & Setup Guide", "17 unit tests, local run commands, Vercel checklist & FAQ"],
    ]
    doc.table(
        ["SEC", "Chapter", "Topics Covered"],
        toc_rows,
        [34.0, 212.0, CONTENT_W - 246.0],
        font_size=7.4,
        bold_cols=(0, 1),
        row_pad=3.8,
    )

    doc.heading("What the Application Does")
    doc.paragraph(
        "Apex Redline Garage is an interactive, cinema-inspired full-stack web application that blends a private exotic "
        "vehicle showroom with a multi-store streetwear plaza and an educational CS-250 Data Structures & Algorithms backend. "
        "Opening the app triggers a dramatic black-screen red typing intro ('Apex Redline Garage') followed by a Netflix-style "
        "crimson zoom-in reveal. Inside the garage, users cycle through four vehicles resting on a rotating turntable under "
        "a flickering overhead spotlight with subtle floor smoke and synthesized Web Audio sound effects. Launching the Ferrari "
        "F8 Tributo plays an exit video that transitions seamlessly into a four-shop street plaza where visitors enter "
        "Sole District (footwear) or Thread Theory (apparel), inspect products on illuminated walls, search/sort via CS-250 "
        "algorithms, view runnable C++17 Add to Cart code with Big-O analysis, and persist carts/orders in Firebase Cloud Firestore "
        "using Google Sign-In."
    )

    doc.heading("Design System & Why These Choices Were Made")
    doc.table(
        ["Token / Decision", "Value / Choice", "Why It Was Used"],
        [
            ["Obsidian Base", "#060608 (dark canvas)", "Creates dramatic showroom contrast so neon reds, amber glows, and 2K vehicle cutouts pop."],
            ["Redline Accent", "#FF2A1F (primary CTA)", "Unifies intro typing text, Ferrari/Sole District branding, active filters, and error boundaries."],
            ["Thread Theory Gold", "#F59E0B (boutique CTA)", "Visually distinguishes Thread Theory apparel items from Sole District footwear inside shared modals."],
            ["Typography", "Sedgwick Ave Display / Kaushan Script / Alex Brush", "Gives display headers, body copy, and signatures a bespoke garage-poster aesthetic while tabular numerals keep prices aligned."],
            ["React 19 + Vite 8", "SPA with ES modules", "Fast builds, clean hook-based state machines, native Vercel Vite preset support, and small bundle output (dist/)."],
            ["Tailwind CSS 4", "@tailwindcss/vite", "Utility-first styling co-located in JSX with zero runtime CSS overhead and consistent responsive breakpoints."],
            ["Dual Backend Pattern", "Express + Vercel + Local", "Guarantees search, sort, and cart ALWAYS work -- on AI Studio dev, Vercel serverless, or pure static hosting."],
        ],
        [106.0, 148.0, CONTENT_W - 254.0],
        font_size=7.2,
    )

    # =======================================================================
    # PAGE 3: COMPLETE FILE & FOLDER STRUCTURE
    # =======================================================================
    doc.new_page(chrome=True, section_label="02  File Structure")
    doc.section_banner("02", "Complete File & Folder Structure", "Every code, configuration, security, and test file mapped with its line count and role")

    file_rows = [
        ["package.json", "39", "Config", "Dependencies & npm scripts (dev, build, start, lint). Uses esbuild ^0.28.0 to satisfy Vite 8."],
        ["vite.config.ts", "44", "Config", "Vite 8 bundler config with React & Tailwind CSS 4 plugins."],
        ["tsconfig.json", "28", "Config", "Strict TypeScript compiler rules used by npm run lint (tsc --noEmit)."],
        ["vercel.json", "6", "Deploy", "Rewrites /api/* -> /api/index.ts and SPA routes -> /index.html."],
        ["index.html", "21", "Entry", "HTML shell loading Google Fonts and mounting #root."],
        ["server.ts", "199", "Backend", "Express 4 server mounting Vite dev middleware + all /api/* REST routes."],
        ["api/index.ts", "124", "Deploy", "Vercel Serverless Express handler exposing identical /api/* endpoints."],
        ["firebase-applet-config.json", "11", "Firebase", "Public Firebase client config (projectId, authDomain, firestoreDatabaseId)."],
        ["firebase-blueprint.json", "196", "Firebase", "Canonical schema blueprint documenting collections, fields & ownership rules."],
        ["firestore.rules", "207", "Security", "Hardened Firestore Security Rules: default-deny, owner checks, anti-update-gap."],
        ["eslint.config.mjs", "8", "Security", "ESLint config running @firebase/eslint-plugin-security-rules on firestore.rules."],
        ["src/main.tsx", "5", "Entry", "React 19 createRoot mount rendering <App /> into #root."],
        ["src/App.tsx", "18", "Entry", "Root composition wrapping <GarageStage /> in <ErrorBoundary> and <AuthProvider>."],
        ["src/index.css", "386", "Styles", "Tailwind import, font CSS vars, intro/flicker/turntable/portal keyframes & reduced motion."],
        ["src/backend/cs250DataStructures.ts", "1129", "DSA Core", "Complete CS-250 engine (Lectures 1-12): zero built-in JS sort/filter/Map/Set."],
        ["src/backend/cs250DataStructures.test.ts", "194", "Tests", "7 unit tests verifying Vector, LinkedList, Hash, Sorts, Search, Stack, Queue & Service."],
        ["src/lib/firebase.ts", "88", "Firebase", "Initializes Firebase App, GoogleAuthProvider, Firestore (explicit DB ID) & error helper."],
        ["src/lib/firestoreStore.ts", "281", "Firebase", "Cloud CRUD helpers: ensureUserProfile, load/syncUserCart, save/loadUserOrders."],
        ["src/utils/garageState.ts", "337", "Utils", "4-vehicle roster, wrap math, drop/launch physics curves & smoke particle seeds."],
        ["src/utils/shopPlaza.ts", "147", "Utils", "4 street shops metadata, neutral slice coordinates & anti-jitter hit-zone widths."],
        ["src/utils/storeCatalog.ts", "237", "Utils", "All 10 SKUs (Sole District + Thread Theory), wallBox % coords & CartItem types."],
        ["src/utils/storeApiClient.ts", "253", "Utils", "Unified API client calling /api/* with seamless local CS-250 + localStorage fallback."],
        ["src/utils/soundEffects.ts", "162", "Utils", "Procedural Web Audio API synthesizer (drop whoosh/thud, launch rev, Netflix ta-dum)."],
        ["src/components/GarageStage.tsx", "1489", "UI", "Master state machine orchestrating garage, video, plaza, walls, modals & cloud sync."],
        ["src/components/GarageIntroOverlay.tsx", "198", "UI", "Black screen red typing animation -> Netflix crimson ribbon zoom-in reveal."],
        ["src/components/SmokeCanvas.tsx", "227", "UI", "Lightweight 960x540 Canvas smoke engine capped at 22 soft particles."],
        ["src/components/ShopStreetPlaza.tsx", "200", "UI", "4-shop panoramic composite strip with hold-layer crossfade & doorway dive zoom."],
        ["src/components/NetflixPortalOverlay.tsx", "60", "UI", "Vertical kinetic ribbon transition when entering Sole District or Thread Theory."],
        ["src/components/InteractiveWallShowcase.tsx", "159", "UI", "Interactive store wall where hovered items lift upward with radial neon glow."],
        ["src/components/ProductDetailView.tsx", "287", "UI", "2K pedestal inspection modal, inset wall crop, size picker & Add to Cart."],
        ["src/components/CatalogSearchModal.tsx", "439", "UI", "Dual-tab modal: live Search/Sort catalog explorer + C++17 & Big-O details tab."],
        ["src/components/CppComplexityPanel.tsx", "353", "UI", "Responsive Big-O complexity table + copyable C++17 Add to Cart code viewer."],
        ["src/components/CartDrawer.tsx", "340", "UI", "Slide-over bag with qty controls, Undo (Stack), Clear & Reserve Order (Queue)."],
        ["src/components/AuthContext.tsx", "117", "Auth", "React Context managing Google Sign-In popup, auth state & friendly error messages."],
        ["src/components/AccountButton.tsx", "175", "Auth", "Header Sign-In button / signed-in avatar dropdown listing recent Firestore orders."],
        ["src/components/ErrorBoundary.tsx", "56", "UI", "React class error boundary catching runtime crashes with Reload recovery button."],
        ["src/utils/*.test.ts (3 files)", "184", "Tests", "10 unit tests covering garageState (6), shopPlaza (2), and storeCatalog (2)."],
    ]
    doc.table(
        ["File Path", "Lines", "Layer", "Purpose & Why It Exists"],
        file_rows,
        [164.0, 32.0, 46.0, CONTENT_W - 242.0],
        font_size=6.05,
        mono_cols=(0, 1),
        bold_cols=(),
        row_pad=2.05,
    )

    doc.callout(
        "MEDIA & ACADEMIC ASSETS (public/assets/aistudio/ & src/assets/images/)",
        "High-resolution assets live in public/assets/aistudio/ (garage backdrop, 4 Photoroom vehicle cutouts, Ferrari exit MP4, "
        "Sole District & Thread Theory walls, glass-pedestal photos, and CS-250 Lectures 1-16 reference PDFs) and "
        "src/assets/images/ (4 enlarged storefront JPEGs plus neutral plaza image). Keeping cutouts as transparent PNGs lets "
        "them sit naturally on the rotating SVG turntable ring and cast dynamic ground shadows.",
        accent=C_BLUE,
        bg=C_BLUE_SFT,
    )

    # =======================================================================
    # PAGE 4: SYSTEM ARCHITECTURE & HOW EVERYTHING CONNECTS
    # =======================================================================
    doc.new_page(chrome=True, section_label="03  Architecture & Connections")
    doc.section_banner("03", "System Architecture & Connections", "How every UI screen, data structure, API route, and database layer communicates")

    draw_user_flow_diagram(doc)
    draw_architecture_diagram(doc)

    doc.heading("End-to-End Trace: What Happens When You Click 'Add to Cart'", space_before=1.0)
    doc.bullets([
        ("1. User Interaction", "In ProductDetailView (or quick-add in CatalogSearchModal), pick a size and click Add to Cart."),
        ("2. GarageStage", "handleAddToCart calls addCartItemRequest(sku, size) and locks cartBusy to prevent double submits."),
        ("3. Smart Network", "storeApiClient POSTs /api/cart/items, checks JSON content-type, and falls back to local CS-250 + localStorage on static hosts."),
        ("4. CS-250 Engine", "Hash Table validates SKU [O(1)], Undo Stack pushes a deep clone, Linked List inserts/increments [O(n)], recursion computes totals."),
        ("5. Cloud Sync", "If signed in, syncUserCartToFirestore runs an atomic writeBatch checked strictly by firestore.rules."),
        ("6. UI Update", "applyCartSnapshot() refreshes the badge count, CartDrawer nodes, Undo button, and subtotal."),
    ], size=7.25, lead=9.5, space_after=1.5)

    doc.heading("End-to-End Trace: Search, Sort & Sign-In Synchronization", space_before=1.5)
    doc.bullets([
        ("Search & Sort", "100 ms debounced AbortController query hits GET /api/products. Exact ID/SKU uses Binary/Hash; partial text uses Linear Search; price sort toggles Merge vs Quick Sort."),
        ("Google Sign-In", "On sign-in, GarageStage loads cloud cartItems + orders in parallel. Non-empty cloud carts hydrate the CS-250 list; empty cloud carts receive local items."),
        ("Order Checkout", "Reserve Order enqueues into FIFO OrderQueue (ORD-1001+), clears cart/undo, and saves an immutable Firestore order shown in AccountButton."),
    ], size=7.25, lead=9.5, space_after=0.0)

    # =======================================================================
    # PAGE 5: FRONTEND CORE COMPONENTS
    # =======================================================================
    doc.new_page(chrome=True, section_label="04  Frontend Core")
    doc.section_banner("04", "Frontend Core: Entry, Intro, Garage & FX", "Entry files, animations, canvas particle smoke, and performance engineering")

    doc.heading("Entry Points & Error Resilience")
    doc.table(
        ["File", "Key Implementation Details", "Why It Exists"],
        [
            ["src/main.tsx", "createRoot(document.getElementById('root')!).render(<App />)", "Clean minimal React 19 entry point mounting the app tree."],
            ["src/App.tsx", "Wraps <GarageStage /> inside <ErrorBoundary> and <AuthProvider>.", "Ensures runtime errors render a recovery UI and Google Auth state is globally accessible."],
            ["ErrorBoundary.tsx", "Class component implementing getDerivedStateFromError & componentDidCatch.", "Catches unexpected render crashes (e.g., network/Firestore JSON errors) and provides a Reload Garage button."],
            ["src/index.css", "Tailwind v4 @import + 15 @keyframes + prefers-reduced-motion disable block.", "Centralizes all cinematic motion while respecting OS accessibility reduced-motion preferences."],
        ],
        [96.0, 236.0, CONTENT_W - 332.0],
        font_size=7.0,
        mono_cols=(0,),
    )

    doc.heading("GarageIntroOverlay.tsx  --  Opening Sequence")
    doc.bullets([
        ("Phase 1 (Typing)", "Pure black screen renders 'Apex Redline Garage' character-by-character in neon red (#FF2A1F) every 72 ms with a blinking cursor (animate-intro-cursor). It waits up to 600 ms for document.fonts.ready so the display font never flashes awkwardly mid-word."),
        ("Phase 2 (Hold & Zoom)", "After a 320 ms hold, onRevealStart() fires so the garage begins fading in underneath while three gradient-only crimson ribbons burst outward (animate-intro-ribbon-burst) and the title scales 3.4x (animate-intro-netflix-zoom) over 920 ms."),
        ("Skip & Accessibility", "Clicking anywhere or pressing Escape / Enter / Space immediately calls skipIntro(). Users with prefers-reduced-motion skip directly to the garage with zero waiting."),
    ])

    doc.heading("SmokeCanvas.tsx  --  Optimized Atmospheric Smoke")
    doc.bullets([
        ("Pre-Rendered Puff Textures", "Instead of drawing expensive gradients per particle per frame, buildPuffTexture() creates three reusable 144x144 offscreen canvas textures once (mist, tungsten, crimson) using 5 soft overlapping radial lobes."),
        ("Reduced Subtle Smoke Budget", "Tuned specifically to stay atmospheric without hiding the vehicle: MAX_PARTICLES = 22, touchdown burst = 12 particles, descending wake = 5 particles, scale factor = 0.65, and max globalAlpha clamped at 0.36."),
        ("On-Demand RAF Loop", "The requestAnimationFrame loop automatically pauses when particlesRef becomes empty (0% idle CPU usage) and clamps delta time dt to <= 0.05 s so switching tabs never causes physics jumps."),
    ])

    doc.heading("GarageStage.tsx  --  Master State Machine (1,489 Lines)")
    doc.paragraph(
        "GarageStage is the central coordinator holding the unified stageMode state machine with 8 discrete modes: "
        "'idle', 'dropping', 'launching', 'departed', 'video', 'street', 'entering-store', and 'store-wall'. "
        "It preloads all 14 key visual assets on mount (backdrop, 4 vehicles, 4 storefronts, 2 walls, 2 pedestals) so transitions "
        "never flicker or wait on image fetches."
    )
    doc.bullets([
        ("Overhead Flickering Light", "Uses dual layered keyframe animations: animate-overhead-flicker (4.8 s organic dimmer dips down to 0.08 opacity) and animate-overhead-glint (3.6 s radial fixture pulse)."),
        ("Rotating Turntable Display", "When stageMode === 'idle', an inner wrapper runs animate-vehicle-turntable: smooth perspective(1400px) rotateY(-9deg -> +9deg -> -9deg) over 9.5 s. Beneath the tires, a lightweight SVG <ellipse> renders a sweeping dashed highlight (animate-turntable-dash)."),
        ("Header Button Scoping", "isShoppingView = isStreetActive || isEnteringStore || isStoreWall. Search and Bag buttons are deliberately hidden inside the Garage view so the showroom stays cinematic and uncluttered; they appear as soon as the user exits into the Street Plaza or any store."),
    ])

    doc.callout(
        "PERFORMANCE OPTIMIZATIONS APPLIED (60 FPS SOFTWARE & MOBILE RENDERING)",
        "During automated Playwright browser verification, three CSS effects caused heavy compositing stalls: large CSS blur() "
        "filters on intro ribbons, a giant 420% rotating masked conic-gradient floor ring, and drop-shadow() inside a 3D rotateY "
        "transform on 2K PNG cutouts. Replacing them with soft multi-stop linear/radial gradients, an SVG <ellipse> animating "
        "stroke-dashoffset, and removing drop-shadow from the rotating image eliminated frame drops and rendering timeouts.",
        accent=C_EMERALD,
        bg=(0.925, 0.980, 0.955),
    )

    # =======================================================================
    # PAGE 6: PLAZA, STORE WALLS & INTERACTIVE MODALS
    # =======================================================================
    doc.new_page(chrome=True, section_label="05  Plaza, Walls & Modals")
    doc.section_banner("05", "Plaza, Store Walls & Interactive Modals", "Panoramic storefront navigation, hover-lift product displays, search explorer & cart UI")

    components_table = [
        [
            "ShopStreetPlaza.tsx",
            "activeShop, enteringStore, isRevealed, onActiveShopChange, onEnterStore",
            "Renders a 3-layer stack: (1) neutral car-free 4-shop composite strip built from cropped slices of HQ photos, (2) full-res enlarged storefront photos with prevShop hold-underneath crossfade (560 ms) to prevent brightness dips during rapid mouse sweeps, and (3) dynamic-width interactive hit-zone buttons so hovering an enlarged shop never jitters at boundaries. Clicking dives in with scale(2.55) anchored at shop.focalOrigin.",
        ],
        [
            "NetflixPortalOverlay.tsx",
            "active, accentColor, label",
            "Purely presentational portal displaying 9 staggered vertical kinetic light-streak ribbons (animate-netflix-ribbons & animate-netflix-streak) plus the emerging store emblem when entering Sole District or Thread Theory. Duration matches PORTAL_DURATION_MS (780 ms).",
        ],
        [
            "InteractiveWallShowcase.tsx",
            "wallImageSrc, products, accentHex, glowRgba, onSelectProduct",
            "Overlays invisible accessible buttons mapped to exact percentage wallBox coordinates. On hover, the background dims to 0.28 black while a radial-masked cutout clone of that exact shelf slot translates up (-18px), scales to 1.11, casts a shelf shadow, illuminates a radial neon halo, and reveals a floating price/name tag.",
        ],
        [
            "ProductDetailView.tsx",
            "product, wallImageSrc, accentHex, onAddToCart, onOpenCart, onClose",
            "Responsive modal displaying the 2K glass-pedestal hero image, an inset wall reference crop, SKU/edition/colorway/craft specs, accessible radiogroup size selector (defaults to middle size like US 9 / M), and async Add to Cart button that switches to green 'Added to Cart' with a quick 'View Bag' action.",
        ],
        [
            "CatalogSearchModal.tsx",
            "open, defaultStore, initialTab, onClose, onInspectProduct, onAddToCart",
            "Dual-tab explorer: 'Catalog' tab (debounced 100 ms AbortController search by name/SKU, store filter tabs, Price Low/High toggle, live Merge Sort vs Quick Sort dropdown, quick Add buttons) and 'C++ & Big-O' tab embedding <CppComplexityPanel />. Supports Escape key dismissal.",
        ],
        [
            "CppComplexityPanel.tsx",
            "(self-contained state: copied)",
            "Displays all 11 CS-250 operations with Best/Avg Time, Worst Time, and Space complexity (stacked cards on mobile, aligned table on desktop) plus the syntax-framed Add to Cart C++17 code block with one-click Clipboard Copy feedback.",
        ],
        [
            "CartDrawer.tsx",
            "open, items, totalItems, totalCostUsd, canUndo, busy, onUndo, onClearCart, onCheckout",
            "Slide-over bag panel showing Linked List nodes as item cards, +/- quantity buttons (capped 1-99), delete button, Undo button (shown only when Undo Stack is non-empty), Clear button, recursive subtotal, Reserve Order confirmation view (showing orderId & FIFO queuePosition), and shortcut link to C++ code.",
        ],
        [
            "AuthContext.tsx",
            "children (provides useAuth hook)",
            "Wraps Firebase onAuthStateChanged, Google signInWithPopup, and signOut. Calls ensureUserProfile() immediately after sign-in and translates Firebase error codes (unauthorized-domain, popup-blocked) into clear user alerts while ignoring cancelled popups.",
        ],
        [
            "AccountButton.tsx",
            "recentOrders, onRefreshOrders",
            "Compact header control: shows 'Sign In' when signed out, or Google profile avatar + dropdown when signed in. Opening the dropdown refreshes Firestore saved orders (last 5 displayed with orderId, totalCostUsd, summary) and provides Sign Out.",
        ],
    ]
    doc.table(
        ["Component", "Key Props", "How It Works & Why It Was Designed This Way"],
        components_table,
        [108.0, 128.0, CONTENT_W - 236.0],
        font_size=6.7,
        mono_cols=(0,),
        row_pad=4.0,
    )

    doc.heading("Why Dynamic Hit-Zones Matter in ShopStreetPlaza")
    doc.paragraph(
        "In a panoramic photo where hovering a shop enlarges that storefront to take up more horizontal screen space, static "
        "25% / 25% / 25% / 25% buttons quickly drift out of alignment with the artwork. getShopHitZoneWidths(activeShop) in "
        "src/utils/shopPlaza.ts solves this mathematically by returning custom percentage widths that always sum to 100% for "
        "all 5 states (neutral + each of the 4 enlarged shops) -- e.g., Thread Theory expands to 54% width when active so the "
        "cursor stays smoothly locked onto the storefront while you inspect it."
    )

    # =======================================================================
    # PAGE 7: CORE UTILITIES, VEHICLE ROSTER & STORE CATALOG
    # =======================================================================
    doc.new_page(chrome=True, section_label="06  Utilities & Catalog")
    doc.section_banner("06", "Utilities, Vehicle Roster & Store Catalog", "Pure state/physics modules, procedural Web Audio SFX, 4 vehicles & all 10 store SKUs")

    doc.heading("Garage Vehicle Roster  (src/utils/garageState.ts)")
    vehicle_rows = [
        ["ducati-panigale-v4", "Ducati Panigale V4 R", "2025", "240 HP", "16,500 RPM", "Desmosedici Stradale V4", "launch-ride"],
        ["ferrari-f8-tributo", "Ferrari F8 Tributo", "2024", "710 HP", "2.9 s (0-100)", "3.9L Twin-Turbo V8", "video (MP4)"],
        ["jeep-wrangler-rubicon", "Jeep Wrangler Rubicon 392", "2025", "470 HP", "637 Nm", "6.4L HEMI V8 | 4WD", "launch-drive"],
        ["bell-429-rotorcraft", "Bell Flight 429 Executive", "2025", "1,250 SHP", "287 km/h", "Dual PW207D1 Turbines", "launch-liftoff"],
    ]
    doc.table(
        ["Vehicle ID", "Name", "Year", "Power", "Hero Metric", "Drivetrain", "GO Mode"],
        vehicle_rows,
        [98.0, 108.0, 30.0, 50.0, 62.0, 114.0, CONTENT_W - 462.0],
        font_size=6.6,
        mono_cols=(0, 6),
        bold_cols=(1,),
    )

    doc.heading("Complete Store Catalog  (10 SKUs in src/utils/storeCatalog.ts)")
    sku_rows = [
        ["SD-101", "Sole District", "Chicago Apex 1 High", "Heritage Vault", "$265", "US 7 - US 12", "Varsity Crimson / Sail / Obsidian"],
        ["SD-102", "Sole District", "District Shadow Mid", "Collector Flagship", "$310", "US 7 - US 12", "Carbon Black / Infrared / Chrome"],
        ["SD-103", "Sole District", "Monochrome 1 High", "Atelier Contrast", "$245", "US 7 - US 12", "Chalk White / Matte Onyx"],
        ["SD-104", "Sole District", "Stealth Velocity Low", "Night Runner", "$195", "US 7 - US 12", "Jet Black / Platinum Foam"],
        ["SD-105", "Sole District", "Bone Stride Knit", "Minimalist Series", "$215", "US 7 - US 12", "Warm Alabaster / Limestone"],
        ["SD-106", "Sole District", "Crimson Pulse Low", "Redline Drop", "$230", "US 7 - US 12", "Obsidian / Torch Red / Ice White"],
        ["TT-201", "Thread Theory", "Atelier Heavyweight Hoodie", "Signature Knit", "$165", "S, M, L, XL", "Obsidian Black / Gold Crest"],
        ["TT-202", "Thread Theory", "Tailored Studio Overshirt", "Capsule 04", "$190", "S, M, L, XL", "Warm Ivory / Matte Horn"],
        ["TT-203", "Thread Theory", "Atelier Leather Weekender", "Limited Carry", "$340", "One Size", "Pitch Black / Brushed Brass"],
        ["TT-204", "Thread Theory", "Raw Selvedge Denim", "14oz Loomstate", "$210", "30, 32, 34, 36", "Deep Indigo / Charcoal Wash"],
    ]
    doc.table(
        ["SKU", "Store", "Product Name", "Edition", "Price", "Sizes", "Colorway"],
        sku_rows,
        [40.0, 68.0, 120.0, 74.0, 34.0, 60.0, CONTENT_W - 396.0],
        font_size=6.5,
        mono_cols=(0, 4),
        bold_cols=(2,),
    )

    doc.heading("Pure Physics & Utility Modules")
    doc.bullets([
        ("garageState.ts (Physics Math)", "computeDropPose(0..1) drives gravity acceleration from -95% above the screen, hits impact at p = 0.56, compresses suspension (scaleY -4.2%, scaleX +2.4%), and settles with damped oscillation. computeGoLaunchPose() handles crouch-and-sprint for ground vehicles vs vertical hover-and-climb for the Bell 429 helicopter. Pure functions have zero DOM dependencies so they are trivially unit-tested."),
        ("shopPlaza.ts (4 Shops)", "Configures Thread Theory (#F59E0B), Sole District (#FF2A1F), Form & Fable (#FBBF24), and Level Up (#A855F7). Note that Form & Fable and Level Up currently show an interactive preview street notice while Sole District and Thread Theory have full explorable interior walls."),
        ("soundEffects.ts (Web Audio API)", "Generates zero-asset procedural sound effects on demand: playDropTransitionSound (bandpass air whoosh + 115->34 Hz sine suspension thud + highpass smoke hiss), playGoLaunchSound (sawtooth engine rev or triangle rotorcraft climb), and playStorePortalSound (two-hit deep Netflix-style 'ta-dum' sine impact). Automatically respects the mute toggle."),
        ("storeApiClient.ts (Resilience)", "Exports queryCatalogProducts, fetchCartState, addCartItemRequest, updateCartItemRequest, undoCartRequest, clearCartRequest, placeOrderRequest, and hydrateLocalCartFromItems. Checks JSON content-type before parsing so static hosting HTML fallbacks cleanly drop into the local CS-250 engine."),
    ])

    # =======================================================================
    # PAGE 8: CS-250 DATA STRUCTURES (PART 1)
    # =======================================================================
    doc.new_page(chrome=True, section_label="07  CS-250 Structures (1/2)")
    doc.section_banner("07", "CS-250 Data Structures Engine (Part 1)", "Pure implementations from Lectures 1-6 inside src/backend/cs250DataStructures.ts")

    doc.callout(
        "STRICT ACADEMIC CONSTRAINT -- ZERO BUILT-IN JS SHORTCUTS",
        "Inside src/backend/cs250DataStructures.ts (1,129 lines), NO JavaScript built-in .sort(), .filter(), .find(), .reduce(), "
        ".map(), Map, or Set are used anywhere. Every container, pointer traversal, string normalizer, substring matcher, hash "
        "bucket, stack, queue, merge buffer, and partition swap is implemented from scratch using explicit loops and classes "
        "matching CS-250 lectures 1 through 12.",
        accent=C_RED,
        bg=C_RED_SOFT,
    )

    dsa1_rows = [
        [
            "Lecture 1:\nOOP",
            "ProductRecord",
            "Encapsulates all StoreProduct fields as readonly properties, copies sizes[] using an explicit index loop (no spread), and exposes hasSize() & toPlainObject() so internal state cannot be accidentally mutated by callers.",
        ],
        [
            "Lectures 2 & 3:\nArrays & Vectors",
            "DynamicVector<T>",
            "Fixed-capacity indexed backing buffer (default capacity = 8) that doubles capacity via grow() when full (amortized O(1) pushBack). Supports popBack, getAt, setAt, insertAt (right-shift loop), removeAt (left-shift loop), and toArray with RangeError bounds checks.",
        ],
        [
            "Lectures 4 & 5:\nSingly Linked List",
            "CartNode &\nShoppingCartLinkedList",
            "Stores active shopping bag items as heap-style linked nodes (product, size, quantity, next). Implements insertAtFront O(1), insertAtEnd O(n), deleteHead O(1), deleteTail O(n), findNode O(n), deleteByProductAndSize O(n), addOrIncrement, updateQuantity (clamped 1..99 or deletes node if <= 0), clear, and clone (deep copy for undo).",
        ],
        [
            "Lecture 6:\nStack (LIFO)",
            "StackNode &\nCartUndoStack",
            "Linked-node LIFO stack storing deep-cloned ShoppingCartLinkedList snapshots before every mutating cart operation (add, qty change, clear). Bounded at maxDepth = 25 (trims oldest bottom node) so repeated actions never leak unbounded memory.",
        ],
        [
            "Lecture 6:\nQueue (FIFO)",
            "QueueNode &\nOrderQueue",
            "Dual-pointer (frontNode, rearNode) FIFO queue achieving strict O(1) enqueue and O(1) dequeue. Finalized reservations receive sequential IDs (ORD-1001, ORD-1002, ...) and queuePosition = size() + 1.",
        ],
    ]
    doc.table(
        ["CS-250 Lecture", "Class Name", "Implementation Details & Why It Is Used"],
        dsa1_rows,
        [82.0, 114.0, CONTENT_W - 196.0],
        font_size=7.0,
        mono_cols=(1,),
        bold_cols=(0,),
        row_pad=4.4,
    )

    doc.heading("Why Separate Linked List + Undo Stack Work Together")
    doc.paragraph(
        "A common bug when combining a linked list with an undo stack is pushing a shallow pointer reference to the live list: "
        "every subsequent edit silently corrupts all past snapshots. Our ShoppingCartLinkedList.clone() builds an independent "
        "chain of fresh CartNode instances (and C++ ShoppingCart::copyFrom() does the exact same deep copy to prevent double-free "
        "crashes in its destructor). Calling undoLastCartAction() simply pops the top snapshot in O(1) and restores cartList "
        "atomically -- reverting add, quantity change, remove, or even accidental Clear Cart!"
    )

    # Tiny schematic of Cart Linked List + LIFO Undo Stack
    doc.code_block(
        "StoreBackendService -- How Internal CS-250 Structures Connect",
        """// Inside StoreBackendService constructor (src/backend/cs250DataStructures.ts):
catalogVector    = new DynamicVector<ProductRecord>(seedProducts.length);  // Lecture 3
productHashTable = new ProductHashTable(13);                               // Lecture 12 (key = id & sku)
cartList         = new ShoppingCartLinkedList();                           // Lectures 4 & 5
undoStack        = new CartUndoStack(25);                                  // Lecture 6 (LIFO, bounded)
orderQueue       = new OrderQueue();                                       // Lecture 6 (FIFO)

// Pre-sorted once using Merge Sort (Lecture 9) so Binary Search (Lecture 11) runs in O(log n):
sortedBySkuArray = catalogVector.toArray();
mergeSortProductsBySku(sortedBySkuArray, 0, sortedBySkuArray.length - 1);""",
        font_size=6.5,
        line_h=8.8,
        show_line_numbers=False,
    )

    # =======================================================================
    # PAGE 9: CS-250 ALGORITHMS & BIG-O COMPLEXITY (PART 2)
    # =======================================================================
    doc.new_page(chrome=True, section_label="08  CS-250 Algorithms (2/2)")
    doc.section_banner("08", "CS-250 Algorithms & Big-O Analysis (Part 2)", "Hashing, Recursion, Merge Sort, Quick Sort, Linear/Binary Search & full complexity matrix")

    draw_hashtable_diagram(doc)

    doc.heading("Algorithms Implemented (Lectures 7, 9, 10, 11 & 12)")
    doc.bullets([
        ("Hashing (Lecture 12)", "ProductHashTable uses prime capacity 13 and weighted ASCII folding: sum(charCode * (i + 1)) % 13. Weighting by character position prevents anagrams like 'AB' and 'BA' from colliding into the same bucket. Collisions prepend to a singly linked bucket chain in O(1)."),
        ("Recursion (Lecture 7)", "calculateTotalCostRecursive(node) and calculateTotalItemsRecursive(node) traverse CartNode pointers with base case (node === null -> 0) and recursive step (nodeValue + recurse(node.next)). Clean, readable, and matches CS-250 recursion patterns verbatim."),
        ("Merge Sort (Lecture 9)", "Stable divide-and-conquer sort allocating temporary L[] and R[] arrays at each merge step. Guarantees O(n log n) even in the worst case -- used both for optional catalog price sorting and for building sortedBySkuArray once at startup."),
        ("Quick Sort (Lecture 10)", "In-place Lomuto partition scheme picking pivot = arr[high]. Fast O(n log n) average with O(log n) recursion stack, selectable from the Catalog Search modal dropdown so users can compare Merge Sort vs Quick Sort live. Worst case is O(n^2) on already-sorted input."),
        ("Search Algorithms (Lecture 11)", "lookupProductByIdOrSku() tries Binary Search on sortedBySkuArray first [O(log n)], then falls back to Hash Table lookup [O(1) avg] for product IDs. Partial text queries (name, colorway, edition) use Linear Search with a hand-written character-by-character containsSubstring() matcher (zero .includes())."),
    ])

    doc.heading("Complete Time & Space Complexity Matrix  (matches CppComplexityPanel.tsx)")
    bigo_rows = [
        ["Add to Cart (lookup + insert)", "Hash Table + Singly Linked List", "O(1) hash + O(n) tail", "O(n)", "O(1) / node"],
        ["Insert at Front (insertAtFront)", "Singly Linked List", "O(1)", "O(1)", "O(1)"],
        ["Delete Head (deleteHead)", "Singly Linked List", "O(1)", "O(1)", "O(1)"],
        ["Delete Tail / Remove Item", "Singly Linked List", "O(n)", "O(n)", "O(1)"],
        ["Search by SKU / ID", "Binary Search (sorted array)", "O(log n)", "O(log n)", "O(1)"],
        ["Exact Lookup by ID / SKU", "Hash Table (separate chaining)", "O(1) avg", "O(n) worst", "O(1)"],
        ["Search by Name / Colorway", "Linear Search (manual substr)", "O(n)", "O(n)", "O(k) matches"],
        ["Sort by Price (Merge Sort)", "Divide & Conquer (L/R arrays)", "O(n log n)", "O(n log n)", "O(n)"],
        ["Sort by Price (Quick Sort)", "Lomuto Partition (pivot=high)", "O(n log n)", "O(n^2)", "O(log n) stack"],
        ["Calculate Total Cost / Count", "Recursion over Linked List", "O(n)", "O(n)", "O(n) call stack"],
        ["Undo Last Cart Action", "Stack (LIFO snapshot clone)", "O(n) snapshot", "O(n) snapshot", "O(n)"],
        ["Place / Reserve Order", "Queue (FIFO dual pointer)", "O(1) enqueue", "O(1) enqueue", "O(1)"],
    ]
    doc.table(
        ["Operation", "Data Structure / Strategy", "Time (Best/Avg)", "Time (Worst)", "Space"],
        bigo_rows,
        [130.0, 146.0, 96.0, 72.0, CONTENT_W - 444.0],
        font_size=6.55,
        mono_cols=(2, 3, 4),
        bold_cols=(0,),
        row_pad=3.2,
    )

    # =======================================================================
    # PAGES 10-11: COMPLETE DIRECTLY RUNNABLE C++17 ADD TO CART CODE
    # =======================================================================
    doc.new_page(chrome=True, section_label="09  C++17 Add to Cart Code")
    doc.section_banner("09", "Runnable C++17 Add to Cart Code", "Standalone compile-ready C++17 source mirroring the live TypeScript backend")

    doc.paragraph(
        "The code below is a complete, self-contained C++17 implementation of Apex Redline Garage's Add to Cart subsystem. "
        "It includes all required headers (<iostream>, <string>), ProductHashTable (separate chaining, capacity 13), "
        "ShoppingCart (singly linked list with deep-copy safety), CartUndoStack (LIFO), recursive total cost calculation, "
        "and a main() test driver. It was verified with g++ -std=c++17 -Wall -Wextra with zero warnings."
    )

    doc.code_block(
        "cart_demo.cpp  --  Directly Runnable C++17 Source (Verified Zero Warnings)",
        COMPLETE_CPP_CODE,
        font_size=5.8,
        line_h=6.9,
        show_line_numbers=True,
    )

    doc.callout(
        "HOW TO COMPILE & RUN LOCALLY  +  EXPECTED TERMINAL OUTPUT",
        "Save as cart_demo.cpp and run:  g++ -std=c++17 -Wall -Wextra -o cart_demo cart_demo.cpp && ./cart_demo\n"
        "Output:  Shows initial stock (SD-101 US 9 = 2, TT-201 M = 3), blocks 3rd SD-101 US 9 [OUT OF STOCK], Total = $695, then undoes hoodie restoring TT-201 M stock to 3 (Total = $530).",
        accent=C_EMERALD,
        bg=(0.925, 0.980, 0.955),
    )

    doc.heading("C++17 Key Concepts & Memory Safety Walkthrough")
    doc.table(
        ["C++ Construct", "CS-250 Concept", "Why It Matters & How Memory Stays Safe"],
        [
            ["struct Product + stock[6]", "Lectures 1 & 2 (Arrays)", "Parallel arrays pair sizes[i] with stock[i], tracking exact per-size inventory with decrement/restore guards."],
            ["showInventory()", "Array Traversal", "Iterates catalog[0..count-1] and sizes[0..sizeCount-1] to display live stock and flag [OUT OF STOCK]."],
            ["ProductHashTable (cap=13)", "Lecture 12 (Hashing)", "Weighted ASCII folding modulo 13 distributes keys evenly; ~ProductHashTable() walks every bucket chain to free HashNode pointers."],
            ["ShoppingCart::addOrIncrement()", "Lectures 4 & 5", "Calls findNode() first so adding the same SKU + size twice increments quantity instead of duplicating list nodes."],
            ["ShoppingCart::copyFrom()", "Deep Copy Safety", "Prevents double-free crashes when CartUndoStack restores a previous list snapshot; clears target before cloning nodes."],
            ["undoLastAction()", "Lecture 6 (LIFO Stack)", "Restores stock from current cart, pops previous snapshot, and re-applies its deductions so inventory never drifts."],
            ["calculateTotalCostRecursive()", "Lecture 7 (Recursion)", "Base case (node == nullptr) returns 0; recursive step sums priceUsd * quantity + rest of chain in O(n) time / O(n) stack."],
        ],
        [124.0, 96.0, CONTENT_W - 220.0],
        font_size=6.8,
        mono_cols=(0,),
        bold_cols=(1,),
        row_pad=3.2,
    )

    # =======================================================================
    # PAGE 12: EXPRESS SERVER, API ROUTES & VERCEL DEPLOYMENT
    # =======================================================================
    doc.new_page(chrome=True, section_label="10  Backend API & Vercel")
    doc.section_banner("10", "Express Server, API & Vercel Deployment", "REST endpoints, input validation, esbuild dependency fix & static fallback strategy")

    doc.heading("Dual Server Architecture: server.ts vs api/index.ts")
    doc.paragraph(
        "During local development and container hosting (npm run dev / npm start), server.ts boots an Express 4 server on port "
        "3000 (host 0.0.0.0) and mounts Vite middlewares in dev or serves dist/ in production. For Vercel deployments, Vercel "
        "expects stateless serverless exports rather than app.listen(), so api/index.ts exports the identical Express app as "
        "default export. vercel.json routes all /api/* requests to /api/index.ts and all other paths to /index.html so client "
        "navigation works cleanly."
    )

    doc.heading("Complete REST API Reference  (server.ts & api/index.ts)")
    api_rows = [
        ["GET", "/api/products", "q, sort (asc|desc), algo (merge|quick), store", "200 JSON { products, searchMethod, sortMethod, totalMatches }"],
        ["GET", "/api/products/:id", "Path param :id (bounded <= 64 chars)", "200 exact SKU/ID hit via Binary/Hash; 400 invalid; 404 not found"],
        ["GET", "/api/cart", "(none)", "200 { items, totalItems, totalCostUsd, canUndo, linkedListNodes }"],
        ["POST", "/api/cart/items", "JSON { productId, size }", "201 updated cart after Hash check + Undo push + Linked List insert"],
        ["PATCH", "/api/cart/items", "JSON { productId, size, delta (int) }", "200 updates qty or deletes node if <= 0; 400 on bad delta/item"],
        ["POST", "/api/cart/undo", "(none)", "200 pops previous deep-cloned snapshot from LIFO Undo Stack"],
        ["DELETE", "/api/cart", "(none)", "200 saves snapshot onto Undo Stack and clears Linked List"],
        ["POST", "/api/orders", "(none)", "201 enqueues order into FIFO Queue, clears cart & undo stack"],
        ["USE", "/api/*", "(unknown route catch-all)", "404 JSON { error: 'API route not found.' } (never returns HTML)"],
    ]
    doc.table(
        ["Method", "Endpoint", "Inputs / Validation", "Response & CS-250 Action"],
        api_rows,
        [44.0, 96.0, 166.0, CONTENT_W - 306.0],
        font_size=6.6,
        mono_cols=(0, 1),
        bold_cols=(0,),
    )

    doc.heading("Security & Robustness Guards on API Routes")
    doc.bullets([
        ("Header & Payload Limits", "app.disable('x-powered-by') removes framework fingerprinting; express.json({ limit: '64kb' }) rejects oversized payloads."),
        ("Bounded Input Parsing", "readBoundedString(val, maxLen) trims strings, rejects empty/non-string inputs, and caps productId (64 chars), size (24 chars), and search query q (80 chars). PATCH enforces Number.isInteger(delta)."),
        ("Vercel ERESOLVE Fix", "Vercel's npm install previously failed because devDependency esbuild@^0.25.0 conflicted with vite@8.4.4's peerOptional esbuild@^0.27.0 || ^0.28.0. Upgrading package.json to \"esbuild\": \"^0.28.0\" resolved the peer tree cleanly."),
        ("Why Static Fallback Exists", "On static-only Vercel previews or cold-start errors where /api/* may return text/html (index.html), storeApiClient.ts checks the content-type header and transparently runs the exact same CS-250 StoreBackendService in the browser, keeping Search, Sort, C++, Add to Cart, Undo, and Checkout 100% functional."),
    ])

    doc.code_block(
        "vercel.json  --  Serverless API & SPA Routing Configuration",
        """{
  "rewrites": [
    { "source": "/api/(.*)", "destination": "/api/index.ts" },
    { "source": "/((?!api/|assets/).*)", "destination": "/index.html" }
  ]
}""",
        font_size=7.0,
        line_h=9.6,
        show_line_numbers=False,
    )

    # =======================================================================
    # PAGE 13: FIREBASE FIRESTORE, GOOGLE AUTH & SECURITY RULES
    # =======================================================================
    doc.new_page(chrome=True, section_label="11  Firebase & Security")
    doc.section_banner("11", "Firebase Database, Auth & Security Rules", "Google Sign-In, explicit Firestore database ID, owner isolation & hardened rules")

    doc.heading("Firebase Configuration & Persistence Architecture")
    doc.paragraph(
        "Persistent cloud storage uses Firebase Authentication (Google Sign-In popup) paired with Cloud Firestore (named "
        "database ID ai-studio-apexredlinegarag-04cbffde-f67f-4db1-9d02-def6774399ca inside project gen-lang-client-0774108644). "
        "src/lib/firebase.ts explicitly passes firebaseConfig.firestoreDatabaseId to getFirestore(app, dbId) -- never relying on "
        "the default database -- and configures GoogleAuthProvider with prompt: 'select_account'. All secret-free client config "
        "keys live in firebase-applet-config.json (redacted from this document)."
    )

    doc.heading("Firestore Data Model  (firebase-blueprint.json)")
    fs_rows = [
        ["users/{userId}", "Profile (PII)", "uid, displayName, email, photoURL?, createdAt, updatedAt", "Owner get only; list forbidden; create/update require verified email; delete forbidden."],
        ["users/{userId}/cartItems/{itemId}", "Cart Line Item", "ownerId, sku, productId, productName, store, size, unitPriceUsd, quantity (1..99), createdAt, updatedAt", "Deterministic ID SKU_SIZE. Owner get/list (ownerId == auth.uid); create/update/delete require verified owner + parent user doc."],
        ["users/{userId}/orders/{orderId}", "Reserved Order", "ownerId, orderId, itemCount (1..500), totalCostUsd, queuePosition, status ('reserved'), summary, createdAt", "Immutable audit records: allow update: if false; allow delete: if false. Strictly owner-readable."],
    ]
    doc.table(
        ["Collection Path", "Entity", "Schema Fields", "Access Policy"],
        fs_rows,
        [136.0, 62.0, 174.0, CONTENT_W - 372.0],
        font_size=6.5,
        mono_cols=(0,),
        bold_cols=(1,),
        row_pad=3.8,
    )

    doc.heading("8-Pillar Security Hardening in firestore.rules (ESLint Clean)")
    doc.bullets([
        ("1. Global Default-Deny", "Root match /{document=**} denies every read/write unless explicitly allowed in a narrower rule."),
        ("2. Strict Ownership & Verification", "isVerifiedOwner(uid) requires request.auth != null, email_verified == true, and auth.uid == uid for all writes. List queries check existing().ownerId == request.auth.uid."),
        ("3. Anti-Update-Gap Schemas", "Every validator enforces BOTH keys().hasAll([...]) and keys().hasOnly([...]), exact runtime types (is string, is int, is number, is timestamp), regex ID validation, and bounded string/numeric ranges."),
        ("4. Immutable Field & Diff Locks", "Profile updates only allow affectedKeys().hasOnly(['displayName', 'photoURL', 'updatedAt']). Cart updates lock ownerId, sku, productId, size, and createdAt."),
        ("5. Server-Authoritative Timestamps", "All creates require createdAt == request.time and updatedAt == request.time; updates require updatedAt == request.time (clients cannot forge past/future dates)."),
        ("6. Relational Integrity", "hasValidParentUser(uid) verifies exists(/databases/$(database)/documents/users/$(uid)) before writing cart items or orders."),
        ("7. Immutable Order History", "Orders enforce status == 'reserved', orderId == docOrderId, and forbid updates/deletes entirely."),
        ("8. Zero-PII Public Exposure", "No public user directory exists (allow list: if false on /users). Raw Google tokens and secrets never enter Firestore or source code."),
    ])

    doc.callout(
        "IMPORTANT VERCEL DEPLOYMENT STEP FOR GOOGLE SIGN-IN",
        "After deploying to your Vercel domain (e.g., https://your-app.vercel.app), open Firebase Console -> Authentication -> "
        "Settings -> Authorized Domains and add your Vercel hostname. Without this step, Google Sign-In throws "
        "auth/unauthorized-domain (AuthContext.tsx already detects this and shows a helpful inline notice).",
        accent=C_PURPLE,
        bg=C_PUR_SFT,
    )

    # =======================================================================
    # PAGE 14: TESTING, VERIFICATION & QUICK-START GUIDE
    # =======================================================================
    doc.new_page(chrome=True, section_label="12  Testing & Setup Guide")
    doc.section_banner("12", "Testing, Verification & Quick-Start Guide", "All 17 automated unit tests, verification commands, local setup & Vercel checklist")

    doc.heading("Automated Unit Test Suite  (17 Tests Passing Across 4 Files)")
    test_rows = [
        ["src/utils/garageState.test.ts", "6", "Index wrapping (forward/back), Ferrari MP4 config & signatures, slot counter '01 / 04', drop gravity/impact pose, launch vs helicopter liftoff, smoke radial burst seeds."],
        ["src/utils/shopPlaza.test.ts", "2", "All 4 shops define enlarged HQ image + neutral slice coords; hit-zone widths always sum to 100% across neutral and all 4 hovered states."],
        ["src/utils/storeCatalog.test.ts", "2", "Sole District defines all 6 slots with valid normalized wallBox bounds; cart add/merge-by-size/increment/decrement/totals match accurately."],
        ["src/backend/cs250DataStructures.test.ts", "7", "DynamicVector ops & grow, LinkedList front/end/delete/recursive totals, HashTable collisions & lookup, Merge vs Quick Sort asc/desc, Binary vs Linear Search, LIFO Stack & FIFO Queue ordering, full StoreBackendService end-to-end flow."],
    ]
    doc.table(
        ["Test File", "Count", "Verified Behaviors"],
        test_rows,
        [176.0, 34.0, CONTENT_W - 210.0],
        font_size=6.8,
        mono_cols=(0, 1),
        bold_cols=(1,),
    )

    doc.heading("Local Development & Verification Commands", space_before=4.0)
    doc.code_block(
        "Terminal Commands -- Install, Test, Lint, Build & Generate This PDF",
        """# 1. Install dependencies (uses esbuild ^0.28.0 for clean Vite 8 peer resolution)
npm install

# 2. Run the full-stack Express + Vite dev server on http://localhost:3000
npm run dev

# 3. Execute all 17 CS-250 & utility unit tests
npx --yes tsx --test src/utils/garageState.test.ts src/utils/shopPlaza.test.ts \\
  src/utils/storeCatalog.test.ts src/backend/cs250DataStructures.test.ts

# 4. Type-check TypeScript & build production bundle into dist/
npm run lint && npm run build

# 5. Lint hardened Firestore Security Rules
npx --yes eslint firestore.rules

# 6. Regenerate this PDF documentation anytime (Python 3 stdlib only, zero pip packages!)
python3 generate_project_pdf.py""",
        font_size=6.2,
        line_h=7.9,
        show_line_numbers=False,
    )

    doc.heading("Vercel Deployment Settings Checklist", space_before=3.0)
    doc.table(
        ["Vercel Setting", "Recommended Value", "Notes"],
        [
            ["Framework Preset", "Vite", "Auto-detects Vite 8 SPA build pipeline."],
            ["Install Command", "npm install", "Cleanly resolves after esbuild ^0.28.0 fix."],
            ["Build Command", "npm run build", "Outputs static bundle to dist/."],
            ["Output Directory", "dist", "Served alongside serverless /api/index.ts rewrite."],
            ["Node.js Version", "20.x or 22.x", "Compatible with Vite 8, Express 4 & tsx."],
            ["Firebase Auth Domain", "Add *.vercel.app domain", "Required for Google Sign-In popup in production."],
        ],
        [124.0, 134.0, CONTENT_W - 258.0],
        font_size=6.7,
        mono_cols=(1,),
        bold_cols=(0,),
        row_pad=2.9,
    )

    doc.heading("Quick Troubleshooting Reference", space_before=3.0)
    doc.bullets([
        ("Search/Bag not visible", "Intentional in the Garage view! Click GO on the Ferrari (exit video -> Street Plaza) or launch any vehicle to reveal Search and Bag buttons in the top header."),
        ("Vercel /api/* returns HTML", "Ensure vercel.json and api/index.ts are committed. Even without serverless routing, storeApiClient.ts automatically falls back to the local CS-250 engine with localStorage persistence."),
        ("auth/unauthorized-domain", "Add your deployment hostname inside Firebase Console -> Authentication -> Settings -> Authorized Domains."),
        ("Firestore permission denied", "Verify the user signed in with a verified Google email and that firestore.rules is deployed to database ai-studio-apexredlinegarag-04cbffde-f67f-4db1-9d02-def6774399ca."),
        ("C++ double-free crash", "Always keep copyFrom() deep-copy semantics inside StackNode and ShoppingCart when restoring undo snapshots."),
    ], size=7.45, lead=10.1, space_after=0.0)

    return doc


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate comprehensive Apex Redline Garage PDF documentation (zero external dependencies)."
    )
    parser.add_argument(
        "-o",
        "--output",
        default="Apex_Redline_Garage_Documentation.pdf",
        help="Output PDF filename (default: Apex_Redline_Garage_Documentation.pdf)",
    )
    args = parser.parse_args()

    doc = build_documentation()
    pdf_bytes = doc.serialize()
    out_path = os.path.abspath(args.output)
    with open(out_path, "wb") as f:
        f.write(pdf_bytes)

    print(f"Generated: {out_path}")
    print(f"Pages:     {len(doc.pages)}")
    print(f"Bookmarks: {len(doc.bookmarks)}")
    print(f"Size:      {len(pdf_bytes):,} bytes ({len(pdf_bytes) / 1024:.1f} KB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
