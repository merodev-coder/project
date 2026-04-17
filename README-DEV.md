# Aegis AI Development Environment

## Quick Start (One Command)

To start both the frontend and backend with a single command:

```bash
npm start
```

This will:
1. Automatically find an available port for the backend (starting at 5000)
2. Update the frontend `.env` file with the correct backend URL
3. Start the backend server
4. Start the frontend development server
5. Display the URLs for both services

## Alternative Commands

### Start Frontend Only
```bash
npm run dev
```

### Start Backend Only
```bash
npm run backend
```

### Start Both with Concurrent Package (Alternative)
```bash
npm run start:concurrent
```

### Install All Dependencies
```bash
npm run install:all
```

## Development URLs

After running `npm start`, you'll see output similar to:

```
=== Aegis AI Development Environment Ready ===
Backend: http://localhost:5000/api
Frontend: http://localhost:5173/Aegis-AI/
```

## Features

- **Automatic Port Detection**: If port 5000 is in use, the backend will automatically try 5001, 5002, etc.
- **Environment Configuration**: The frontend `.env` file is automatically updated with the correct backend URL
- **Graceful Shutdown**: Press `Ctrl+C` to stop both servers cleanly
- **Cross-Platform Support**: Works on Windows, macOS, and Linux

## Troubleshooting

If you encounter issues:

1. **Port Already in Use**: The script will automatically find the next available port
2. **Node.js Not Found**: Make sure Node.js is installed and in your PATH
3. **Dependencies Missing**: Run `npm run install:all` to install all dependencies

## Manual Startup (Alternative)

If you prefer to start services manually:

1. Start the backend:
   ```bash
   cd aegis-backend
   npm start
   ```

2. In another terminal, start the frontend:
   ```bash
   npm run dev
   ```

3. Update the `.env` file if the backend uses a different port:
   ```
   VITE_API_URL=http://localhost:5001/api
   ```
