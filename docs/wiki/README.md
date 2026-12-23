# Publishing `docs/wiki/` to the GitHub Wiki

The Markdown pages in this folder match GitHub's native Wiki format (`Home.md`, `_Sidebar.md`, and linked topic pages).

Edit the pages here first, so changes go through the repo. Then copy them to the wiki:

```powershell
git clone https://github.com/IEEE-Computer-Nirma/HackIEEE.wiki.git ../HackIEEE.wiki
Copy-Item docs/wiki/*.md ../HackIEEE.wiki/ -Force
Remove-Item ../HackIEEE.wiki/README.md, ../HackIEEE.wiki/Official-Rules-Governance-and-Prize-Terms.md -ErrorAction SilentlyContinue
cd ../HackIEEE.wiki
git add .
git commit -m "docs(wiki): describe the change"
git push origin master
```

- The rules page is left out because the public version lives at `/terms` on the site.
- Link to code with full `https://github.com/...` addresses. Relative paths such as `../../app` break on the wiki.
