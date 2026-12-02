# Holiday Traditions Quiz: host and play online

- Host (shared screen): open `https://YOUR-SITE/?host`. It shows a 6-digit PIN.
- Players (phone or computer): open `https://YOUR-SITE/`, enter the PIN and a name.

## Try it on your computer
    npm install
    npm start        # then open http://localhost:3000/?host

## Put it online for free (Render.com)
1. Create a free GitHub account and a new repository. Upload everything in this folder except `node_modules`.
2. On render.com choose New > Web Service and connect that repository.
3. Build command: `npm install`   Start command: `npm start`   Plan: Free.
4. When it finishes, Render gives you a link like `https://holiday-quiz.onrender.com`. That is your game. Host: https://holiday-quiz.onrender.com/?host

Notes: the free plan sleeps after about 15 minutes of no use, so open the link a minute or two before you start. Games live in memory and are lost if the server restarts. Edit `questions.json` to change questions.
