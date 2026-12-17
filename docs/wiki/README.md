# Publishing `docs/wiki/` to the GitHub Wiki

The Markdown pages in this folder match GitHub's native Wiki format (`Home.md`, `_Sidebar.md`, and linked topic pages).

Because `https://github.com/IEEE-Computer-Nirma/HackIEEE.wiki.git` requires initializing the very first page once via the GitHub Web UI:

1. Open **https://github.com/IEEE-Computer-Nirma/HackIEEE/wiki** in your browser.
2. Click **Create the first page** and click **Save Page** (this initializes the `.wiki.git` repository on GitHub).
3. Clone and push all pages from this folder in one command:
   ```powershell
   git clone https://github.com/IEEE-Computer-Nirma/HackIEEE.wiki.git ../HackIEEE.wiki
   Copy-Item docs/wiki/*.md ../HackIEEE.wiki/ -Force
   Remove-Item ../HackIEEE.wiki/README.md -ErrorAction SilentlyContinue
   cd ../HackIEEE.wiki
   git add .
   git commit -m "docs(wiki): initialize HackIEEE 2027 engineering & participant portal wiki"
   git push origin master
   ```
