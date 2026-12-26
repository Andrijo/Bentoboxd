import { defineConfig } from "vitest/config"
import react from "@vitejs/plugin-react"

// Lógica pura: corre en Node, sin el coste de crear un DOM por archivo.
const NODE_TESTS = [
  "api/**/*.test.js",
  "src/constants/*.test.js",
  "src/services/letterboxd.test.js",
  "src/components/BentoGrid/bentoPatterns.test.js",
  "src/components/Quiz/quizQuestions.test.js",
  "src/utils/{divergences,highLowDeck,monthlyStats,profileStats,shuffle,stagger,topDirectors,topRated}.test.js",
]

export default defineConfig({
  plugins: [react()],
  test: {
    setupFiles: ["./src/test/setup.js"],
    projects: [
      { test: { name: "node", environment: "node", include: NODE_TESTS } },
      {
        test: {
          name: "dom",
          environment: "jsdom",
          // Un jsdom por worker y no por archivo, sin perder el aislamiento.
          pool: "vmThreads",
          include: ["src/**/*.test.{js,jsx}"],
          exclude: NODE_TESTS,
        },
      },
    ],
    coverage: {
      provider: "v8",
      include: [
        "src/utils/**/*.js",
        "src/services/**/*.js",
        "src/hooks/**/*.js",
        "api/**/*.js",
      ],
      reporter: ["text", "json-summary"],
      thresholds: {
        // Suben solos al mejorar la cobertura; en el CI solo se comprueban.
        autoUpdate: process.env.CI ? false : Math.floor,
        "src/utils/**": { statements: 0, branches: 0, functions: 0, lines: 0 },
        "src/services/**": { statements: 0, branches: 0, functions: 0, lines: 0 },
        "src/hooks/**": { statements: 0, branches: 0, functions: 0, lines: 0 },
        "api/**": { statements: 0, branches: 0, functions: 0, lines: 0 },
      },
    },
  },
})
