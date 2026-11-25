# JobTracker Frontend

React 19 + Vite + Tailwind. See the root `README.md` for running the whole stack.

```bash
npm ci
npm run dev      # proxies /api to http://localhost:8080
npm run lint
npm test
npm run build
```

`VITE_API_BASE_URL` is empty by default (same origin, `/api/v1`). `VITE_GOOGLE_CLIENT_ID` enables Google sign-in.
