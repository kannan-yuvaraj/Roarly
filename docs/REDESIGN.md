# Roarly redesign plan

**The concept in one sentence:** a page is cut out of paper, finds its voice, and reads itself aloud.

This is the plan as built, page by page, for review before launch. It covers what changed, why, where every feature now lives, and the choices that were judgement calls.

## What was wrong

The working parts were good and are unchanged. The surface was made for one person: a full-time specialist. A first visitor met three code-like panels, seven layout buttons, fifteen icons named only on hover, and words such as "Remediate", "DOCX", "Cross-source corrections" and "TABLE_A11Y_004". Nothing said what to do first.

## The rules we followed

1. **One main thing to do per screen.** Anything else is quieter, or one click away.
2. **Nothing is deleted.** Advanced work moves behind a label that says what it is: "More options", "All tools", "For whoever runs this site".
3. **Say it out loud.** If you would not say it to someone on the phone, it is not on the screen. The technical original stays underneath, because specialists need it.
4. **One question at a time.** A decision is asked as a question, beside the page it is about.
5. **You cannot break it.** "Not sure, come back to it" is always there, and the Word file can be downloaded at any point.

## Page by page

### Fix a PDF (home)

| | Before | Now | Why |
|---|---|---|---|
| Layout | Three upload panels side by side | A headline and one sheet to drop a PDF on, with a paper lion on the right reading a real page aloud | People need to see what "accessible" sounds like before they care about it |
| Main action | "Remediate →", after choosing files in the right panel | "Choose your PDF", then "Fix my document" | One action, in the words of the person doing it |
| Several files, Mathpix files | Always visible | Under "More ways to add a document" | Most visitors bring one PDF. Mathpix means nothing to them |
| Explanation | None | A scroll story: a flat page is cut into its lines, and the lines become the mane of a lion that reads aloud. Then six common faults you can guess by ear, or open and compare | Answers "what will it do to my file?" without a sales pitch |

### My documents

- Was a dense table with status codes. Now a plain list: name, what is inside, date, status, delete.
- Status words changed: Queued → Waiting, Processing → Being read, Complete → Ready, Failed → Didn't work.
- Finding by name is always visible. Sorting and filtering are under "Sort, or show only some".
- When the list is empty, the lion waits, with one button and a link to our sample.
- New: Delete, with a plain warning about what goes and what does not.

### A document: the simple steps (new, opens first)

Three tabs across the top: **1 Answer, 2 Listen, 3 Download**.

- **Answer.** Only what needs a person, one question at a time, with the page beside it already turned to the right place. "What language is this document in?" "What does this picture show?" "Should this heading be a different size?" The full suggestion, with evidence, editing, notes and undo, is under "More options" on each card.
- **Listen.** The document read aloud, with the word being read in marigold. It says what a listener would hear, and offers the places where they would get stuck.
- **Download.** One button for the Word file. "Still worth a look" lists open points in plain words, each with "Fix this". Below it, the word check: "Nothing changed. Every word is there." or each place that differs. Other files, the e-book included, are under "Other kinds of file".

Why a guide and not a simpler workspace: the specialist tools are fast because they show a lot. Thinning them out would slow down daily users and still puzzle a first visitor. Two views of the same document serve both. The choice is remembered on the device.

### A document: all tools

Everything from the original workspace, one click away.

| Before | Now | Why |
|---|---|---|
| 15 icons, named only on hover | The same 15 tools with their names showing, in three groups: On the page, To check, Finish | A name is quicker than guessing an icon |
| Seven layout buttons (PDF + MD + DOCX, PDF + Markdown…) | Three "Show" switches: Original, Text, Word file | Every one of the seven combinations is still possible, with three things to understand |
| Four toggle icons for panels, focus and full screen | One "Layout" menu with named switches | Set once, rarely touched |
| Panels open straight into controls | Each tool starts with its name and one line on what it is for | Orientation without a manual |
| Rule codes and engine messages first | A plain sentence first, with the original message and code under "What exactly?" or "Where?" | Both readers get what they need |
| 34 separate warnings in the summary (our sample) | Six lines, each with a count and its pages | The same facts, without the wall |

### Help (new)

Six questions people really ask, and a short list of words they may meet. Every technical term still used somewhere is explained here.

### Settings

"Make yourself comfortable": light or dark, movement, text size, room between the lines. The server address, picture-description service and version are under "For whoever runs this site".

### What Roarly has learned

Was "Insights". Now opens with what Roarly should get better at, in sentences. The tables and the data download are under "Show me the numbers". It moved from the main menu to the footer and the search box, because it does not help anyone fix a document.

### Report, waiting, errors

- The printable report keeps every section, with plain headings.
- While a document is read, the lion reads too, and each step is named in ordinary words with an honest estimate of the time.
- "Document processing is offline" is now "Roarly is having a rest", with what to do and a link to the sample.
- The missing page says "This page is blank".

## Where everything lives now

