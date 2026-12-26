import { defineConfig } from "vitest/config"
import babel from "@rolldown/plugin-babel"
import react, { reactCompilerPreset } from "@vitejs/plugin-react"

// Lógica pura: corre en Node, sin el coste de crear un DOM por archivo.
const NODE_TESTS = [
  "api/**/*.test.js",
  "pwa/*.test.js",
  "src/constants/*.test.js",
  "src/services/letterboxd.test.js",
  "src/services/letterboxdExport.test.js",
  "src/services/{feedHistory,http,leaving,localStore}.test.js",
  "src/utils/csv.test.js",
  "src/utils/zip.test.js",
  "src/components/BentoGrid/bentoPatterns.test.js",
  "src/components/Quiz/quizQuestions.test.js",
  "src/utils/{divergences,highLowDeck,historyStats,monthlyStats,profileStats,shuffle,stagger,topDirectors,topRated}.test.js",
]

export default defineConfig({
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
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
      include: ["src/utils/**/*.js", "src/services/**/*.js", "src/hooks/**/*.js", "api/**/*.js"],
      reporter: ["text", "json-summary"],
      thresholds: {
        // Suben solos al mejorar la cobertura; en el CI solo se comprueban.
        autoUpdate: process.env.CI ? false : Math.floor,
        "src/utils/**": { statements: 98, branches: 95, functions: 97, lines: 98 },
        "src/services/**": { statements: 93, branches: 79, functions: 96, lines: 95 },
        "src/hooks/**": { statements: 88, branches: 64, functions: 85, lines: 90 },
        "api/**": { statements: 79, branches: 74, functions: 88, lines: 80 },
      },
    },
  },
})
