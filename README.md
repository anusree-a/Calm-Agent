# Calm – mental health support agent
React (Vite) + Vercel serverless function + Vercel AI SDK + Gemini.

## Run locally
1. npm install
2. npm i -g vercel
3. cp .env.example .env.local  (add your Gemini key)
4. vercel dev   -> open http://localhost:3000

## Deploy
vercel  (then add GOOGLE_GENERATIVE_AI_API_KEY in Project Settings > Environment Variables, and run vercel --prod)