| Feature | Simple steps | All tools |
|---|---|---|
| Upload one PDF | Home | |
| Upload several, or with Mathpix files | Home, "More ways to add a document" | |
| Suggested fixes: accept, refuse, edit, ignore, set aside, note, undo, history | Answer; the full set under "More options" | Suggested fixes, and the panel on the right |
| Accept a group at once, search, filter, keyboard keys | | Panel on the right: "Search and filter", "Use the keyboard instead" |
| Picture descriptions: write, approve, decoration, complex, skip | Answer | Pictures (also in bulk) |
| A table's title and summary | Answer | Tables |
| Headings, tables, lists, footnotes, boxed text, equations | As questions | A tool each |
| Reading order | "Fix this" on Download | Reading order |
| Page numbers, scanned pages | | A tool each |
| Title and language | Answer | Title and language (also author and subject) |
| Edit the text directly | | The document, "Text" |
| Problems found: ignore, later, in bulk | | Problems found |
| Score, both checklists, compare a file finished in Word | Download, "The full sign-off page" | Finish and download |
| Word check: every word and the order of the lines, compared with the PDF | Download | Finish and download; the printed report |
| E-book (EPUB) | Download, "Other kinds of file" | "Download" menu |
| Word, Markdown and JSON files, accessible PDF where the server makes one, report | Download | "Download" menu |
| Contents, search in the text, activity, versions | | Left column, "Layout" menu, status bar |
| Listen, speed, voice, jump by heading | Listen, "Speed and voice" | Listen (`L`) |
| Full screen, focus, panels | | "Layout" menu |
| Go anywhere by typing | Search (`Ctrl K`) | Search (`Ctrl K`) |
| Learning record and its data | Footer, Search | |

How this was checked: every backend call the original interface made is still made by the new one (compared by script), and all 15 tools were kept.

## Play, and where it is hidden

Nothing here carries information, blocks a task or runs in "Calm" (which gets a quiet note instead of movement).

| What | Where |
|---|---|
| The page becomes the lion as you scroll, and speaks as fast as you scroll | Home, "What happens to it" |
| A paragraph read one word at a time by your scrolling | Home, below it |
| "What am I reading?", six rounds | Home, "What it puts right" |
| A file can be dropped anywhere on the page. The lion opens its mouth for it | Home |
| The lion watches the pointer, its mane catches the wind as you scroll, and it falls asleep after 45 seconds | Home, My documents, Answer |
| Press its nose. The fourth press is one too many | The same lions |
| Type "roar" anywhere outside a text field, or find "Roar" in Search | Every page |
| Fold the corner of the page into an aeroplane. It brings a note from the margin | Footer, or Search |
| Downloading the Word file sends off an aeroplane | Download |
| The blank page can be drawn on | Page not found |

## What a first-time customer tripped over

On 2027-01-01 we used the site as someone who had never heard of accessibility, with a school newsletter: two columns, a drawing, a price table.

| What happened | Now |
|---|---|
| On an ordinary laptop, "Choose your PDF" was below the bottom of the screen | The headline is smaller and the button is in view, on small phones too |
| Nothing said whether an account was needed or what happens to the file | One line under the button answers both |
| The newsletter came out with its two columns shuffled together | Put right, table and all |
| It asked for a language and a title it could read for itself | It suggests both, and "Yes, that's right" is enough |
| The picture box was filled with "description pending human review", and Save would have kept it | The box starts empty |
| After the picture was described, it asked about it again | Saved once, done |
| A drawing in flat colours was treated as decoration and skipped | It is asked about |
| "Fix this" for a table title led into the specialist tools | The table is a question, with a title and summary suggested |
| A question spoke of "15.0pt against a 10.2pt body" | Plain words; the original is under "More options" |
| Correct pages were said to be "read in the wrong order" because of their page numbers | Only text that is read aloud counts |
| On a phone, copies of a file looked identical in My documents | Two lines of name, and the time they were added |
| "It will be under My documents" was not a link | It is |
| A long shaded table came out twice, its names as headings, and its last row number as the page number (a real visitor's file) | One table, once |

## Judgement calls to review

1. **Documents open in the simple steps**, also for specialists. They press "All tools" once per device.
2. **Insights left the main menu.** If staff use it weekly, it should go back.
3. **Mathpix is hidden** under "More ways to add a document". Right for the public, one click more for staff who use it daily.
4. **Two placeholder boxes are gone:** the "Raw Mathpix" tab and "Verification Summary". Both only said "TODO, Phase 2" and did nothing. The real counts beside them were kept.
5. **Download is never blocked.** The original allowed it too. The page now says plainly that there may still be problems.
6. **"The cursor icon".** The code held no custom cursor or cursor icon. We removed the two most likely things: the old three-line mark, and the round Next.js badge that appears during development.
7. **Some messages under "What exactly?" are still technical.** They come from the engine, and specialists rely on their precision.
8. **The hero shows our sample document,** not a customer story. We have no testimonials, so there are none.

## What makes it look made by a person

- **Paper, not cards.** Sheets have uneven cut edges. There are no gradients, glass, soft shadows or pill shapes.
- **Marigold means one thing: the voice.** It is on the lion and on the word being read, and nowhere else. Everything you can press is petrol blue on sugar paper.
- **The lion is built from strips of document**, some with lines of text still on them. No two strips are alike, and its glasses are held together with tape.
- **Two typefaces with different jobs:** Young Serif, a sturdy old-style face, for headlines. Atkinson Hyperlegible, made by the Braille Institute for people with low vision, for everything you read.
- **Off-centre on purpose.** The lion hangs over the edge of its page, and columns are uneven.
- **Things move only when paper would:** strips unfold, sheets settle, the mouth moves while it reads. The "Calm" setting stops all of it.
- **The copy has a voice.** "French read by an English voice is hard going."

The design rules for developers are in [`frontend/README.md`](../frontend/README.md), under *Design system*.
