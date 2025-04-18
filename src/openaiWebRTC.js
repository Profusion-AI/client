/**
 * Connects to OpenAI Realtime API via WebRTC.
 * Fetches ephemeral token from backend, sets up peer connection,
 * streams mic audio, and handles AI audio/events.
 */

export async function connectToOpenAIRealtime({
  getEphemeralTokenUrl,
  onAIEvent,
  onAIAudio,
  onConnectionStateChange,
}) {
  try {
    // 1. Fetch ephemeral token from backend
    const tokenResp = await fetch(getEphemeralTokenUrl);
    const tokenData = await tokenResp.json();
    const ephemeralKey = tokenData.client_secret?.value || tokenData.client_secret || tokenData.ephemeral_key || tokenData.key;
    if (!ephemeralKey) throw new Error('Failed to obtain ephemeral token');

    // 2. Create RTCPeerConnection
    const pc = new RTCPeerConnection();

    // 3. Set up remote audio playback
    const audioEl = document.createElement('audio');
    audioEl.autoplay = true;
    pc.ontrack = (event) => {
      audioEl.srcObject = event.streams[0];
    };

    // 4. Set up data channel for AI events
    const dc = pc.createDataChannel('oai-events');
    dc.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        onAIEvent?.(data);
      } catch {
        onAIEvent?.(event.data);
      }
    };

    // 5. Capture mic audio and add track
    console.log('WebRTC - Protocol:', window.location.protocol);
    console.log('WebRTC - Navigator object:', !!navigator);
    console.log('WebRTC - MediaDevices object:', !!navigator.mediaDevices);
    console.log('WebRTC - getUserMedia function:', !!navigator.mediaDevices?.getUserMedia);
    
    if (!navigator.mediaDevices) {
      throw new Error('MediaDevices API not available in this browser or context');
    }
    
    const mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    for (const track of mediaStream.getTracks()) {
      pc.addTrack(track, mediaStream);
    }

    // 6. Create SDP offer
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    // 7. Send offer SDP to OpenAI Realtime API
    const response = await fetch('https://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview-2024-12-17', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${ephemeralKey}`,
        'Content-Type': 'application/sdp',
      },
      body: offer.sdp,
    });

    const answerSDP = await response.text();
    const answer = {
      type: 'answer',
      sdp: answerSDP,
    };
    await pc.setRemoteDescription(answer);

    // 8. Connection state change handler
    pc.onconnectionstatechange = () => {
      onConnectionStateChange?.(pc.connectionState);
    };

    // 9. Optional: handle remote audio separately
    // Already handled via audio element autoplay

    return { pc, dc, audioEl, mediaStream };
  } catch (error) {
    console.error('Error connecting to OpenAI Realtime API via WebRTC:', error);
    throw error;
  }
}