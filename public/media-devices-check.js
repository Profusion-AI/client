/**
 * MediaDevices API Diagnostic Script
 * 
 * This script logs detailed information about the MediaDevices API availability
 * and can be included in any HTML page to diagnose issues.
 */

(function() {
  // Create a container for our diagnostic output
  const container = document.createElement('div');
  container.id = 'media-devices-diagnostics';
  container.style.margin = '20px';
  container.style.padding = '20px';
  container.style.border = '1px solid #ccc';
  container.style.borderRadius = '5px';
  container.style.backgroundColor = '#f8f9fa';
  container.style.fontFamily = 'monospace';
  container.style.whiteSpace = 'pre-wrap';
  container.style.overflow = 'auto';
  container.style.maxHeight = '400px';
  
  // Add heading
  const heading = document.createElement('h2');
  heading.textContent = 'MediaDevices API Diagnostics';
  heading.style.marginTop = '0';
  container.appendChild(heading);
  
  // Function to add a log entry
  function addLog(message, isError = false) {
    const logEntry = document.createElement('div');
    logEntry.style.margin = '5px 0';
    logEntry.style.color = isError ? '#dc3545' : '#212529';
    logEntry.textContent = message;
    container.appendChild(logEntry);
    console.log(message);
  }
  
  // Log environment information
  addLog(`URL: ${window.location.href}`);
  addLog(`Protocol: ${window.location.protocol}`);
  addLog(`Secure Context: ${window.isSecureContext ? 'Yes' : 'No'}`);
  addLog(`User Agent: ${navigator.userAgent}`);
  addLog('---');
  
  // Check navigator object
  if (!navigator) {
    addLog('Navigator object is not available!', true);
    return;
  }
  addLog('Navigator object: Available ✓');
  
  // Check mediaDevices object
  if (!navigator.mediaDevices) {
    addLog('MediaDevices API is NOT available!', true);
    addLog(`Possible reason: ${!window.isSecureContext ? 'Not in a secure context (needs HTTPS)' : 'Browser does not support MediaDevices API'}`);
    return;
  }
  addLog('MediaDevices object: Available ✓');
  
  // Check getUserMedia method
  if (!navigator.mediaDevices.getUserMedia) {
    addLog('getUserMedia method is NOT available!', true);
    return;
  }
  addLog('getUserMedia method: Available ✓');
  
  // Log all available methods on mediaDevices
  addLog('---');
  addLog('Available MediaDevices methods:');
  Object.getOwnPropertyNames(Object.getPrototypeOf(navigator.mediaDevices))
    .filter(method => method !== 'constructor')
    .forEach(method => {
      addLog(`- ${method}`);
    });
  
  // Add a button to test getUserMedia
  const testButton = document.createElement('button');
  testButton.textContent = 'Test Microphone Access';
  testButton.style.marginTop = '15px';
  testButton.style.padding = '8px 16px';
  testButton.style.backgroundColor = '#007bff';
  testButton.style.color = 'white';
  testButton.style.border = 'none';
  testButton.style.borderRadius = '4px';
  testButton.style.cursor = 'pointer';
  
  testButton.addEventListener('click', async () => {
    try {
      addLog('---');
      addLog('Requesting microphone access...');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      addLog('Microphone access granted! ✓');
      
      // Log track information
      const tracks = stream.getAudioTracks();
      addLog(`Audio tracks: ${tracks.length}`);
      tracks.forEach((track, i) => {
        addLog(`Track ${i+1}: ${track.label} (${track.enabled ? 'enabled' : 'disabled'})`);
      });
      
      // Stop all tracks
      tracks.forEach(track => track.stop());
      addLog('Microphone released.');
    } catch (error) {
      addLog(`Error accessing microphone: ${error.name} - ${error.message}`, true);
      console.error('Microphone access error:', error);
    }
  });
  
  container.appendChild(testButton);
  
  // Add the container to the document body when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      document.body.appendChild(container);
    });
  } else {
    document.body.appendChild(container);
  }
})();