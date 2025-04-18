/**
 * Media Devices Helper
 * 
 * Provides utilities for safely accessing and using the MediaDevices API
 * with proper feature detection, error handling, and fallbacks.
 */

/**
 * Checks if the MediaDevices API is available in the current browser/context
 * @returns {Object} Status object with availability information
 */
export function checkMediaDevicesSupport() {
  const result = {
    isSecureContext: window.isSecureContext,
    hasNavigator: !!navigator,
    hasMediaDevices: !!(navigator && navigator.mediaDevices),
    hasGetUserMedia: !!(navigator && navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
    protocol: window.location.protocol,
    userAgent: navigator.userAgent,
  };
  
  result.isSupported = result.hasMediaDevices && result.hasGetUserMedia;
  
  // Determine likely reason if not supported
  if (!result.isSupported) {
    if (!result.isSecureContext && result.protocol !== 'https:' && result.protocol !== 'file:') {
      result.reason = 'NOT_SECURE_CONTEXT';
      result.message = 'MediaDevices API requires a secure context (HTTPS or localhost)';
    } else if (result.hasNavigator && !result.hasMediaDevices) {
      result.reason = 'NO_MEDIA_DEVICES';
      result.message = 'MediaDevices API not available in this browser';
    } else {
      result.reason = 'UNKNOWN';
      result.message = 'MediaDevices API not supported for an unknown reason';
    }
  }
  
  return result;
}

/**
 * Safely requests access to media devices with proper error handling
 * @param {Object} constraints - Media constraints (e.g., { audio: true, video: true })
 * @returns {Promise<MediaStream>} A promise that resolves to a MediaStream or rejects with a detailed error
 */
export async function safeGetUserMedia(constraints = { audio: true }) {
  // First check if the API is supported
  const support = checkMediaDevicesSupport();
  
  if (!support.isSupported) {
    console.error('MediaDevices API not supported:', support.message);
    throw new Error(`MediaDevices API not supported: ${support.message}`);
  }
  
  try {
    // Request media access
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    return stream;
  } catch (error) {
    // Enhance error with more user-friendly information
    let enhancedError;
    
    switch (error.name) {
      case 'NotAllowedError':
        enhancedError = new Error('Microphone access was denied. Please allow access in your browser settings.');
        break;
      case 'NotFoundError':
        enhancedError = new Error('No microphone found. Please connect a microphone and try again.');
        break;
      case 'NotReadableError':
        enhancedError = new Error('Could not access your microphone. It may be in use by another application.');
        break;
      case 'OverconstrainedError':
        enhancedError = new Error('The requested media settings cannot be satisfied by your current device.');
        break;
      case 'TypeError':
        enhancedError = new Error('Invalid constraints were provided to the getUserMedia function.');
        break;
      default:
        enhancedError = new Error(`Error accessing microphone: ${error.message || error.name || 'Unknown error'}`);
    }
    
    // Preserve original error properties
    enhancedError.originalError = error;
    enhancedError.name = error.name;
    
    console.error('getUserMedia error:', enhancedError);
    throw enhancedError;
  }
}

/**
 * Provides guidance for users based on their browser and environment
 * @param {Object} support - Support object from checkMediaDevicesSupport()
 * @returns {Object} Guidance object with instructions for the user
 */
export function getMediaAccessGuidance(support) {
  const guidance = {
    title: '',
    instructions: [],
    links: []
  };
  
  if (support.isSupported) {
    guidance.title = 'Your browser supports microphone access';
    guidance.instructions.push('Click "Allow" when prompted for microphone access');
    return guidance;
  }
  
  // Not supported - provide guidance based on the reason
  if (support.reason === 'NOT_SECURE_CONTEXT') {
    guidance.title = 'Secure connection required for microphone access';
    guidance.instructions.push(
      'Your browser requires a secure connection (HTTPS) to access the microphone',
      'Try accessing this site using HTTPS instead of HTTP',
      'If using a LAN IP address (like 192.168.x.x), try using "localhost" instead'
    );
    guidance.links.push({
      text: 'Learn more about secure contexts',
      url: 'https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts'
    });
  } else if (support.reason === 'NO_MEDIA_DEVICES') {
    const isSafari = /Safari/.test(support.userAgent) && !/Chrome/.test(support.userAgent);
    
    guidance.title = 'Browser microphone access not supported';
    
    if (isSafari) {
      guidance.instructions.push(
        'Safari requires HTTPS for microphone access',
        'Try using Chrome or Firefox instead',
        'Or access this site using HTTPS'
      );
    } else {
      guidance.instructions.push(
        'Your browser does not support microphone access',
        'Try using a modern browser like Chrome, Firefox, or Edge'
      );
    }
  } else {
    guidance.title = 'Browser microphone access issue';
    guidance.instructions.push(
      'Your browser has an issue accessing the microphone',
      'Try using a different browser like Chrome or Firefox',
      'Make sure you\'re using the latest version of your browser'
    );
  }
  
  return guidance;
}