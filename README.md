 

A calm Pomodoro timer for study and deep work. Pixel Pomo keeps the next task, timer, optional focus sound, and personal progress in one place. Tasks and focus history stay in the browser and can be exported as JSON.

## Run locally

Use a local web server so the app can register its offline service worker:

```sh
npm run build
cd dist
python3 -m http.server 8000
```

Then open `http://localhost:8000`. The app has no runtime package dependencies.

## Build and hosting

`npm run build` creates `dist/` from only the files used by the product. The original GIFs and unused audio remain in the repository source, but are not included in the deploy bundle. Netlify is configured to run this command and publish `dist/` through `netlify.toml`.

The app shell and first scene are cached for offline return visits. Additional scenes cache as they are selected. Search metadata, structured data, `robots.txt`, and a sitemap are included; search discovery and ranking depend on the search engine and are not guaranteed.

## Product features

- Timestamp-based focus and break timer that stays aligned after the tab sleeps or reloads.
- Editable focus rhythm, daily goal, completion cue, and optional browser notifications.
- Tasks, session notes, weekly progress, local persistence, and JSON export.
- Four optimized WebP pixel scenes, with still posters for reduced-motion preferences.
- An immersive animated miniature world that gains a companion with each completed focus block.
- The original full-screen animated pixel scene is restored as the world backdrop, with the timer and companions layered above it.
- Optional focus audio, focus mode, share action, and installable/offline app shell.
 
