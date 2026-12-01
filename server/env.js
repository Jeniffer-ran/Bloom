// Load settings from .env when it exists. Real environment variables win.
try {
  process.loadEnvFile();
} catch {
  // No .env file: fall back to whatever is already in the environment.
}
