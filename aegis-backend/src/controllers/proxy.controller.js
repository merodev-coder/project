/**
 * proxy.controller.js
 * 
 * Proxy controller to bypass CORS issues when accessing external APIs
 */

const axios = require('axios');
const logger = require("../utils/logger");

// @desc    Proxy request to external Discord API
// @route   POST /api/proxy/discord
// @access  Private (or public if needed)
const proxyDiscordRequest = async (req, res) => {
  try {
    const { url, method = 'GET', headers = {}, data } = req.body;
    
    // Validate that the URL is from the allowed Discord API
    if (!url || !url.startsWith('https://discord-bot-bt70.onrender.com')) {
      return res.status(400).json({
        success: false,
        message: 'Invalid URL. Only Discord API requests are allowed.'
      });
    }

    logger.info(`Proxying ${method} request to: ${url}`);

    // Make the request to the external API
    const config = {
      method: method.toLowerCase(),
      url: url,
      headers: {
        'User-Agent': 'Aegis-AI-Proxy/1.0',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'en-US,en;q=0.9',
        ...headers
      },
      timeout: 10000 // 10 second timeout
    };

    // Add data for POST/PUT requests
    if (data && ['post', 'put', 'patch'].includes(method.toLowerCase())) {
      config.data = data;
      config.headers['Content-Type'] = 'application/json';
    }

    const response = await axios(config);

    // Return the response with the same status and data
    res.status(response.status).json({
      success: true,
      data: response.data,
      status: response.status,
      headers: {
        'content-type': response.headers['content-type'],
        'content-length': response.headers['content-length']
      }
    });

  } catch (error) {
    logger.error(`Proxy request failed: ${error.message}`);
    
    if (error.response) {
      // The external server responded with an error
      res.status(error.response.status).json({
        success: false,
        message: `External API error: ${error.response.statusText}`,
        status: error.response.status,
        data: error.response.data
      });
    } else if (error.request) {
      // The request was made but no response was received
      res.status(503).json({
        success: false,
        message: 'External API is unavailable. Please try again later.',
        error: 'Service Unavailable'
      });
    } else {
      // Something happened in setting up the request
      res.status(500).json({
        success: false,
        message: 'Proxy request failed',
        error: error.message
      });
    }
  }
};

// @desc    Generic proxy for any external API (with restrictions)
// @route   POST /api/proxy/request
// @access  Private
const proxyGenericRequest = async (req, res) => {
  try {
    const { url, method = 'GET', headers = {}, data } = req.body;
    
    // Allowed domains for security
    const allowedDomains = [
      'https://discord-bot-bt70.onrender.com',
      'https://api.github.com',
      'https://api.openai.com',
      'https://api.anthropic.com'
    ];
    
    // Validate that the URL is from an allowed domain
    const isAllowed = allowedDomains.some(domain => url.startsWith(domain));
    if (!isAllowed) {
      return res.status(400).json({
        success: false,
        message: 'Domain not allowed for proxy requests.'
      });
    }

    logger.info(`Proxying ${method} request to: ${url}`);

    // Make the request to the external API
    const config = {
      method: method.toLowerCase(),
      url: url,
      headers: {
        'User-Agent': 'Aegis-AI-Proxy/1.0',
        'Accept': 'application/json, text/plain, */*',
        ...headers
      },
      timeout: 10000
    };

    if (data && ['post', 'put', 'patch'].includes(method.toLowerCase())) {
      config.data = data;
      config.headers['Content-Type'] = 'application/json';
    }

    const response = await axios(config);

    res.status(response.status).json({
      success: true,
      data: response.data,
      status: response.status
    });

  } catch (error) {
    logger.error(`Generic proxy request failed: ${error.message}`);
    
    if (error.response) {
      res.status(error.response.status).json({
        success: false,
        message: `External API error: ${error.response.statusText}`,
        status: error.response.status,
        data: error.response.data
      });
    } else if (error.request) {
      res.status(503).json({
        success: false,
        message: 'External API is unavailable. Please try again later.'
      });
    } else {
      res.status(500).json({
        success: false,
        message: 'Proxy request failed',
        error: error.message
      });
    }
  }
};

module.exports = {
  proxyDiscordRequest,
  proxyGenericRequest
};
