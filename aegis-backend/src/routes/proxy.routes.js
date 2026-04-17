const express = require("express");
const router = express.Router();
const axios = require("axios");
const { proxyDiscordRequest, proxyGenericRequest } = require("../controllers/proxy.controller");
const { protect } = require("../middleware/auth.middleware");

// Dynamic proxy route for GET requests
router.get("/:serviceName", async (req, res) => {
  try {
    const { serviceName } = req.params;
    const { url } = req.query;

    console.log(`Dynamic proxy request: ${serviceName}, URL: ${url}`);

    // Handle discord-public service
    if (serviceName === 'discord-public') {
      const targetUrl = url || 'https://discord-bot-bt70.onrender.com/';
      
      if (!targetUrl.startsWith('https://discord-bot-bt70.onrender.com')) {
        return res.status(400).json({
          success: false,
          message: 'Invalid URL. Only discord-bot-bt70.onrender.com URLs are allowed for discord-public service.'
        });
      }

      return await fetchExternalApi(targetUrl, 'Discord API', res);
    }

    // Handle generic public proxy for any website
    if (serviceName === 'public' || serviceName === 'vercel-public') {
      const targetUrl = url;
      
      if (!targetUrl) {
        return res.status(400).json({
          success: false,
          message: 'URL parameter is required for public proxy service.'
        });
      }

      // Validate URL format
      try {
        new URL(targetUrl);
      } catch {
        return res.status(400).json({
          success: false,
          message: 'Invalid URL format. Please provide a valid URL including protocol (http/https).'
        });
      }

      return await fetchExternalApi(targetUrl, 'External API', res);
    }

    // Handle other services or return 404
    res.status(404).json({
      success: false,
      message: `Service '${serviceName}' is not supported by this proxy. Supported services: discord-public, public, vercel-public`
    });

  } catch (error) {
    console.error('Dynamic proxy error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Proxy server error',
      error: error.message
    });
  }
});

// Helper function to fetch external APIs
async function fetchExternalApi(targetUrl, apiName, res) {
  console.log(`Fetching from ${apiName}: ${targetUrl}`);

  try {
    const response = await axios.get(targetUrl, {
      headers: {
        'User-Agent': 'Aegis-AI-Proxy/1.0',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1'
      },
      timeout: 15000,
      maxRedirects: 5
    });

    console.log(`${apiName} response status: ${response.status}`);

    // Return the response with proper headers
    res.status(response.status).json({
      success: true,
      data: response.data,
      status: response.status,
      headers: {
        'content-type': response.headers['content-type'],
        'content-length': response.headers['content-length']
      }
    });

  } catch (externalError) {
    console.error(`${apiName} error:`, externalError.message);
    
    if (externalError.response) {
      // The external server responded with an error
      res.status(externalError.response.status).json({
        success: false,
        message: `${apiName} error: ${externalError.response.statusText}`,
        status: externalError.response.status,
        data: externalError.response.data
      });
    } else if (externalError.request) {
      // The request was made but no response was received
      res.status(503).json({
        success: false,
        message: `${apiName} is unavailable. Please try again later.`,
        error: 'Service Unavailable'
      });
    } else {
      // Something happened in setting up the request
      res.status(500).json({
        success: false,
        message: 'Proxy request failed',
        error: externalError.message
      });
    }
  }
}

// Discord-specific proxy endpoint (POST)
router.post("/discord", protect, proxyDiscordRequest);

// Generic proxy endpoint (with domain restrictions)
router.post("/request", protect, proxyGenericRequest);

// Public Discord proxy (if authentication is not required)
router.post("/discord-public", proxyDiscordRequest);

module.exports = router;
