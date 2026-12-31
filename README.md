<p align="center">
  <img src="docs/images/roarly.svg" width="100%" alt="Roarly. Turn a PDF into something everyone can read. A paper lion in reading glasses reads the words aloud.">
</p>

<h3 align="center">Some people read with their ears. Most PDFs forget that.</h3>

<h2 align="center"><a href="https://roarly-beta.vercel.app">Try it now: roarly-beta.vercel.app</a></h2>

<p align="center">Free, no account, and your PDF never leaves your computer.</p>

<p align="center">
  <a href="#guess-what-you-are-hearing">Play a guessing game</a> &nbsp;·&nbsp;
  <a href="#how-it-works">How it works</a> &nbsp;·&nbsp;
  <a href="#run-it">Run it</a> &nbsp;·&nbsp;
  <a href="#good-to-know">Good to know</a>
</p>

Blind people, and plenty of others, have documents read to them by a computer. Give that computer an ordinary PDF and it reads the columns straight across, says "graphic" for every picture, and turns tables into a string of numbers.

**Roarly fixes the PDF and gives you a Word file that sounds right.**

![Roarly's home page: a big "Choose your PDF" button, and the paper lion holding up a page](docs/images/home.png)

## Guess what you are hearing

This is what a listener gets from an ordinary PDF. Can you tell what each one was? Click to find out.

<details>
<summary>🔊 <b>"Graphic."</b></summary>
<br>

**A photo of last year's sports day.** That one word is all a listener gets.

🦁 *With Roarly:* "Seven children in red and blue shirts, lined up on the grass on a sunny day."
</details>

<details>
<summary>🔊 <b>"Class tuition bus one to five six thousand five hundred one thousand two hundred…"</b></summary>
<br>

**A table of school fees.** Good luck working out which number is the bus.

🦁 *With Roarly:* each number comes with the name of its column. "Bus: 1,200."
</details>

<details>
<summary>🔊 <b>"Dear parents, school opens Sports day is on Saturday again on Monday 11 every child will run…"</b></summary>
<br>

**A newsletter with two columns,** read straight across both.

🦁 *With Roarly:* one column, then the other.
</details>

## How it works

| 1. Answer | 2. Listen | 3. Download |
|---|---|---|
| Roarly does most of the work, then asks about what it can't be sure of. "Is this in English?" "What does this picture show?" | Hear the document the way a listener will, before you share it. | Take a Word file or an e-book. Roarly checks every word against your PDF first. |

<p align="center">
  <img src="docs/images/answer.jpg" width="49%" alt="The Answer step asks: Is this in English? The buttons say Yes, that's right, and Not sure, come back to it.">
  <img src="docs/images/download.jpg" width="49%" alt="The Download step says: Nothing changed. Every word is there. 8,991 of 8,991 words found.">
</p>

## Run it

Pick your path.

<details open>
<summary><b>🐾 I just want a look</b> (a few minutes)</summary>
<br>

You need [Node.js](https://nodejs.org) 24 or newer. Download this project (the green **Code** button, then **Download ZIP**), unzip it, open a terminal in its folder and type:

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:3000/documents/demo** and play with the sample document.
</details>

<details>
<summary><b>🦁 I want to fix my own PDFs</b> (longer the first time)</summary>
<br>

You also need [Python](https://www.python.org/downloads/) 3.11 or newer, and a few GB of free space. Roarly has two halves, so you'll have **two terminals** open.

**Terminal 1: the part that reads PDFs.** In the project folder:

*Windows*

```powershell
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python -m uvicorn src.api.main:app --port 8001
```

*Mac or Linux*

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m uvicorn src.api.main:app --port 8001
```

**Terminal 2: the website.**

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:3000** and choose a PDF.

**Next time** you only need the last line of each terminal's list (in Terminal 2, `cd frontend` first).
</details>

<details>
<summary><b>✨ I want it to describe pictures for me</b> (optional)</summary>
<br>

Install [Ollama](https://ollama.com), then type:

```bash
ollama pull qwen2.5vl:7b
```

This is a 6 GB download, and your computer needs about that much memory free. Roarly finds it by itself. Allow about four minutes per picture on an ordinary computer. Without it, Roarly simply asks you what each picture shows.
</details>

<details>
<summary><b>🩹 Something isn't working</b></summary>
<br>

- **"Roarly isn't answering":** the first terminal has to stay open. Look there for an error.
- **The page keeps reloading:** use `http://localhost:3000`, not `127.0.0.1`.
- **The first scanned PDF is slow:** Roarly downloads its reading models once. Later ones are quicker, but scans always take longer than ordinary PDFs.
</details>

## Good to know

- **Your files stay with you.** The [website](https://roarly-beta.vercel.app) does all the work inside your browser. Nothing is sent to us, because there is no "us" to send it to.
- **The website can't do everything.** It can't read scans, suggest picture descriptions or make accessible PDFs. The version you [run yourself](#run-it) can.
- **The website remembers per browser.** Your documents are on that one device, and clearing the browser's data removes them. Download what you want to keep.
- **Running your own copy? There is no login.** Anyone who can reach it can open everything in it, so don't put that version on the open internet.
- **It won't be perfect.** No tool can promise that. For something important, listen to it once from start to finish.
- **The lion is hiding things.** Press his nose. Then do it again. Then type `roar`.

<details>
<summary><b>For developers</b></summary>
<br>

Start with the [developer guide](docs/DEVELOPER_GUIDE.md). Then: [the design and why it looks like this](docs/REDESIGN.md), [the frontend](frontend/README.md), [putting it online](docs/DEPLOYMENT.md), [what it can't do yet](docs/KNOWN_LIMITATIONS.md).

Roarly grew out of RAWRS, a project built for WinVinaya Foundation, and some settings still carry the old name. There is no licence file yet, so please ask before reusing the code.
</details>
