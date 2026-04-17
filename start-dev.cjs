#!/usr/bin/env node

/**
 * start-dev.js
 * 
 * Development startup script that:
 * 1. Starts the backend on an available port
 * 2. Updates the frontend .env with the correct backend URL
 * 3. Starts the frontend
 */

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const net = require('net');

const DEFAULT_BACKEND_PORT = 5000;
const MAX_PORT_ATTEMPTS = 10;

// Function to check if a port is available
function isPortAvailable(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.listen(port, () => {
      server.once('close', () => resolve(true));
      server.close();
    });
    server.on('error', () => resolve(false));
  });
}

// Function to find an available port
async function findAvailablePort(startPort) {
  for (let i = 0; i < MAX_PORT_ATTEMPTS; i++) {
    const port = startPort + i;
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available ports found from ${startPort} to ${startPort + MAX_PORT_ATTEMPTS - 1}`);
}

// Function to update frontend .env file
function updateFrontendEnv(backendPort) {
  const envPath = path.join(__dirname, '.env');
  const envContent = `VITE_API_URL=http://localhost:${backendPort}/api`;
  fs.writeFileSync(envPath, envContent);
  console.log(`Updated .env with backend port: ${backendPort}`);
}

// Function to start the backend
function startBackend(port) {
  return new Promise((resolve, reject) => {
    const isWindows = process.platform === 'win32';
    const backend = spawn(isWindows ? 'node.exe' : 'node', ['src/server.js'], {
      cwd: path.join(__dirname, 'aegis-backend'),
      stdio: 'pipe',
      env: { ...process.env, PORT: port.toString() },
      shell: isWindows
    });

    let backendReady = false;
    
    backend.stdout.on('data', (data) => {
      const output = data.toString();
      console.log(`[Backend] ${output.trim()}`);
      
      // Check if backend is ready
      if (output.includes('listening on port')) {
        if (!backendReady) {
          backendReady = true;
          resolve(backend);
        }
      }
    });

    backend.stderr.on('data', (data) => {
      console.error(`[Backend Error] ${data.toString().trim()}`);
    });

    backend.on('error', (error) => {
      console.error(`Failed to start backend: ${error.message}`);
      reject(error);
    });

    backend.on('close', (code) => {
      if (code !== 0 && !backendReady) {
        console.error(`Backend exited with code ${code}`);
        reject(new Error(`Backend exited with code ${code}`));
      }
    });

    // Timeout after 30 seconds
    setTimeout(() => {
      if (!backendReady) {
        reject(new Error('Backend startup timeout'));
      }
    }, 30000);
  });
}

// Function to start the frontend
function startFrontend() {
  return new Promise((resolve, reject) => {
    // Try different approaches for different platforms
    const isWindows = process.platform === 'win32';
    const frontend = spawn(isWindows ? 'npm.cmd' : 'npm', ['run', 'dev'], {
      cwd: __dirname,
      stdio: 'pipe',
      shell: isWindows
    });

    frontend.stdout.on('data', (data) => {
      const output = data.toString();
      console.log(`[Frontend] ${output.trim()}`);
      
      // Check if frontend is ready
      if (output.includes('ready in') || output.includes('Local:')) {
        resolve(frontend);
      }
    });

    frontend.stderr.on('data', (data) => {
      console.error(`[Frontend Error] ${data.toString().trim()}`);
    });

    frontend.on('error', (error) => {
      console.error(`Failed to start frontend: ${error.message}`);
      reject(error);
    });

    frontend.on('close', (code) => {
      if (code !== 0) {
        console.error(`Frontend exited with code ${code}`);
      }
    });
  });
}

// Main startup function
async function startDev() {
  console.log('Starting Aegis AI development environment...\n');

  try {
    // Find available port for backend
    const backendPort = await findAvailablePort(DEFAULT_BACKEND_PORT);
    console.log(`Starting backend on port: ${backendPort}`);

    // Update frontend environment
    updateFrontendEnv(backendPort);

    // Start backend
    console.log('Starting backend server...');
    const backend = await startBackend(backendPort);

    // Wait a moment for backend to fully initialize
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Start frontend
    console.log('Starting frontend development server...');
    const frontend = await startFrontend();

    console.log('\n=== Aegis AI Development Environment Ready ===');
    console.log(`Backend: http://localhost:${backendPort}/api`);
    console.log(`Frontend: Check the frontend output for the local URL`);
    console.log('Press Ctrl+C to stop both servers\n');

    // Handle graceful shutdown
    process.on('SIGINT', () => {
      console.log('\nShutting down development servers...');
      backend.kill();
      frontend.kill();
      process.exit(0);
    });

    process.on('SIGTERM', () => {
      backend.kill();
      frontend.kill();
      process.exit(0);
    });

  } catch (error) {
    console.error('Failed to start development environment:', error.message);
    process.exit(1);
  }
}

// Run the startup function
startDev();
